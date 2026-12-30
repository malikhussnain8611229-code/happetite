from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.common.models import TimeStampedModel


class Audience(models.TextChoices):
    ALL = "ALL"
    CUSTOMERS = "CUSTOMERS"
    RIDERS = "RIDERS"
    MANAGERS = "MANAGERS"


class Announcement(TimeStampedModel):
    title = models.CharField(max_length=150)
    body = models.TextField(max_length=3000)
    audience = models.CharField(max_length=10, choices=Audience.choices, default=Audience.ALL)
    publish_at = models.DateTimeField(default=timezone.now)
    expires_at = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    notified_at = models.DateTimeField(null=True, blank=True, editable=False)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")

    class Meta:
        ordering = ["-publish_at", "-id"]
