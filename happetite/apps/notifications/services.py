"""Persist notifications, then push them over WebSockets after the transaction commits."""
import logging

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.db import transaction

from apps.accounts.models import Role, User

from .models import Notification

logger = logging.getLogger(__name__)


def user_group(user_id):
    return f"notify_{user_id}"


def serialise(n):
    return {"id": n.id, "title": n.title, "message": n.message, "notification_type": n.notification_type,
            "data": n.data, "is_read": n.is_read, "created_at": n.created_at.isoformat()}


def push_group(group, message):
    """Best effort: a Redis outage must never break a business operation."""
    try:
        async_to_sync(get_channel_layer().group_send)(group, message)
    except Exception:  # noqa: BLE001
        logger.warning("Real-time push to %s failed", group, exc_info=True)


def notify_many(recipients, title, message, notification_type, data=None):
    created = Notification.objects.bulk_create([
        Notification(recipient=r, title=title[:150], message=message[:1000],
                     notification_type=notification_type, data=data or {})
        for r in recipients
    ])

    def _push():
        for n in created:
            push_group(user_group(n.recipient_id), {"type": "notification.message", "payload": serialise(n)})

    transaction.on_commit(_push)
    return created


def notify(recipient, title, message, notification_type, data=None):
    return notify_many([recipient], title, message, notification_type, data)[0]


def staff_users(permission_code):
    """Active admins plus active managers holding `permission_code`."""
    admins = User.objects.filter(role=Role.ADMIN, is_active=True)
    managers = User.objects.filter(role=Role.MANAGER, is_active=True,
                                   manager_profile__grants__code=permission_code)
    return list((admins | managers).distinct())


def notify_staff(permission_code, title, message, notification_type, data=None):
    return notify_many(staff_users(permission_code), title, message, notification_type, data)
