"""Location ingestion and who-may-see-what. Used by both the WebSocket and HTTP paths."""
from datetime import timedelta

from django.conf import settings
from django.core.cache import cache
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from apps.accounts.models import Role
from apps.common.exceptions import Conflict, DomainError
from apps.common.permissions import has_staff_permission
from apps.notifications.services import push_group

from .models import ACTIVE_STATUSES, CUSTOMER_VISIBLE_STATUSES, TRACKABLE_STATUSES, Delivery, RiderLocation


class LocationSerializer(serializers.Serializer):
    latitude = serializers.FloatField(min_value=-90, max_value=90)
    longitude = serializers.FloatField(min_value=-180, max_value=180)
    accuracy = serializers.FloatField(min_value=0, max_value=10000, help_text="Metres")
    recorded_at = serializers.DateTimeField(required=False, help_text="Device fix time")


def tracking_access(user, delivery):
    """Return 'staff', 'rider', 'customer' or None."""
    if has_staff_permission(user, "view_tracking"):
        return "staff" if delivery.status in ACTIVE_STATUSES else None
    if user.role == Role.RIDER:
        own = delivery.rider and delivery.rider.user_id == user.pk and delivery.rider.is_approved
        return "rider" if own and delivery.status in TRACKABLE_STATUSES else None
    if user.role == Role.CUSTOMER:
        own = delivery.order.customer_id == user.pk
        return "customer" if own and delivery.status in CUSTOMER_VISIBLE_STATUSES else None
    return None


def serialise_location(location):
    age = (timezone.now() - location.recorded_at).total_seconds()
    return {"delivery_id": location.delivery_id, "latitude": float(location.latitude),
            "longitude": float(location.longitude), "accuracy": location.accuracy,
            "recorded_at": location.recorded_at.isoformat(),
            "is_stale": age > settings.LOCATION_STALE_AFTER_SECONDS}


def latest_location(delivery):
    """Only the current rider's fixes are ever shown."""
    if delivery.rider_id is None:
        return None
    location = delivery.locations.filter(rider_id=delivery.rider_id).order_by("-recorded_at", "-id").first()
    return serialise_location(location) if location else None


def record_location(user, delivery_id, payload):
    """Validate, throttle, store and broadcast. Returns None when throttled."""
    serializer = LocationSerializer(data=payload)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data

    delivery = Delivery.objects.select_related("rider__user", "order").filter(pk=delivery_id).first()
    if delivery is None or user.role != Role.RIDER or tracking_access(user, delivery) != "rider":
        raise DomainError("No active delivery of yours accepts locations.", code="tracking_not_allowed")

    now = timezone.now()
    recorded_at = data.get("recorded_at") or now
    if recorded_at < now - timedelta(seconds=settings.LOCATION_MAX_AGE_SECONDS) or \
            recorded_at > now + timedelta(seconds=30):
        raise DomainError("The location fix is too old or in the future.", code="stale_location")
    interval = settings.LOCATION_MIN_INTERVAL_SECONDS
    if interval and not cache.add(f"loc-throttle:{delivery.pk}:{user.pk}", 1, interval):
        return None
    last = delivery.locations.filter(rider=delivery.rider).order_by("-recorded_at").first()
    if last and recorded_at <= last.recorded_at:
        raise Conflict("Out-of-order location.", code="out_of_order")

    with transaction.atomic():
        location = RiderLocation.objects.create(
            delivery=delivery, rider=delivery.rider, latitude=round(data["latitude"], 6),
            longitude=round(data["longitude"], 6), accuracy=data["accuracy"], recorded_at=recorded_at)
        keep = delivery.locations.order_by("-recorded_at", "-id").values("id")[:settings.LOCATION_HISTORY_LIMIT]
        delivery.locations.exclude(id__in=keep).delete()
    message = serialise_location(location)
    message.update(order_number=delivery.order.order_number, rider_id=delivery.rider.user_id)

    def _broadcast():
        for group in (f"tracking_{delivery.pk}", "monitor"):
            push_group(group, {"type": "location.update", "delivery_id": delivery.pk, "payload": message})

    transaction.on_commit(_broadcast)
    return message
