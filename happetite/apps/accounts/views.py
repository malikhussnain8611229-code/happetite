from django.contrib.auth import logout, update_session_auth_hash
from django.contrib.sessions.models import Session
from django.db import transaction
from django.middleware.csrf import get_token
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.generics import GenericAPIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from apps.audit.services import audit
from apps.common.exceptions import Conflict, DomainError
from apps.notifications.models import NotificationType
from apps.notifications.services import notify
from apps.restaurant.models import Restaurant

from . import services
from .models import Role, User, UserSession
from .serializers import (CSRFSerializer, EmailVerifySerializer, LoginSerializer, MessageSerializer, OTPSerializer,
                          PasswordChangeSerializer, PasswordOnlySerializer, PasswordResetConfirmSerializer,
                          PasswordResetRequestSerializer, ProfileUpdateSerializer, RegisterSerializer,
                          SessionSerializer, UserSerializer)


class PublicThrottled(GenericAPIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def validated(self, request):
        s = self.get_serializer(data=request.data)
        s.is_valid(raise_exception=True)
        return s.validated_data


class CSRFView(GenericAPIView):
    permission_classes = [AllowAny]
    serializer_class = CSRFSerializer

    def get(self, request):
        """Set the CSRF cookie and return the token to send as X-CSRFToken."""
        return Response({"csrf_token": get_token(request)})


class RegisterView(PublicThrottled):
    serializer_class = RegisterSerializer
    role = Role.CUSTOMER

    def create_account(self, request):
        return services.create_user_with_profile(role=self.role, **self.validated(request))

    @extend_schema(responses={201: UserSerializer})
    def post(self, request):
        """Create an account and send the email verification link."""
        user = self.create_account(request)
        if self.role == Role.CUSTOMER:
            notify(user, "Welcome to Happetite",
                   "Explore the menu, save a delivery address, and track your orders from the kitchen to your door.",
                   NotificationType.ANNOUNCEMENT)
        services.send_email_verification(user)
        audit(user, "auth.registered", user, request, role=self.role)
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class RiderRegisterView(RegisterView):
    role = Role.RIDER

    @transaction.atomic
    def create_account(self, request):
        Restaurant.load()
        if not Restaurant.objects.select_for_update().get(pk=1).rider_openings:
            raise Conflict("Rider applications are currently closed.", code="rider_hiring_closed")
        return services.create_user_with_profile(role=self.role, is_public_applicant=True, **self.validated(request))


class LoginView(PublicThrottled):
    serializer_class = LoginSerializer

    @extend_schema(responses=UserSerializer)
    def post(self, request):
        """Log in; sets the HttpOnly session cookie and rotates the CSRF token."""
        user = services.login_user(request._request, **self.validated(request))
        return Response({**UserSerializer(user).data, "csrf_token": get_token(request)})


class LogoutView(GenericAPIView):
    serializer_class = MessageSerializer

    @extend_schema(request=None)
    def post(self, request):
        """End the current session."""
        services.logout_user(request._request)
        return Response({"message": "Logged out."})


class MeView(GenericAPIView):
    serializer_class = ProfileUpdateSerializer

    @extend_schema(responses=UserSerializer)
    def get(self, request):
        """The current user."""
        return Response(UserSerializer(request.user).data)

    @extend_schema(responses=UserSerializer)
    def patch(self, request):
        """Update your name or phone. A new phone number must be verified again."""
        s = self.get_serializer(data=request.data)
        s.is_valid(raise_exception=True)
        user, data = request.user, s.validated_data
        if "phone" in data and data["phone"] != user.phone:
            if User.objects.filter(phone=data["phone"]).exclude(pk=user.pk).exists():
                raise serializers.ValidationError({"phone": "This phone number is already in use."})
            user.phone, user.is_phone_verified = data["phone"], False
        user.full_name = data.get("full_name", user.full_name)
        user.save()
        audit(user, "user.profile_updated", user, request, fields=sorted(data))
        return Response(UserSerializer(user).data)


class EmailVerifyView(PublicThrottled):
    serializer_class = EmailVerifySerializer

    @extend_schema(responses=MessageSerializer)
    def post(self, request):
        """Confirm an email address with the emailed token."""
        services.verify_email(**self.validated(request))
        return Response({"message": "Email verified."})


class ScopedAuthed(GenericAPIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "otp"


class EmailResendView(ScopedAuthed):
    serializer_class = MessageSerializer

    @extend_schema(request=None)
    def post(self, request):
        """Send a new email verification link."""
        if request.user.is_email_verified:
            raise DomainError("Email is already verified.")
        services.send_email_verification(request.user)
        return Response({"message": "Verification email sent."})


class SendOTPView(ScopedAuthed):
    serializer_class = MessageSerializer

    @extend_schema(request=None)
    def post(self, request):
        """Text a 6-digit code to your phone."""
        services.send_phone_otp(request.user)
        return Response({"message": "Code sent."})


class VerifyOTPView(ScopedAuthed):
    serializer_class = OTPSerializer

    @extend_schema(responses=MessageSerializer)
    def post(self, request):
        """Verify your phone with the texted code (5 attempts)."""
        s = self.get_serializer(data=request.data)
        s.is_valid(raise_exception=True)
        services.verify_phone(request.user, s.validated_data["code"])
        return Response({"message": "Phone verified."})


class PasswordChangeView(ScopedAuthed):
    serializer_class = PasswordChangeSerializer
    throttle_scope = "auth"

    @extend_schema(responses=MessageSerializer)
    def post(self, request):
        """Change your password; all other sessions are signed out."""
        s = self.get_serializer(data=request.data)
        s.is_valid(raise_exception=True)
        user = request.user
        if not user.check_password(s.validated_data["old_password"]):
            raise serializers.ValidationError({"old_password": "Incorrect password."})
        services.check_password_strength(s.validated_data["new_password"], user)
        user.set_password(s.validated_data["new_password"])
        user.save(update_fields=["password"])
        old_key = request.session.session_key
        update_session_auth_hash(request._request, user)  # rotates the key, keeps this login
        request.session.save()
        UserSession.objects.filter(session_key=old_key).update(session_key=request.session.session_key)
        services.revoke_all_sessions(user, keep_key=request.session.session_key)
        audit(user, "auth.password_changed", user, request)
        return Response({"message": "Password changed."})


class PasswordResetRequestView(PublicThrottled):
    serializer_class = PasswordResetRequestSerializer
    throttle_scope = "otp"

    @extend_schema(responses=MessageSerializer)
    def post(self, request):
        """Email a reset link. Always answers the same way."""
        services.request_password_reset(self.validated(request)["email"])
        return Response({"message": "If that account exists, a reset link has been sent."})


class PasswordResetConfirmView(PublicThrottled):
    serializer_class = PasswordResetConfirmSerializer

    @extend_schema(responses=MessageSerializer)
    def post(self, request):
        """Set a new password using the emailed token."""
        data = self.validated(request)
        own = request.user.is_authenticated and request.user.pk == data["uid"]
        services.reset_password(request=request, **data)
        if own:
            logout(request._request)
        return Response({"message": "Password reset."})


class SessionListView(GenericAPIView):
    serializer_class = SessionSerializer
    queryset = UserSession.objects.none()  # for schema generation
    pagination_class = None

    @extend_schema(responses=SessionSerializer(many=True), operation_id="auth_sessions_list")
    def get(self, request):
        """Your active logins."""
        live = Session.objects.filter(expire_date__gt=timezone.now()).values("session_key")
        rows = UserSession.objects.filter(user=request.user, session_key__in=live)
        return Response(self.get_serializer(rows, many=True).data)


class SessionDetailView(GenericAPIView):
    serializer_class = SessionSerializer

    @extend_schema(responses=MessageSerializer, operation_id="auth_sessions_revoke")
    def delete(self, request, pk):
        """Sign out one of your sessions."""
        target = get_object_or_404(UserSession, pk=pk, user=request.user)
        is_current = target.session_key == request.session.session_key
        services.revoke_session(target)
        if is_current:  # otherwise the session middleware would try to re-save a deleted session
            logout(request._request)
        return Response({"message": "Session revoked."})


class DeactivateSelfView(ScopedAuthed):
    serializer_class = PasswordOnlySerializer
    throttle_scope = "auth"

    @extend_schema(responses=MessageSerializer)
    def post(self, request):
        """Deactivate your own account (password required). History is retained."""
        s = self.get_serializer(data=request.data)
        s.is_valid(raise_exception=True)
        user = request.user
        if not user.check_password(s.validated_data["password"]):
            raise serializers.ValidationError({"password": "Incorrect password."})
        if user.role not in (Role.CUSTOMER, Role.RIDER):
            raise DomainError("Staff accounts are managed by an administrator.")
        if user.role == Role.CUSTOMER:
            from apps.orders.state_machine import OPEN_STATUSES
            busy = user.orders.filter(status__in=OPEN_STATUSES).exists()
        else:
            from apps.deliveries.models import ACTIVE_STATUSES
            busy = user.rider_profile.deliveries.filter(status__in=ACTIVE_STATUSES).exists()
        if busy:
            raise DomainError("Finish your active orders or deliveries first.")
        services.set_active(user, False, user, request, reason="self")
        logout(request._request)
        return Response({"message": "Account deactivated."})
