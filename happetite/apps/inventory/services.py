"""All stock movements go through here, under row locks and with a ledger entry.

Policy: stock is deducted when an order is placed. It is restored automatically only when
the order is cancelled/rejected before preparation starts. Returned food is restocked only
if staff explicitly choose RESTOCK for INTACT food.
"""
from django.db import transaction

from apps.audit.services import audit
from apps.common.exceptions import Conflict, DomainError
from apps.notifications.models import NotificationType
from apps.notifications.services import notify_staff

from .models import Inventory, StockTransaction, StockTransactionType


def lock_inventories(product_ids):
    """Lock rows in a fixed order to avoid deadlocks. Must run inside a transaction."""
    rows = Inventory.objects.select_for_update().filter(product_id__in=product_ids).order_by("product_id")
    return {row.product_id: row for row in rows}


def apply_change(inventory, change, transaction_type, user, order=None, note=""):
    """`inventory` must already be locked."""
    previous = inventory.quantity
    new = previous + change
    if new < 0:
        raise Conflict("Insufficient stock.", code="insufficient_stock")
    inventory.quantity = new
    inventory.save(update_fields=["quantity", "updated_at"])
    entry = StockTransaction.objects.create(
        inventory=inventory, product_id=inventory.product_id, transaction_type=transaction_type,
        quantity_change=change, previous_quantity=previous, new_quantity=new, performed_by=user,
        order=order, note=note)
    threshold = inventory.low_stock_threshold
    if previous > threshold >= new:  # notify once, when crossing the threshold
        notify_staff("manage_inventory", "Low stock", f"{inventory.product.name}: {new} left.",
                     NotificationType.LOW_STOCK, {"product_id": inventory.product_id})
    return entry


@transaction.atomic
def manual_movement(product_id, operation, quantity, user, note="", request=None):
    """operation: ADD (+quantity), REDUCE (-quantity), ADJUST (set the counted quantity)."""
    inventory = lock_inventories([product_id]).get(product_id)
    if inventory is None:
        raise DomainError("Unknown product.")
    if operation == StockTransactionType.ADD:
        change = quantity
    elif operation == StockTransactionType.REDUCE:
        change = -quantity
    else:
        change = quantity - inventory.quantity
    entry = apply_change(inventory, change, operation, user, note=note)
    audit(user, f"inventory.{operation.lower()}", inventory, request, change=change, note=note)
    return entry


@transaction.atomic
def restore_order_stock(order, user, transaction_type, note=""):
    items = list(order.items.all())
    locked = lock_inventories([i.product_id for i in items])
    for item in items:
        apply_change(locked[item.product_id], item.quantity, transaction_type, user, order=order, note=note)
