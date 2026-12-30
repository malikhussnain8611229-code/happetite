from decimal import Decimal

from django.core.validators import MinValueValidator
from django.db import models

from apps.common.models import TimeStampedModel

ZERO = [MinValueValidator(Decimal("0"))]


class Restaurant(TimeStampedModel):
    """The one and only restaurant. The primary key is pinned to 1 by a database constraint."""

    id = models.PositiveSmallIntegerField(primary_key=True, default=1, editable=False)
    name = models.CharField(max_length=120, default="Happetite")
    description = models.TextField(blank=True, max_length=2000)
    opening_time = models.TimeField(null=True, blank=True)
    closing_time = models.TimeField(null=True, blank=True)
    phone = models.CharField(max_length=20, blank=True)
    email = models.EmailField(blank=True)
    address = models.CharField(max_length=300, blank=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    delivery_radius_km = models.DecimalField(
        max_digits=6, decimal_places=2, null=True, blank=True,
        validators=[MinValueValidator(Decimal("0.01"))])
    currency = models.CharField(max_length=3, default="PKR")
    delivery_fee = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("150.00"), validators=ZERO)
    free_delivery_threshold = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True, validators=ZERO)
    minimum_order_amount = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("0.00"), validators=ZERO)
    rider_fee_per_delivery = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("100.00"), validators=ZERO)
    is_accepting_orders = models.BooleanField(default=True)
    rider_openings = models.PositiveSmallIntegerField(default=0)
    max_active_deliveries_per_rider = models.PositiveSmallIntegerField(default=1)
    min_contact_attempts = models.PositiveSmallIntegerField(default=2)
    return_wait_minutes = models.PositiveSmallIntegerField(default=10)
    charge_fee_on_customer_fault = models.BooleanField(default=False)

    class Meta:
        constraints = [models.CheckConstraint(condition=models.Q(id=1), name="single_restaurant_row")]

    @classmethod
    def load(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def delete(self, *args, **kwargs):
        raise models.ProtectedError("The restaurant record cannot be deleted.", [self])


class SiteAppearance(TimeStampedModel):
    class Area(models.TextChoices):
        STOREFRONT = "storefront", "Storefront"
        ADMIN = "admin", "Admin dashboard"
        MANAGER = "manager", "Manager dashboard"

    area = models.CharField(max_length=12, primary_key=True, choices=Area.choices)
    design = models.CharField(max_length=40, default="classic")
