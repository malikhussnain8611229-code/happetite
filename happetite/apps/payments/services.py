"""Cash on Delivery ledger. Delivery status and payment status move independently:
PENDING -> COLLECTED (rider) -> VERIFIED or ADJUSTED (staff) -> REFUNDED; PENDING -> FAILED."""
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from apps.audit.services import audit
from apps.common.exceptions import Conflict, DomainError
from apps.notifications.models import NotificationType
from apps.notifications.services import notify_staff

from .models import AdjustmentType, Payment, PaymentAdjustment, PaymentHistory, PaymentStatus


def _set_status(payment, new_status, actor, amount, note="", previous=None):
    previous = payment.status if previous is None else previous
    payment.status = new_status
    payment.save()
    PaymentHistory.objects.create(payment=payment, previous_status=previous, new_status=new_status,
                                  amount=amount, changed_by=actor, note=note[:300])


def create_payment(order, actor):
    payment = Payment.objects.create(order=order, amount_due=order.total)
    PaymentHistory.objects.create(payment=payment, new_status=payment.status, amount=order.total, changed_by=actor)
    return payment


def mark_failed(order, actor, note):
    payment = Payment.objects.select_for_update().get(order=order)
    if payment.status == PaymentStatus.PENDING:
        _set_status(payment, PaymentStatus.FAILED, actor, Decimal("0.00"), note)


def _lock(payment_id):
    return Payment.objects.select_for_update(of=("self",)).select_related("order").get(pk=payment_id)


@transaction.atomic
def collect(payment_id, actor, amount, note="", request=None):
    """The assigned rider confirms the cash received after delivery."""
    from apps.orders.models import ChargeStatus, OrderStatus

    payment = _lock(payment_id)
    order = payment.order
    delivery = getattr(order, "delivery", None)
    if not delivery or not delivery.rider or delivery.rider.user_id != actor.pk:
        raise DomainError("This payment does not belong to one of your deliveries.")
    if order.status != OrderStatus.DELIVERED:
        raise Conflict("Cash can be confirmed only after delivery.")
    if payment.status != PaymentStatus.PENDING:
        raise Conflict("Collection was already recorded.")
    if amount != payment.amount_due and not note.strip():
        raise DomainError("Explain why the amount differs from the amount due.")
    payment.amount_collected, payment.collected_by, payment.collected_at = amount, actor, timezone.now()
    _set_status(payment, PaymentStatus.COLLECTED, actor, amount, note)
    if amount >= payment.amount_due:
        order.applied_charges.filter(status=ChargeStatus.APPLIED).update(status=ChargeStatus.PAID)
    notify_staff("manage_payments", "Cash collected", f"{order.order_number}: {amount} awaiting verification.",
                 NotificationType.PAYMENT, {"order_number": order.order_number})
    audit(actor, "payment.collected", payment, request, amount=amount)
    return payment


@transaction.atomic
def verify(payment_id, actor, amount_received, note="", request=None):
    """Staff reconcile the cash the rider handed over."""
    payment = _lock(payment_id)
    if payment.status != PaymentStatus.COLLECTED:
        raise Conflict("Only collected payments can be verified.")
    if payment.collected_by_id == actor.pk:
        raise DomainError("The collector cannot verify their own collection.")
    difference = amount_received - payment.amount_due
    if difference and not note.strip():
        raise DomainError("A note is required when the amount does not match.")
    payment.amount_collected, payment.verified_by, payment.verified_at = amount_received, actor, timezone.now()
    if difference:
        PaymentAdjustment.objects.create(payment=payment, adjustment_type=AdjustmentType.ADJUSTMENT,
                                         amount=difference, reason=note, created_by=actor)
        _set_status(payment, PaymentStatus.ADJUSTED, actor, amount_received, note)
    else:
        _set_status(payment, PaymentStatus.VERIFIED, actor, amount_received, note)
    audit(actor, "payment.verified", payment, request, amount=amount_received, difference=difference)
    return payment


@transaction.atomic
def refund(payment_id, actor, amount, reason, request=None):
    payment = _lock(payment_id)
    if payment.status not in (PaymentStatus.VERIFIED, PaymentStatus.ADJUSTED, PaymentStatus.REFUNDED):
        raise Conflict("Only reconciled payments can be refunded.")
    if amount > payment.amount_collected - payment.amount_refunded:
        raise DomainError("The refund exceeds the amount collected.")
    payment.amount_refunded += amount
    PaymentAdjustment.objects.create(payment=payment, adjustment_type=AdjustmentType.REFUND, amount=-amount,
                                     reason=reason, created_by=actor)
    _set_status(payment, PaymentStatus.REFUNDED, actor, amount, reason)
    audit(actor, "payment.refunded", payment, request, amount=amount, reason=reason)
    return payment
