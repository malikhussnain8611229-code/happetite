"""WebSockets. Authorization is re-checked for every message, not just at connect."""
from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from django.conf import settings
from django.core.cache import cache
from rest_framework.exceptions import APIException

from apps.accounts.models import User
from apps.common.permissions import has_staff_permission
from apps.common.ws_auth import session_is_valid

from .models import Delivery
from .tracking import latest_location, record_location, tracking_access

UNAUTHENTICATED, FORBIDDEN = 4401, 4403
MAX_MESSAGES_PER_MINUTE = 120


def _access(scope, *, order_number=None, delivery_id=None):
    """Fresh from the database: (role, delivery) or (None, None)."""
    if not session_is_valid(scope):
        return None, None
    user = User.objects.get(pk=scope["user"].pk)
    lookup = {"pk": delivery_id} if delivery_id else {"order__order_number": order_number}
    delivery = Delivery.objects.select_related("order", "rider__user").filter(**lookup).first()
    if delivery is None:
        return None, None
    role = tracking_access(user, delivery)
    return (role, delivery) if role else (None, None)


class TrackingConsumer(AsyncJsonWebsocketConsumer):
    """ws/tracking/<order_number>/ - riders send fixes; the customer and staff receive them."""

    group = None

    async def connect(self):
        if not await database_sync_to_async(session_is_valid)(self.scope):
            await self.close(code=UNAUTHENTICATED)
            return
        number = self.scope["url_route"]["kwargs"]["order_number"]
        role, delivery = await database_sync_to_async(_access)(self.scope, order_number=number)
        if role is None:  # same answer for unknown and forbidden orders
            await self.close(code=FORBIDDEN)
            return
        self.role, self.delivery_id = role, delivery.pk
        self.group = f"tracking_{delivery.pk}"
        await self.channel_layer.group_add(self.group, self.channel_name)
        await self.accept()
        snapshot = await database_sync_to_async(latest_location)(delivery)
        await self.send_json({"type": "snapshot", "role": role, "data": snapshot,
                              "min_interval_seconds": settings.LOCATION_MIN_INTERVAL_SECONDS})

    async def disconnect(self, code):
        if self.group:
            await self.channel_layer.group_discard(self.group, self.channel_name)

    def _flooding(self):
        key = f"ws-rate:{self.scope['user'].pk}"
        cache.add(key, 0, 60)
        try:
            return cache.incr(key) > MAX_MESSAGES_PER_MINUTE
        except ValueError:
            return False

    async def receive(self, text_data=None, bytes_data=None, **kwargs):
        if not text_data or len(text_data) > 2000:
            await self.close(code=1009)
            return
        try:
            content = await self.decode_json(text_data)
            kind = content.get("type")
        except (ValueError, AttributeError):
            await self.send_json({"type": "error", "code": "bad_json"})
            return
        if await database_sync_to_async(self._flooding)():
            await self.close(code=4429)
            return
        if kind == "ping":
            await self.send_json({"type": "pong"})
        elif kind == "location" and self.role == "rider":
            await self._location(content)
        else:
            await self.send_json({"type": "error", "code": "not_allowed"})

    async def _location(self, content):
        role, _ = await database_sync_to_async(_access)(self.scope, delivery_id=self.delivery_id)
        if role != "rider":
            await self.close(code=FORBIDDEN)
            return
        try:
            result = await database_sync_to_async(record_location)(self.scope["user"], self.delivery_id, content)
        except APIException as exc:
            await self.send_json({"type": "error", "code": "rejected", "detail": exc.detail})
            return
        await self.send_json({"type": "ack", "stored": result is not None})

    async def location_update(self, event):
        role, _ = await database_sync_to_async(_access)(self.scope, delivery_id=self.delivery_id)
        if role is None:
            await self.close(code=FORBIDDEN)
        elif role != "rider":
            await self.send_json({"type": "location", "data": event["payload"]})

    async def tracking_changed(self, event):
        role, _ = await database_sync_to_async(_access)(self.scope, delivery_id=self.delivery_id)
        if role is None:
            await self.send_json({"type": "tracking_ended"})
            await self.close(code=1000)


class MonitorConsumer(AsyncJsonWebsocketConsumer):
    """ws/monitor/ - every active delivery, for admins and managers with view_tracking."""

    joined = False

    def _allowed(self):
        if not session_is_valid(self.scope):
            return False
        return has_staff_permission(User.objects.get(pk=self.scope["user"].pk), "view_tracking")

    async def connect(self):
        if not await database_sync_to_async(self._allowed)():
            await self.close(code=FORBIDDEN)
            return
        await self.channel_layer.group_add("monitor", self.channel_name)
        self.joined = True
        await self.accept()

    async def disconnect(self, code):
        if self.joined:
            await self.channel_layer.group_discard("monitor", self.channel_name)

    async def _forward(self, message):
        if await database_sync_to_async(self._allowed)():
            await self.send_json(message)
        else:
            await self.close(code=FORBIDDEN)

    async def location_update(self, event):
        await self._forward({"type": "location", "data": event["payload"]})

    async def tracking_changed(self, event):
        await self._forward({"type": "delivery_changed", "data": {"delivery_id": event["delivery_id"]}})
