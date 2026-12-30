import logging
import secrets
import time
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.password_validation import validate_password
from django.contrib.sessions.models import Session
from django.core.cache import cache
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed, Throttled

from apps.audit.services import audit, client_ip
from apps.common.crypto import keyed_hash
from apps.common.exceptions import Conflict, DomainError
from apps.customers.models import CustomerProfile
from apps.managers.models import ManagerProfile
from apps.riders.models import RiderProfile

from .models import CodePurpose, Role, User, UserSession, VerificationCode
from .sms import send_sms

logger = logging.getLogger(__name__)
MAX_CODE_ATTEMPTS = 5
LIFETIMES = {CodePurpose.EMAIL_VERIFY: timedelta(hours=24), CodePurpose.PHONE_VERIFY: timedelta(minutes=10),
             CodePurpose.PASSWORD_RESET: timedelta(minutes=30)}


def check_password_strength(password, user=None):
    try:
        validate_password(password, user)
    except DjangoValidationError as exc:
        raise serializers.ValidationError({"password": exc.messages})


@transaction.atomic
def create_user_with_profile(*, email, password, full_name, role, phone=None, **profile_fields):
    """The only place users are created via the API: user and role profile are created together."""
    email = email.strip().lower()
    if User.objects.filter(email=email).exists():
        raise serializers.ValidationError({"email": "An account with this email already exists."})
    if phone and User.objects.filter(phone=phone).exists():
        raise serializers.ValidationError({"phone": "An account with this phone number already exists."})
    check_password_strength(password, User(email=email, full_name=full_name))
    try:
        user = User.objects.create_user(email=email, password=password, full_name=full_name, role=role, phone=phone)
    except IntegrityError:
        raise Conflict("An account with these details already exists.")
    model = {Role.CUSTOMER: CustomerProfile, Role.MANAGER: ManagerProfile, Role.RIDER: RiderProfile}.get(role)
    if model:
        model.objects.create(user=user, **profile_fields)
    return user


# --- One-time codes -------------------------------------------------------
def _issue_code(user, purpose, target):
    VerificationCode.objects.filter(user=user, purpose=purpose, used_at=None).update(used_at=timezone.now())
    if purpose == CodePurpose.PHONE_VERIFY:
        raw = f"{secrets.randbelow(10 ** 6):06d}"
    else:
        raw = secrets.token_urlsafe(32)
    VerificationCode.objects.create(
        user=user, purpose=purpose, target=target, code_hash=keyed_hash(f"{purpose}:{user.pk}:{raw}"),
        expires_at=timezone.now() + LIFETIMES[purpose])
    return raw


def consume_code(user, purpose, raw, target):
    """Verify a code. Failed attempts are committed, so the error is raised after the transaction."""
    ok = False
    with transaction.atomic():
        row = (VerificationCode.objects.select_for_update()
               .filter(user=user, purpose=purpose, used_at=None, expires_at__gt=timezone.now())
               .order_by("-id").first())
        if row and row.attempts < MAX_CODE_ATTEMPTS and row.target == target:
            row.attempts += 1
            if secrets.compare_digest(row.code_hash, keyed_hash(f"{purpose}:{user.pk}:{raw}")):
                row.used_at = timezone.now()
                ok = True
            row.save(update_fields=["attempts", "used_at"])
    if not ok:
        raise DomainError("The code is invalid or has expired.", code="invalid_code")


def _send_email(to, subject, body):
    try:
        send_mail(subject, body, None, [to])
    except Exception:  # noqa: BLE001
        logger.error("Email delivery failed", exc_info=True)


def send_email_verification(user):
    token = _issue_code(user, CodePurpose.EMAIL_VERIFY, user.email)
    link = f"{settings.FRONTEND_BASE_URL}/verify-email?uid={user.pk}&token={token}"
    _send_email(user.email, "Verify your Happetite email", f"Open this link to verify your email:\n{link}\n")


def send_phone_otp(user):
    if not user.phone:
        raise DomainError("Add a phone number to your profile first.")
    code = _issue_code(user, CodePurpose.PHONE_VERIFY, user.phone)
    send_sms(user.phone, f"Your Happetite verification code is {code}. It expires in 10 minutes.")


def verify_email(uid, token):
    user = User.objects.filter(pk=uid, is_active=True).first()
    if user is None:
        raise DomainError("The code is invalid or has expired.", code="invalid_code")
    consume_code(user, CodePurpose.EMAIL_VERIFY, token, user.email)
    user.is_email_verified = True
    user.save(update_fields=["is_email_verified"])


def verify_phone(user, code):
    consume_code(user, CodePurpose.PHONE_VERIFY, code, user.phone)
    user.is_phone_verified = True
    user.save(update_fields=["is_phone_verified"])


def request_password_reset(email):
    user = User.objects.filter(email=email.strip().lower(), is_active=True).first()
    if user:  # the response is identical either way, to prevent account enumeration
        token = _issue_code(user, CodePurpose.PASSWORD_RESET, user.email)
        link = f"{settings.FRONTEND_BASE_URL}/reset-password?uid={user.pk}&token={token}"
        _send_email(user.email, "Reset your Happetite password", f"Reset your password here:\n{link}\n")


def reset_password(uid, token, new_password, request=None):
    user = User.objects.filter(pk=uid, is_active=True).first()
    if user is None:
        raise DomainError("The code is invalid or has expired.", code="invalid_code")
    check_password_strength(new_password, user)  # before burning the token
    consume_code(user, CodePurpose.PASSWORD_RESET, token, user.email)
    user.set_password(new_password)
    user.save(update_fields=["password"])
    revoke_all_sessions(user)
    cache.delete(f"login-fail:{user.email}")
    audit(user, "auth.password_reset", user, request)


# --- Sessions -------------------------------------------------------------
def login_user(request, email, password):
    email = email.strip().lower()
    ip = client_ip(request)
    keys = [(f"login-fail:{email}:{ip}", settings.LOGIN_MAX_FAILURES),
            (f"login-fail:{email}", settings.LOGIN_MAX_FAILURES * 4)]
    if any((cache.get(k) or 0) >= limit for k, limit in keys):
        raise Throttled(detail="Too many failed attempts. Try again later.")
    user = authenticate(request, username=email, password=password)
    if user is None:  # also covers deactivated accounts; same message on purpose
        for key, _ in keys:
            cache.add(key, 0, settings.LOGIN_LOCKOUT_SECONDS)
            try:
                cache.incr(key)
            except ValueError:
                cache.set(key, 1, settings.LOGIN_LOCKOUT_SECONDS)
        audit(None, "auth.login_failed", None, request, email=email)
        raise AuthenticationFailed("Invalid email or password.")
    cache.delete(keys[0][0])
    login(request, user)  # rotates the session key and CSRF token
    request.session["login_at"] = time.time()
    request.session.save()
    UserSession.objects.update_or_create(
        session_key=request.session.session_key,
        defaults={"user": user, "ip_address": ip,
                  "user_agent": request.META.get("HTTP_USER_AGENT", "")[:255]})
    audit(user, "auth.login", user, request)
    return user


def logout_user(request):
    if request.session.session_key:
        UserSession.objects.filter(session_key=request.session.session_key).delete()
    audit(request.user, "auth.logout", request.user, request)
    logout(request)


def revoke_session(user_session):
    Session.objects.filter(session_key=user_session.session_key).delete()
    user_session.delete()


def revoke_all_sessions(user, keep_key=None):
    rows = UserSession.objects.filter(user=user).exclude(session_key=keep_key or "")
    Session.objects.filter(session_key__in=rows.values_list("session_key", flat=True)).delete()
    rows.delete()


@transaction.atomic
def set_active(user, active, actor, request=None, reason=""):
    if user.pk == actor.pk and actor.role == Role.ADMIN and not active:
        raise DomainError("Administrators cannot deactivate themselves here.")
    user.is_active = active
    user.save(update_fields=["is_active"])
    if not active:
        revoke_all_sessions(user)
        if user.role == Role.RIDER:
            from apps.deliveries.services import release_rider
            release_rider(user.rider_profile, actor if actor.role != Role.RIDER else user, "Rider deactivated")
            RiderProfile.objects.filter(user=user).update(is_online=False)
    audit(actor, "user.activated" if active else "user.deactivated", user, request, reason=reason)
