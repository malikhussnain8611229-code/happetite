from django.conf import settings
from django.db import models

from apps.common.models import TimeStampedModel


class Inventory(TimeStampedModel):
    product = models.OneToOneField("products.Product", on_delete=models.PROTECT, related_name="inventory")
    quantity = models.PositiveIntegerField(default=0)
    low_stock_threshold = models.PositiveIntegerField(default=5)

    class Meta:
        ordering = ["product__name"]
        constraints = [models.CheckConstraint(condition=models.Q(quantity__gte=0), name="inventory_not_negative")]

    @property
    def is_low(self):
        return self.quantity <= self.low_stock_threshold


class StockTransactionType(models.TextChoices):
    ADD = "ADD"
    REDUCE = "REDUCE"
    ADJUST = "ADJUST"
    SALE = "SALE"
    CANCEL_RESTORE = "CANCEL_RESTORE"
    RETURN_RESTORE = "RETURN_RESTORE"


class StockTransaction(models.Model):
    """Append-only ledger of every stock movement."""

    inventory = models.ForeignKey(Inventory, on_delete=models.PROTECT, related_name="transactions")
    product = models.ForeignKey("products.Product", on_delete=models.PROTECT, related_name="stock_transactions")
    transaction_type = models.CharField(max_length=16, choices=StockTransactionType.choices)
    quantity_change = models.IntegerField()
    previous_quantity = models.PositiveIntegerField()
    new_quantity = models.PositiveIntegerField()
    performed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    order = models.ForeignKey("orders.Order", null=True, blank=True, on_delete=models.PROTECT,
                              related_name="stock_transactions")
    note = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at", "-id"]
