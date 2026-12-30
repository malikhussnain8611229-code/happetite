import os
import re
import subprocess
import sys
import time

import pytest
from django.core import mail
from rest_framework.test import APIClient

from apps.accounts.models import Role, User
from apps.accounts.sms import outbox
from apps.restaurant.models import Restaurant
from conftest import PASSWORD

from .flows import data, error

pytestmark = pytest.mark.django_db
REG = {"email": "New@Example.com", "password": PASSWORD, "full_name": "New Person", "phone": "+923111111111"}


def login(client, email, password=PASSWORD):
    return client.post("/api/v1/auth/login/", {"email": email, "password": password})


def token_from_mail():
    return re.search(r"token=([\w-]+)", mail.outbox[-1].body).group(1)


@pytest.mark.parametrize("path,role,profile", [
    ("customer", Role.CUSTOMER, "customer_profile"), ("rider", Role.RIDER, "rider_profile")])
def test_registration_creates_matching_profile_and_ignores_client_role(anon, path, role, profile):
    if role == Role.RIDER:
        Restaurant.objects.update_or_create(pk=1, defaults={"rider_openings": 1})
    body = data(anon.post(f"/api/v1/auth/register/{path}/", {**REG, "role": "ADMIN", "is_superuser": True}), 201)
    user = User.objects.get(pk=body["id"])
    assert user.role == role and not user.is_superuser and user.email == "new@example.com"
    assert getattr(user, profile)
    assert "password" not in body and user.password.startswith("md5$")


def test_registration_validation(anon, customer):
    error(anon.post("/api/v1/auth/register/customer/", {**REG, "email": customer.email.upper()}), 400)
    error(anon.post("/api/v1/auth/register/customer/", {**REG, "password": "123"}), 400)
    details = error(anon.post("/api/v1/auth/register/customer/", {**REG, "phone": "0300"}), 400)["details"]
    assert "phone" in details


def test_login_sets_hardened_cookie_and_logout_ends_session(customer):
    client = APIClient()
    data(login(client, customer.email.upper()))
    cookie = client.cookies["happetite_session"]
    assert cookie["httponly"] and cookie["samesite"] == "Lax" and cookie["path"] == "/" and cookie["max-age"]
    assert data(client.get("/api/v1/auth/me/"))["email"] == customer.email
    data(client.post("/api/v1/auth/logout/"))
    error(client.get("/api/v1/auth/me/"), 401)


def test_csrf_enforced_for_anonymous_and_authenticated_requests(customer):
    client = APIClient(enforce_csrf_checks=True)
    error(login(client, customer.email), 403)  # no token: login CSRF blocked
    token = data(client.get("/api/v1/auth/csrf/"))["csrf_token"]
    body = data(client.post("/api/v1/auth/login/", {"email": customer.email, "password": PASSWORD},
                            HTTP_X_CSRFTOKEN=token))
    error(client.post("/api/v1/auth/logout/"), 403)
    data(client.post("/api/v1/auth/logout/", HTTP_X_CSRFTOKEN=body["csrf_token"]))


def test_brute_force_lockout(customer, anon):
    for _ in range(5):
        error(login(anon, customer.email, "wrong-password"), 401)
    error(login(anon, customer.email), 429)


def test_deactivation_blocks_login_and_kills_existing_session(customer, admin, client_for):
    client = client_for(customer)
    data(client_for(admin).post(f"/api/v1/admin/customers/{customer.id}/deactivate/", {"reason": "fraud"}))
    error(client.get("/api/v1/auth/me/"), 401)
    error(login(APIClient(), customer.email), 401)
    data(client_for(admin).post(f"/api/v1/admin/customers/{customer.id}/activate/"))
    data(login(APIClient(), customer.email))


def test_email_and_phone_verification(anon, client_for):
    body = data(anon.post("/api/v1/auth/register/customer/", REG), 201)
    token = token_from_mail()
    data(anon.post("/api/v1/auth/email/verify/", {"uid": body["id"], "token": token}))
    error(anon.post("/api/v1/auth/email/verify/", {"uid": body["id"], "token": token}), 400, "invalid_code")
    user = User.objects.get(pk=body["id"])
    client = client_for(user)
    data(client.post("/api/v1/auth/phone/send-otp/"))
    code = re.search(r"(\d{6})", outbox[-1][1]).group(1)
    data(client.post("/api/v1/auth/phone/verify/", {"code": code}))
    user.refresh_from_db()
    assert user.is_email_verified and user.is_phone_verified


def test_otp_is_locked_after_five_wrong_guesses(make_user, client_for):
    client = client_for(make_user(verified=False))
    data(client.post("/api/v1/auth/phone/send-otp/"))
    code = re.search(r"(\d{6})", outbox[-1][1]).group(1)
    wrong = "000000" if code != "000000" else "111111"
    for _ in range(5):
        error(client.post("/api/v1/auth/phone/verify/", {"code": wrong}), 400, "invalid_code")
    error(client.post("/api/v1/auth/phone/verify/", {"code": code}), 400, "invalid_code")


def test_password_reset_revokes_sessions_without_enumeration(customer, anon):
    logged_in = APIClient()
    data(login(logged_in, customer.email))
    a = data(anon.post("/api/v1/auth/password/reset/", {"email": customer.email}))
    b = data(anon.post("/api/v1/auth/password/reset/", {"email": "nobody@example.com"}))
    assert a == b and len(mail.outbox) == 1
    payload = {"uid": customer.id, "token": token_from_mail(), "new_password": "An0ther!Long-Passw0rd"}
    data(anon.post("/api/v1/auth/password/reset/confirm/", payload))
    error(anon.post("/api/v1/auth/password/reset/confirm/", payload), 400, "invalid_code")
    error(logged_in.get("/api/v1/auth/me/"), 401)
    data(login(APIClient(), customer.email, "An0ther!Long-Passw0rd"))


def test_password_change_and_session_management(customer):
    first, second = APIClient(), APIClient()
    data(login(first, customer.email))
    data(login(second, customer.email))
    sessions = data(first.get("/api/v1/auth/sessions/"))
    assert len(sessions) == 2
    data(first.post("/api/v1/auth/password/change/",
                    {"old_password": PASSWORD, "new_password": "An0ther!Long-Passw0rd"}))
    data(first.get("/api/v1/auth/me/"))
    error(second.get("/api/v1/auth/me/"), 401)
    current = data(first.get("/api/v1/auth/sessions/"))
    assert len(current) == 1 and current[0]["is_current"]
    data(first.delete(f"/api/v1/auth/sessions/{current[0]['id']}/"))
    error(first.get("/api/v1/auth/me/"), 401)


def test_self_deactivation(customer):
    client = APIClient()
    data(login(client, customer.email))
    error(client.post("/api/v1/auth/deactivate/", {"password": "wrong"}), 400)
    data(client.post("/api/v1/auth/deactivate/", {"password": PASSWORD}))
    error(client.get("/api/v1/auth/me/"), 401)
    error(login(APIClient(), customer.email), 401)


def test_cannot_revoke_someone_elses_session(customer, make_user, client_for):
    client = APIClient()
    data(login(client, customer.email))
    session_id = data(client.get("/api/v1/auth/sessions/"))[0]["id"]
    error(client_for(make_user()).delete(f"/api/v1/auth/sessions/{session_id}/"), 404)


def test_absolute_session_lifetime(customer, client_for):
    client = client_for(customer)
    session = client.session
    session["login_at"] = time.time() - 60 * 60 * 24 * 30
    session.save()
    error(client.get("/api/v1/auth/me/"), 401)


def test_production_settings_are_hardened():
    env = {**os.environ, "DJANGO_SETTINGS_MODULE": "config.settings.prod", "DJANGO_SECRET_KEY": "x" * 60,
           "FIELD_ENCRYPTION_KEY": "k", "IDENTITY_HASH_KEY": "h", "ALLOWED_HOSTS": "api.example.com",
           "FRONTEND_ORIGINS": "https://app.example.com"}
    code = ("from django.conf import settings as s; assert s.SESSION_COOKIE_SECURE and s.CSRF_COOKIE_SECURE "
            "and s.SESSION_COOKIE_HTTPONLY and s.SECURE_SSL_REDIRECT and s.SECURE_HSTS_SECONDS and not s.DEBUG")
    subprocess.run([sys.executable, "-c", f"import django; django.setup(); {code}"], env=env, check=True)
