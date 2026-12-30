from decimal import Decimal

from django.core.validators import MinValueValidator
from django.db import models
from django.db.models.functions import Lower

from apps.common.models import TimeStampedModel


class Category(TimeStampedModel):
    name = models.CharField(max_length=80)
    name_ur = models.CharField(max_length=80, blank=True)
    description = models.CharField(max_length=300, blank=True)
    is_active = models.BooleanField(default=True)
    is_archived = models.BooleanField(default=False)
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "name"]
        constraints = [
            models.UniqueConstraint(Lower("name"), condition=models.Q(is_archived=False),
                                    name="unique_live_category_name"),
        ]


class Product(TimeStampedModel):
    class Heat(models.TextChoices):
        MILD = "MILD", "Mild"
        MEDIUM = "MEDIUM", "Medium"
        HOT = "HOT", "Hot"

    class PairingRole(models.TextChoices):
        SIDE = "SIDE", "Side"
        DRINK = "DRINK", "Drink"


    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="products")
    name = models.CharField(max_length=120, db_index=True)
    description = models.TextField(blank=True, max_length=2000)
    name_ur = models.CharField(max_length=120, blank=True)
    description_ur = models.TextField(blank=True, max_length=2000)
    spice_level = models.CharField(max_length=6, choices=Heat.choices, blank=True)
    serving_size = models.CharField(max_length=80, blank=True)
    ingredients = models.TextField(blank=True, max_length=600)
    allergens = models.TextField(blank=True, max_length=600)
    pairing_role = models.CharField(max_length=5, choices=PairingRole.choices, blank=True)
    is_featured = models.BooleanField(default=False)
    price = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal("0.01"))])
    preparation_minutes = models.PositiveSmallIntegerField(default=15)
    is_available = models.BooleanField(default=True, help_text="Temporarily switch off without hiding")
    is_active = models.BooleanField(default=True, help_text="Hidden from customers when false")
    is_archived = models.BooleanField(default=False)

    class Meta:
        ordering = ["name", "id"]
        constraints = [models.CheckConstraint(condition=models.Q(price__gt=0), name="product_price_positive")]
        indexes = [models.Index(fields=["category", "is_active", "is_archived"])]


class ProductImage(TimeStampedModel):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to="products/%Y/%m/")
    alt_text = models.CharField(max_length=150, blank=True)
    is_primary = models.BooleanField(default=False)

    class Meta:
        ordering = ["-is_primary", "created_at"]
