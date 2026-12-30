"""Re-validate a WebSocket's login, so logout/deactivation takes effect on open sockets."""
import time

from django.conf import settings
from django.contrib.sessions.models import Session
from django.utils import timezone

from apps.accounts.models import User


def session_is_valid(scope):
    user = scope.get("user")
    session = scope.get("session")
    if not user or not user.is_authenticated or not session or not session.session_key:
        return False
    row = Session.objects.filter(session_key=session.session_key, expire_date__gt=timezone.now()).first()
    if row is None:
        return False
    data = row.get_decoded()
    started = data.get("login_at")
    if not started or time.time() - started > settings.SESSION_ABSOLUTE_SECONDS:
        return False
    fresh = User.objects.filter(pk=user.pk, is_active=True).first()
    # The auth hash changes with the password, which revokes older sessions.
    return fresh is not None and data.get("_auth_user_hash") == fresh.get_session_auth_hash()
