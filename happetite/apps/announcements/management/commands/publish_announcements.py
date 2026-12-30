from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.announcements.models import Announcement
from apps.announcements.services import dispatch_if_due


class Command(BaseCommand):
    help = "Notify recipients of scheduled announcements that are now due (run every minute)."

    def handle(self, *args, **options):
        due = Announcement.objects.filter(notified_at__isnull=True, is_active=True, publish_at__lte=timezone.now())
        sent = sum(dispatch_if_due(pk) for pk in due.values_list("pk", flat=True))
        self.stdout.write(f"Published {sent} announcement(s).")
