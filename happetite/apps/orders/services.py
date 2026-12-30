import secrets
from decimal import Decimal

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied

from apps.accounts.models import Role
from apps.audit.services import audit
from apps.carts.services import get_cart, item_problem
from apps.common.exceptions import Conflict, DomainError
from apps.customers.models import Address
from apps.inventory.models import StockTransactionType
from apps.inventory.services import apply_change, lock_inventories, restore_order_stock
from apps.notifications.models import NotificationType
from apps.notifications.services import notify_staff
from apps.payments import services as payment_services
from apps.restaurant.models import Restaurant

from .models import ChargeStatus, CustomerCharge, Order, OrderItem, OrderStatus
from .pricing import delivery_fee_for, is_in_delivery_area
from .state_machine import record_history, transition

# Stock returns to the shelf automatically only if the kitchen had not started.
RESTOCKABLE_ON_CANCEL = {OrderStatus.PENDING, OrderStatus.CONFIRMED}


def _order_number():
    return f"HP-{timezone.localdate():%y%m%d}-{secrets.token_hex(4).upper()}"


def _check_eligible(user):
    if settings.REQUIRE_VERIFIED_EMAIL_TO_ORDER and not user.is_email_verified:
        raise PermissionDenied("Verify your email before ordering.")
    if settings.REQUIRE_VERIFIED_PHONE_TO_ORDER and not user.is_phone_verified:
        raise PermissionDenied("Verify your phone number before ordering.")


@transaction.atomic
def place_order(user, *, address_id, idempotency_key, note="", expected_total=None, expected_items=None, request=None):
    """Returns (order, created). Everything happens in one transaction or not at all."""
    cart = get_cart(user, lock=True)  # serialises this customer's concurrent submissions
    existing = Order.objects.filter(customer=user, idempotency_key=idempotency_key).first()
    if existing:
        return existing, False
    _check_eligible(user)

    restaurant = Restaurant.load()
    if not restaurant.is_accepting_orders:
        raise Conflict("The restaurant is not accepting orders right now.", code="closed")
    address = Address.objects.filter(pk=address_id, customer=user, is_deleted=False).first()
    if address is None:
        raise DomainError("Unknown delivery address.", code="invalid_address")

    if not is_in_delivery_area(address.latitude, address.longitude, restaurant):
        raise DomainError("This pin is outside our delivery area. Choose another address or adjust your pin.",
                          code="outside_delivery_area")

    items = list(cart.items.select_related("product__category").order_by("product_id"))
    if not items:
        raise DomainError("Your cart is empty.", code="empty_cart")

    if expected_items is not None and expected_items != {str(item.product_id): item.quantity for item in items}:
        raise Conflict("Your cart changed. Review it before submitting again.", code="cart_changed")

    stock = lock_inventories([i.product_id for i in items])  # row locks prevent overselling
    subtotal = Decimal("0.00")
    for item in items:
        item.product.inventory = stock[item.product_id]  # validate against the locked row
        problem = item_problem(item.product, item.quantity)
        if problem:
            raise Conflict(f"{item.product.name}: {problem.replace('_', ' ')}.", code=problem)
        subtotal += item.product.price * item.quantity
    if subtotal < restaurant.minimum_order_amount:
        raise DomainError(f"The minimum order is {restaurant.minimum_order_amount} {restaurant.currency}.")

    charges = list(CustomerCharge.objects.select_for_update().filter(customer=user, status=ChargeStatus.OUTSTANDING))
    dues = sum((c.amount for c in charges), Decimal("0.00"))
    fee = delivery_fee_for(subtotal, restaurant)
    total = subtotal + fee + dues
    if expected_total is not None and expected_total != total:
        raise Conflict(f"The total changed to {total}. Review your cart and submit again.", code="total_changed")

    order = Order.objects.create(
        order_number=_order_number(), customer=user, idempotency_key=idempotency_key, address=address,
        recipient_name=address.recipient_name, recipient_phone=address.phone,
        address_text=", ".join(filter(None, [address.line1, address.line2, address.city])),
        delivery_instructions=address.instructions, latitude=address.latitude, longitude=address.longitude,
        subtotal=subtotal, delivery_fee=fee, previous_dues=dues, total=total, customer_note=note,
        preparation_minutes=max(i.product.preparation_minutes for i in items),
        delivery_code=f"{secrets.randbelow(10 ** 6):06d}")
    OrderItem.objects.bulk_create([
        OrderItem(order=order, product=i.product, product_name=i.product.name, unit_price=i.product.price,
                  quantity=i.quantity, line_total=i.product.price * i.quantity) for i in items])
    for item in items:
        apply_change(stock[item.product_id], -item.quantity, StockTransactionType.SALE, user, order=order)
    payment_services.create_payment(order, user)
    CustomerCharge.objects.filter(pk__in=[c.pk for c in charges]).update(
        status=ChargeStatus.APPLIED, applied_order=order)
    record_history(order, "", order.status, user)
    cart.items.all().delete()
    notify_staff("manage_orders", "New order", f"{order.order_number}: {total} {restaurant.currency}",
                 NotificationType.ORDER_PLACED, {"order_number": order.order_number})
    audit(user, "order.placed", order, request, total=total)
    return order, True


def lock_order(order_id):
    return Order.objects.select_for_update(of=("self",)).select_related("customer").get(pk=order_id)


def release_charges(order):
    order.applied_charges.filter(status=ChargeStatus.APPLIED).update(
        status=ChargeStatus.OUTSTANDING, applied_order=None)


@transaction.atomic
def close_without_delivery(order_id, new_status, actor, *, reason="", notes="", request=None):
    """Customer/restaurant/admin cancellation and rejection."""
    from apps.deliveries.services import cancel_delivery_for

    order = lock_order(order_id)
    previous = order.status
    transition(order, new_status, actor, reason=reason, notes=notes)
    if previous in RESTOCKABLE_ON_CANCEL:
        restore_order_stock(order, actor, StockTransactionType.CANCEL_RESTORE, note=new_status)
    payment_services.mark_failed(order, actor, f"Order {new_status}")
    release_charges(order)
    cancel_delivery_for(order)
    if actor.role == Role.CUSTOMER:
        notify_staff("manage_orders", "Order cancelled", f"{order.order_number} was cancelled by the customer.",
                     NotificationType.ORDER_STATUS, {"order_number": order.order_number})
    audit(actor, "order.closed", order, request, status=new_status, reason=reason)
    return order


@transaction.atomic
def advance(order_id, new_status, actor, *, reason="", notes="", request=None):
    """Kitchen progression: CONFIRMED, PREPARING, READY_FOR_PICKUP."""
    order = lock_order(order_id)
    transition(order, new_status, actor, reason=reason, notes=notes)
    audit(actor, "order.status", order, request, status=new_status)
    return order
