from django.conf import settings
from django.db import models

from apps.common.models import TimeStampedModel


class OrderStatus(models.TextChoices):
    PENDING = "PENDING"
    CONFIRMED = "CONFIRMED"
    REJECTED = "REJECTED"
    PREPARING = "PREPARING"
    READY_FOR_PICKUP = "READY_FOR_PICKUP"
    RIDER_ASSIGNED = "RIDER_ASSIGNED"
    PICKED_UP = "PICKED_UP"
    ON_THE_WAY = "ON_THE_WAY"
    DELIVERED = "DELIVERED"
    CANCELLED_BY_CUSTOMER = "CANCELLED_BY_CUSTOMER"
    CANCELLED_BY_RESTAURANT = "CANCELLED_BY_RESTAURANT"
    CANCELLED_BY_ADMIN = "CANCELLED_BY_ADMIN"
    DELIVERY_FAILED = "DELIVERY_FAILED"
    CUSTOMER_UNAVAILABLE = "CUSTOMER_UNAVAILABLE"
    CUSTOMER_REFUSED = "CUSTOMER_REFUSED"
    RETURNING_TO_RESTAURANT = "RETURNING_TO_RESTAURANT"
    RETURNED_TO_RESTAURANT = "RETURNED_TO_RESTAURANT"


class Order(TimeStampedModel):
    order_number = models.CharField(max_length=24, unique=True, editable=False)
    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="orders")
    status = models.CharField(max_length=30, choices=OrderStatus.choices, default=OrderStatus.PENDING, db_index=True)
    idempotency_key = models.CharField(max_length=64)

    # Address snapshot: editing or deleting an address never rewrites history.
    address = models.ForeignKey("customers.Address", on_delete=models.PROTECT, related_name="+")
    recipient_name = models.CharField(max_length=120)
    recipient_phone = models.CharField(max_length=16)
    address_text = models.CharField(max_length=500)
    delivery_instructions = models.CharField(max_length=300, blank=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6)
    longitude = models.DecimalField(max_digits=9, decimal_places=6)

    subtotal = models.DecimalField(max_digits=12, decimal_places=2)
    delivery_fee = models.DecimalField(max_digits=10, decimal_places=2)
    previous_dues = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=12, decimal_places=2)
    customer_note = models.CharField(max_length=300, blank=True)
    preparation_minutes = models.PositiveSmallIntegerField(default=0)
    delivery_code = models.CharField(max_length=6, editable=False)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(fields=["customer", "idempotency_key"], name="unique_order_submission"),
            models.CheckConstraint(condition=models.Q(total__gte=0, subtotal__gte=0), name="order_amounts_valid"),
        ]
        indexes = [models.Index(fields=["customer", "-created_at"]), models.Index(fields=["status", "-created_at"])]


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.PROTECT, related_name="items")
    product = models.ForeignKey("products.Product", on_delete=models.PROTECT, related_name="order_items")
    product_name = models.CharField(max_length=120)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.PositiveSmallIntegerField()
    line_total = models.DecimalField(max_digits=12, decimal_places=2)

    class Meta:
        ordering = ["id"]
        constraints = [models.UniqueConstraint(fields=["order", "product"], name="unique_order_product")]


class OrderStatusHistory(models.Model):
    order = models.ForeignKey(Order, on_delete=models.PROTECT, related_name="history")
    previous_status = models.CharField(max_length=30, blank=True)
    new_status = models.CharField(max_length=30, choices=OrderStatus.choices)
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    reason = models.CharField(max_length=300, blank=True)
    notes = models.CharField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["created_at", "id"]


class ChargeStatus(models.TextChoices):
    OUTSTANDING = "OUTSTANDING"
    APPLIED = "APPLIED"
    PAID = "PAID"
    WAIVED = "WAIVED"


class CustomerCharge(TimeStampedModel):
    """Delivery fee owed after a customer-fault failed delivery (only if enabled)."""

    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="charges")
    source_order = models.OneToOneField(Order, on_delete=models.PROTECT, related_name="charge")
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(max_length=12, choices=ChargeStatus.choices, default=ChargeStatus.OUTSTANDING)
    applied_order = models.ForeignKey(Order, null=True, blank=True, on_delete=models.PROTECT,
                                      related_name="applied_charges")

    class Meta:
        ordering = ["-created_at"]
