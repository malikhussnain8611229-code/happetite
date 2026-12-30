from django.conf import settings
from django.db import models

from apps.common.models import TimeStampedModel
from apps.common.storage import private_storage


class ComplaintCategory(models.TextChoices):
    INCORRECT_ORDER = "INCORRECT_ORDER"
    MISSING_ITEMS = "MISSING_ITEMS"
    FOOD_QUALITY = "FOOD_QUALITY"
    LATE_DELIVERY = "LATE_DELIVERY"
    RIDER_BEHAVIOUR = "RIDER_BEHAVIOUR"
    PAYMENT = "PAYMENT"
    OTHER = "OTHER"


class ComplaintStatus(models.TextChoices):
    OPEN = "OPEN"
    UNDER_REVIEW = "UNDER_REVIEW"
    WAITING_FOR_CUSTOMER = "WAITING_FOR_CUSTOMER"
    RESOLVED = "RESOLVED"
    REJECTED = "REJECTED"
    CLOSED = "CLOSED"


class Complaint(TimeStampedModel):
    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="complaints")
    order = models.ForeignKey("orders.Order", null=True, blank=True, on_delete=models.PROTECT,
                              related_name="complaints")
    category = models.CharField(max_length=20, choices=ComplaintCategory.choices)
    description = models.TextField(max_length=3000)
    status = models.CharField(max_length=22, choices=ComplaintStatus.choices, default=ComplaintStatus.OPEN,
                              db_index=True)
    assigned_manager = models.ForeignKey("managers.ManagerProfile", null=True, blank=True,
                                         on_delete=models.PROTECT, related_name="complaints")
    resolution_notes = models.TextField(blank=True, max_length=3000)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]


class ComplaintAttachment(TimeStampedModel):
    complaint = models.ForeignKey(Complaint, on_delete=models.PROTECT, related_name="attachments")
    image = models.FileField(storage=private_storage, upload_to="complaints/%Y/%m/")
    content_type = models.CharField(max_length=40)


class ComplaintMessage(models.Model):
    complaint = models.ForeignKey(Complaint, on_delete=models.PROTECT, related_name="messages")
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    body = models.TextField(max_length=2000)
    is_internal = models.BooleanField(default=False, help_text="Staff-only note")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]


class ComplaintHistory(models.Model):
    complaint = models.ForeignKey(Complaint, on_delete=models.PROTECT, related_name="history")
    previous_status = models.CharField(max_length=22, blank=True)
    new_status = models.CharField(max_length=22, choices=ComplaintStatus.choices)
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    note = models.CharField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]
