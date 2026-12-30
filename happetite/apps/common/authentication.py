from rest_framework.authentication import SessionAuthentication


class CookieSessionAuthentication(SessionAuthentication):
    """Session-cookie authentication that enforces CSRF on EVERY unsafe request.

    DRF's stock class only checks CSRF for logged-in users, which leaves login and
    registration open to login-CSRF. We check anonymous requests as well.
    """

    def authenticate(self, request):
        result = super().authenticate(request)  # enforces CSRF when authenticated
        if result is None and request.method not in ("GET", "HEAD", "OPTIONS", "TRACE"):
            self.enforce_csrf(request)
        return result

    def authenticate_header(self, request):
        return "Session"  # makes unauthenticated requests answer 401, not 403
