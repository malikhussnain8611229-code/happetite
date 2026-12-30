from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.deliveries.models import RiderLocation


class Command(BaseCommand):
    help = "Delete GPS points older than LOCATION_RETENTION_DAYS (run daily)."

    def handle(self, *args, **options):
        cutoff = timezone.now() - timedelta(days=settings.LOCATION_RETENTION_DAYS)
        count, _ = RiderLocation.objects.filter(created_at__lt=cutoff).delete()
        self.stdout.write(f"Deleted {count} location points.")
