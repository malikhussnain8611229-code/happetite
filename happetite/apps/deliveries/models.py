from django.conf import settings
from django.db import models

from apps.common.models import TimeStampedModel


class DeliveryStatus(models.TextChoices):
    UNASSIGNED = "UNASSIGNED"
    ASSIGNED = "ASSIGNED"
    ACCEPTED = "ACCEPTED"
    PICKED_UP = "PICKED_UP"
    ON_THE_WAY = "ON_THE_WAY"
    FAILED = "FAILED"
    RETURNING = "RETURNING"
    DELIVERED = "DELIVERED"
    RETURNED = "RETURNED"
    CANCELLED = "CANCELLED"


# Rider is busy / may share location.
ACTIVE_STATUSES = [DeliveryStatus.ASSIGNED, DeliveryStatus.ACCEPTED, DeliveryStatus.PICKED_UP,
                   DeliveryStatus.ON_THE_WAY, DeliveryStatus.FAILED, DeliveryStatus.RETURNING]
TRACKABLE_STATUSES = [s for s in ACTIVE_STATUSES if s != DeliveryStatus.ASSIGNED]
CUSTOMER_VISIBLE_STATUSES = [DeliveryStatus.PICKED_UP, DeliveryStatus.ON_THE_WAY]


class Delivery(TimeStampedModel):
    order = models.OneToOneField("orders.Order", on_delete=models.PROTECT, related_name="delivery")
    rider = models.ForeignKey("riders.RiderProfile", null=True, blank=True, on_delete=models.PROTECT,
                              related_name="deliveries")
    status = models.CharField(max_length=12, choices=DeliveryStatus.choices,
                              default=DeliveryStatus.UNASSIGNED, db_index=True)
    assigned_at = models.DateTimeField(null=True, blank=True)
    accepted_at = models.DateTimeField(null=True, blank=True)
    picked_up_at = models.DateTimeField(null=True, blank=True)
    on_the_way_at = models.DateTimeField(null=True, blank=True)
    arrived_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    returned_to_base_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    wrong_code_attempts = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["rider", "status"])]


class AssignmentStatus(models.TextChoices):
    PENDING = "PENDING"
    ACCEPTED = "ACCEPTED"
    REJECTED = "REJECTED"
    REPLACED = "REPLACED"
    CANCELLED = "CANCELLED"


class DeliveryAssignment(TimeStampedModel):
    """History of every rider offered a delivery."""

    delivery = models.ForeignKey(Delivery, on_delete=models.PROTECT, related_name="assignments")
    rider = models.ForeignKey("riders.RiderProfile", on_delete=models.PROTECT, related_name="assignments")
    assigned_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    status = models.CharField(max_length=10, choices=AssignmentStatus.choices, default=AssignmentStatus.PENDING)
    response_reason = models.CharField(max_length=300, blank=True)
    responded_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]


class ContactMethod(models.TextChoices):
    CALL = "CALL"
    SMS = "SMS"
    IN_APP = "IN_APP"
    DOORBELL = "DOORBELL"


class ContactOutcome(models.TextChoices):
    NO_ANSWER = "NO_ANSWER"
    UNREACHABLE = "UNREACHABLE"
    ANSWERED = "ANSWERED"


class ContactAttempt(models.Model):
    delivery = models.ForeignKey(Delivery, on_delete=models.PROTECT, related_name="contact_attempts")
    rider = models.ForeignKey("riders.RiderProfile", on_delete=models.PROTECT, related_name="+")
    method = models.CharField(max_length=10, choices=ContactMethod.choices)
    outcome = models.CharField(max_length=12, choices=ContactOutcome.choices)
    note = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]


class FailureReason(models.TextChoices):
    NO_ANSWER = "NO_ANSWER"
    CUSTOMER_UNAVAILABLE = "CUSTOMER_UNAVAILABLE"
    CUSTOMER_REFUSED = "CUSTOMER_REFUSED"
    INCORRECT_ADDRESS = "INCORRECT_ADDRESS"
    CANNOT_LOCATE = "CANNOT_LOCATE"
    OTHER = "OTHER"
    RESTAURANT_ABORTED = "RESTAURANT_ABORTED"


CUSTOMER_FAULT_REASONS = {FailureReason.NO_ANSWER, FailureReason.CUSTOMER_UNAVAILABLE,
                          FailureReason.CUSTOMER_REFUSED, FailureReason.INCORRECT_ADDRESS}


class ManagerDecision(models.TextChoices):
    PENDING = "PENDING"
    RETRY = "RETRY"
    RETURN = "RETURN"


class FoodCondition(models.TextChoices):
    INTACT = "INTACT"
    DAMAGED = "DAMAGED"
    SPOILED = "SPOILED"


class Disposition(models.TextChoices):
    RESTOCK = "RESTOCK"
    DISCARD = "DISCARD"


class FailedDeliveryReport(TimeStampedModel):
    delivery = models.ForeignKey(Delivery, on_delete=models.PROTECT, related_name="failure_reports")
    rider = models.ForeignKey("riders.RiderProfile", on_delete=models.PROTECT, related_name="failure_reports")
    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    reported_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    reason = models.CharField(max_length=24, choices=FailureReason.choices)
    notes = models.CharField(max_length=500, blank=True)
    decision = models.CharField(max_length=8, choices=ManagerDecision.choices, default=ManagerDecision.PENDING)
    decision_notes = models.CharField(max_length=500, blank=True)
    decided_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT,
                                   related_name="+")
    decided_at = models.DateTimeField(null=True, blank=True)
    return_confirmed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True,
                                            on_delete=models.PROTECT, related_name="+")
    return_confirmed_at = models.DateTimeField(null=True, blank=True)
    food_condition = models.CharField(max_length=8, choices=FoodCondition.choices, blank=True)
    disposition = models.CharField(max_length=8, choices=Disposition.choices, blank=True)
    final_resolution = models.CharField(max_length=500, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]


class RiderLocation(models.Model):
    delivery = models.ForeignKey(Delivery, on_delete=models.CASCADE, related_name="locations")
    rider = models.ForeignKey("riders.RiderProfile", on_delete=models.PROTECT, related_name="locations")
    latitude = models.DecimalField(max_digits=9, decimal_places=6)
    longitude = models.DecimalField(max_digits=9, decimal_places=6)
    accuracy = models.FloatField()
    recorded_at = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-recorded_at", "-id"]
        indexes = [models.Index(fields=["delivery", "-recorded_at"]), models.Index(fields=["created_at"])]


class DeliveryMessage(models.Model):
    """In-app rider <-> customer chat, only while the delivery is active."""

    delivery = models.ForeignKey(Delivery, on_delete=models.PROTECT, related_name="messages")
    sender = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    body = models.CharField(max_length=500)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]
