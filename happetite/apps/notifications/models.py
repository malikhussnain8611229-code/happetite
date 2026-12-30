from django.conf import settings
from django.db import models


class NotificationType(models.TextChoices):
    ORDER_PLACED = "ORDER_PLACED"
    ORDER_STATUS = "ORDER_STATUS"
    RIDER_ASSIGNMENT = "RIDER_ASSIGNMENT"
    DELIVERY_FAILED = "DELIVERY_FAILED"
    PAYMENT = "PAYMENT"
    COMPLAINT = "COMPLAINT"
    APPLICATION = "APPLICATION"
    LOW_STOCK = "LOW_STOCK"
    ANNOUNCEMENT = "ANNOUNCEMENT"
    MESSAGE = "MESSAGE"


class Notification(models.Model):
    recipient = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications")
    title = models.CharField(max_length=150)
    message = models.CharField(max_length=1000)
    notification_type = models.CharField(max_length=20, choices=NotificationType.choices)
    data = models.JSONField(default=dict, blank=True)
    is_read = models.BooleanField(default=False)
    read_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["recipient", "is_read", "-created_at"])]
