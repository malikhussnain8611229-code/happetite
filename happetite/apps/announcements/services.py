from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from apps.accounts.models import Role, User
from apps.notifications.models import NotificationType
from apps.notifications.services import notify_many

from .models import Announcement, Audience

AUDIENCE_ROLES = {
    Audience.ALL: [Role.ADMIN, Role.MANAGER, Role.CUSTOMER, Role.RIDER],
    Audience.CUSTOMERS: [Role.CUSTOMER],
    Audience.RIDERS: [Role.RIDER],
    Audience.MANAGERS: [Role.MANAGER],
}


def visible_to(role):
    now = timezone.now()
    audiences = [a for a, roles in AUDIENCE_ROLES.items() if role in roles]
    return Announcement.objects.filter(
        Q(expires_at__isnull=True) | Q(expires_at__gt=now),
        is_active=True, publish_at__lte=now, audience__in=audiences)


@transaction.atomic
def dispatch_if_due(announcement_id):
    """Send notifications exactly once, when the announcement becomes live."""
    item = Announcement.objects.select_for_update().get(pk=announcement_id)
    now = timezone.now()
    if item.notified_at or not item.is_active or item.publish_at > now or \
            (item.expires_at and item.expires_at <= now):
        return False
    recipients = User.objects.filter(is_active=True, role__in=AUDIENCE_ROLES[item.audience]).iterator(chunk_size=500)
    notify_many(recipients, item.title, item.body, NotificationType.ANNOUNCEMENT, {"announcement_id": item.pk})
    item.notified_at = now
    item.save(update_fields=["notified_at"])
    return True
