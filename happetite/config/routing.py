from django.urls import path

from apps.deliveries.consumers import MonitorConsumer, TrackingConsumer
from apps.notifications.consumers import NotificationConsumer

websocket_urlpatterns = [
    path("ws/tracking/<str:order_number>/", TrackingConsumer.as_asgi()),
    path("ws/monitor/", MonitorConsumer.as_asgi()),
    path("ws/notifications/", NotificationConsumer.as_asgi()),
]
