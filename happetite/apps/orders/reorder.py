import hashlib
import json

from django.db import transaction

from apps.carts.models import MAX_ITEM_QUANTITY, CartItem
from apps.carts.services import get_cart, item_problem
from apps.common.exceptions import Conflict


def preview(order):
    cart_lines = dict(CartItem.objects.filter(cart__customer=order.customer)
                      .values_list("product_id", "quantity"))
    rows = []
    for item in order.items.select_related("product__category", "product__inventory"):
        product = item.product
        in_cart = cart_lines.get(product.pk, 0)
        problem = item_problem(product, 1)
        available = 0 if problem else max(0, min(MAX_ITEM_QUANTITY, product.inventory.quantity) - in_cart)
        add_quantity = min(item.quantity, available)
        rows.append({
            "product": product.pk,
            "name": item.product_name,
            "quantity": item.quantity,
            "in_cart": in_cart,
            "add_quantity": add_quantity,
            "old_price": str(item.unit_price),
            "current_price": str(product.price) if not problem else None,
            "problem": problem or ("quantity_limited" if add_quantity < item.quantity else None),
        })
    quote = hashlib.sha256(json.dumps(rows, sort_keys=True).encode()).hexdigest()
    return {"quote": quote, "items": rows}


@transaction.atomic
def add_to_cart(order, quote):
    cart = get_cart(order.customer, lock=True)
    current = preview(order)
    if current["quote"] != quote:
        raise Conflict("Availability, prices, or your cart changed. Review the updated dishes first.",
                       code="reorder_changed")
    for row in current["items"]:
        if row["add_quantity"]:
            CartItem.objects.update_or_create(
                cart=cart, product_id=row["product"],
                defaults={"quantity": row["in_cart"] + row["add_quantity"],
                          "price_when_added": row["current_price"]},
            )
    return current
