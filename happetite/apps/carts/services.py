"""Cart rules: totals are always computed from CURRENT server prices. Items that became
unavailable or exceed stock stay visible, are flagged, and block checkout."""
from decimal import Decimal

from django.db import transaction

from apps.common.exceptions import Conflict, DomainError
from apps.orders.pricing import delivery_fee_for, outstanding_dues
from apps.products.models import Product
from apps.restaurant.models import Restaurant

from .models import MAX_ITEM_QUANTITY, Cart, CartItem


def get_cart(user, lock=False):
    Cart.objects.get_or_create(customer=user)
    qs = Cart.objects.select_for_update() if lock else Cart.objects.all()
    return qs.get(customer=user)


def item_problem(product, quantity):
    """Why this line cannot be ordered, or None."""
    category = product.category
    if product.is_archived or not product.is_active or category.is_archived or not category.is_active:
        return "no_longer_sold"
    if not product.is_available:
        return "temporarily_unavailable"
    stock = getattr(product, "inventory", None)
    if not stock or stock.quantity == 0:
        return "out_of_stock"
    if quantity > stock.quantity:
        return "insufficient_stock"
    return None


@transaction.atomic
def set_item(user, product_id, quantity, *, increment=False):
    cart = get_cart(user, lock=True)
    product = Product.objects.select_related("category", "inventory").filter(pk=product_id).first()
    if product is None:
        raise DomainError("Unknown product.")
    item = CartItem.objects.filter(cart=cart, product=product).first()
    if increment and item:
        quantity += item.quantity
    if not 1 <= quantity <= MAX_ITEM_QUANTITY:
        raise DomainError(f"Quantity must be between 1 and {MAX_ITEM_QUANTITY}.")
    problem = item_problem(product, quantity)
    if problem:
        raise Conflict(f"Cannot add {product.name}: {problem.replace('_', ' ')}.", code=problem)
    CartItem.objects.update_or_create(cart=cart, product=product,
                                      defaults={"quantity": quantity, "price_when_added": product.price})
    return cart


def summarise(user):
    cart = get_cart(user)
    lines, subtotal = [], Decimal("0.00")
    for item in cart.items.select_related("product__category", "product__inventory"):
        product = item.product
        problem = item_problem(product, item.quantity)
        line_total = product.price * item.quantity
        if not problem:
            subtotal += line_total
        lines.append({
            "id": item.id, "product": product.id, "name": product.name, "quantity": item.quantity,
            "unit_price": product.price, "line_total": line_total, "problem": problem,
            "price_changed": product.price != item.price_when_added,
        })
    restaurant = Restaurant.load()
    fee = delivery_fee_for(subtotal, restaurant) if subtotal else Decimal("0.00")
    dues = outstanding_dues(user)
    return {
        "items": lines, "subtotal": subtotal, "delivery_fee": fee, "previous_dues": dues,
        "total": subtotal + fee + dues if subtotal else Decimal("0.00"), "currency": restaurant.currency,
        "can_checkout": bool(lines) and all(not line["problem"] for line in lines)
        and subtotal >= restaurant.minimum_order_amount and restaurant.is_accepting_orders,
    }
