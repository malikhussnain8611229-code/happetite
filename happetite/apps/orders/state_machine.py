"""The single authority on order status changes. Nothing else writes Order.status."""
from apps.accounts.models import Role
from apps.common.exceptions import Conflict
from apps.notifications.models import NotificationType
from apps.notifications.services import notify

from .models import OrderStatus as S
from .models import OrderStatusHistory

C, M, A, R = Role.CUSTOMER, Role.MANAGER, Role.ADMIN, Role.RIDER
STAFF = {M, A}

TERMINAL_STATUSES = {S.REJECTED, S.DELIVERED, S.CANCELLED_BY_CUSTOMER, S.CANCELLED_BY_RESTAURANT,
                     S.CANCELLED_BY_ADMIN, S.RETURNED_TO_RESTAURANT}
OPEN_STATUSES = [s for s in S.values if s not in TERMINAL_STATUSES]
FAILURE_STATUSES = {S.DELIVERY_FAILED, S.CUSTOMER_UNAVAILABLE, S.CUSTOMER_REFUSED}

# current status -> {next status: roles allowed to request it}
TRANSITIONS = {
    S.PENDING: {S.CONFIRMED: STAFF, S.REJECTED: STAFF, S.CANCELLED_BY_CUSTOMER: {C}},
    S.CONFIRMED: {S.PREPARING: STAFF, S.CANCELLED_BY_CUSTOMER: {C}},
    S.PREPARING: {S.READY_FOR_PICKUP: STAFF},
    S.READY_FOR_PICKUP: {S.RIDER_ASSIGNED: STAFF},
    S.RIDER_ASSIGNED: {S.PICKED_UP: {R}, S.READY_FOR_PICKUP: {R, M, A}},
    S.PICKED_UP: {S.ON_THE_WAY: {R}, S.DELIVERY_FAILED: {R, M, A}},
    S.ON_THE_WAY: {S.DELIVERED: {R, M, A}, S.DELIVERY_FAILED: {R, M, A},
                   S.CUSTOMER_UNAVAILABLE: {R}, S.CUSTOMER_REFUSED: {R}},
}
# Restaurant/admin cancellation is possible until the food leaves with the rider.
for _status in (S.PENDING, S.CONFIRMED, S.PREPARING, S.READY_FOR_PICKUP, S.RIDER_ASSIGNED):
    TRANSITIONS[_status][S.CANCELLED_BY_RESTAURANT] = {M}
    TRANSITIONS[_status][S.CANCELLED_BY_ADMIN] = {A}
for _status in FAILURE_STATUSES:
    TRANSITIONS[_status] = {S.RETURNING_TO_RESTAURANT: {R, M, A}, S.ON_THE_WAY: {M, A}}
TRANSITIONS[S.RETURNING_TO_RESTAURANT] = {S.RETURNED_TO_RESTAURANT: STAFF}


def can_transition(current, new, role):
    return role in TRANSITIONS.get(current, {}).get(new, set())


def transition(order, new_status, actor, *, reason="", notes=""):
    """`order` must be locked (select_for_update) by the caller's transaction."""
    previous = order.status
    if not can_transition(previous, new_status, actor.role):
        raise Conflict(f"Cannot change an order from {previous} to {new_status} as {actor.role}.",
                       code="invalid_transition")
    order.status = new_status
    order.save(update_fields=["status", "updated_at"])
    record_history(order, previous, new_status, actor, reason, notes)
    notify(order.customer, f"Order {order.order_number}",
           f"Your order is now: {S(new_status).label}.", NotificationType.ORDER_STATUS,
           {"order_number": order.order_number, "status": new_status})
    return order


def record_history(order, previous, new, actor, reason="", notes=""):
    return OrderStatusHistory.objects.create(order=order, previous_status=previous, new_status=new,
                                             changed_by=actor, reason=reason[:300], notes=notes[:500])
