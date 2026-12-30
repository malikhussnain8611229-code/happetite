import time

from django.conf import settings
from django.contrib.auth import logout


class AbsoluteSessionLifetimeMiddleware:
    """The idle timeout slides; this caps the total lifetime of a login."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.user.is_authenticated:
            started = request.session.get("login_at")
            if not started or time.time() - started > settings.SESSION_ABSOLUTE_SECONDS:
                logout(request)
        return self.get_response(request)
