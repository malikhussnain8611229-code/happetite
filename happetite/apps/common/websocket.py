"""Reject WebSocket handshakes from untrusted browser origins (cross-site WebSocket hijacking)."""
from urllib.parse import urlsplit

from django.conf import settings


class OriginGuard:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        headers = dict(scope.get("headers", []))
        origin = headers.get(b"origin", b"").decode("latin1")
        host = headers.get(b"host", b"").decode("latin1")
        same_origin = bool(origin) and urlsplit(origin).netloc == host
        if not (origin in settings.CORS_ALLOWED_ORIGINS or same_origin):
            await send({"type": "websocket.close", "code": 4403})
            return
        await self.app(scope, receive, send)
