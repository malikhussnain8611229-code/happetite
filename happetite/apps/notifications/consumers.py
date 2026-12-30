from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer

from apps.common.ws_auth import session_is_valid

from .services import user_group


class NotificationConsumer(AsyncJsonWebsocketConsumer):
    """Server -> client push of the authenticated user's notifications."""

    group = None

    async def connect(self):
        if not await database_sync_to_async(session_is_valid)(self.scope):
            await self.close(code=4401)
            return
        self.group = user_group(self.scope["user"].id)
        await self.channel_layer.group_add(self.group, self.channel_name)
        await self.accept()

    async def disconnect(self, code):
        if self.group:
            await self.channel_layer.group_discard(self.group, self.channel_name)

    async def notification_message(self, event):
        if not await database_sync_to_async(session_is_valid)(self.scope):
            await self.close(code=4401)
            return
        await self.send_json({"type": "notification", "data": event["payload"]})
