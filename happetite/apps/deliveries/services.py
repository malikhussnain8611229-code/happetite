"""Assignment, delivery progress, failed delivery and return workflow.

Lock order everywhere: Order -> Delivery -> RiderProfile -> Inventory.
"""
import secrets
from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from apps.accounts.models import Role
from apps.audit.services import audit
from apps.common.exceptions import Conflict, DomainError
from apps.inventory.models import StockTransactionType
from apps.inventory.services import restore_order_stock
from apps.notifications.models import NotificationType
from apps.notifications.services import notify, notify_staff, push_group
from apps.orders import services as order_services
from apps.orders.models import CustomerCharge, OrderStatus
from apps.orders.state_machine import transition
from apps.payments import services as payment_services
from apps.restaurant.models import Restaurant
from apps.riders.models import RiderEarning, RiderProfile

from .models import (ACTIVE_STATUSES, CUSTOMER_FAULT_REASONS, AssignmentStatus, ContactAttempt, ContactOutcome,
                     Delivery, DeliveryAssignment, DeliveryMessage, DeliveryStatus, Disposition,
                     FailedDeliveryReport, FailureReason, FoodCondition, ManagerDecision)

MAX_CODE_ATTEMPTS = 5


def tracking_changed(delivery_id):
    """Tell open sockets to re-check authorization (ends tracking after completion/reassignment)."""
    def _push():
        push_group(f"tracking_{delivery_id}", {"type": "tracking.changed", "delivery_id": delivery_id})
        push_group("monitor", {"type": "tracking.changed", "delivery_id": delivery_id})
    transaction.on_commit(_push)


def _set(delivery, status, **fields):
    delivery.status = status
    for key, value in fields.items():
        setattr(delivery, key, value)
    delivery.save()
    tracking_changed(delivery.id)


def _lock(delivery_id):
    """Lock the order first, then the delivery."""
    order_id = Delivery.objects.values_list("order_id", flat=True).get(pk=delivery_id)
    order = order_services.lock_order(order_id)
    delivery = Delivery.objects.select_for_update().get(pk=delivery_id)
    delivery.order = order
    return delivery


def _lock_own(delivery_id, user, *statuses):
    delivery = _lock(delivery_id)
    if delivery.rider is None or delivery.rider.user_id != user.pk:
        raise DomainError("This delivery is not assigned to you.")
    if not delivery.rider.is_approved:
        raise DomainError("Your rider approval is not active.")
    if statuses and delivery.status not in statuses:
        raise Conflict(f"Not possible while the delivery is {delivery.status}.", code="invalid_state")
    return delivery


def _close_assignment(delivery, status, reason=""):
    delivery.assignments.filter(status__in=[AssignmentStatus.PENDING, AssignmentStatus.ACCEPTED]).update(
        status=status, response_reason=reason, responded_at=timezone.now())


# --- Assignment -------------------------------------------------------------
@transaction.atomic
def assign_rider(order_id, rider_user_id, actor, request=None):
    order = order_services.lock_order(order_id)
    if order.status not in (OrderStatus.READY_FOR_PICKUP, OrderStatus.RIDER_ASSIGNED):
        raise Conflict("Riders can be assigned only to orders that are ready and not yet picked up.",
                       code="invalid_state")
    delivery = Delivery.objects.select_for_update().filter(order=order).first() or Delivery.objects.create(order=order)
    rider = RiderProfile.objects.select_for_update().filter(user_id=rider_user_id).first()
    if rider is None:
        raise DomainError("Unknown rider.")
    if not rider.is_approved:
        raise Conflict("This rider is not approved.", code="rider_not_approved")
    if not (rider.user.is_active and rider.is_online):
        raise Conflict("This rider is not online.", code="rider_offline")
    if delivery.rider_id == rider.pk:
        raise Conflict("This rider is already assigned.")
    busy = rider.deliveries.filter(status__in=ACTIVE_STATUSES).count()
    if busy >= Restaurant.load().max_active_deliveries_per_rider:
        raise Conflict("This rider already has the maximum number of active deliveries.", code="rider_busy")

    if delivery.rider_id:
        _close_assignment(delivery, AssignmentStatus.REPLACED)
        notify(delivery.rider.user, "Delivery reassigned", f"{order.order_number} was given to another rider.",
               NotificationType.RIDER_ASSIGNMENT, {"delivery_id": delivery.id})
    DeliveryAssignment.objects.create(delivery=delivery, rider=rider, assigned_by=actor)
    _set(delivery, DeliveryStatus.ASSIGNED, rider=rider, assigned_at=timezone.now(), accepted_at=None)
    if order.status == OrderStatus.READY_FOR_PICKUP:
        transition(order, OrderStatus.RIDER_ASSIGNED, actor)
    notify(rider.user, "New delivery", f"You were assigned order {order.order_number}.",
           NotificationType.RIDER_ASSIGNMENT, {"delivery_id": delivery.id})
    audit(actor, "delivery.assigned", delivery, request, rider=rider.user_id)
    return delivery


@transaction.atomic
def accept(delivery_id, user, request=None):
    delivery = _lock_own(delivery_id, user, DeliveryStatus.ASSIGNED)
    delivery.assignments.filter(status=AssignmentStatus.PENDING, rider=delivery.rider).update(
        status=AssignmentStatus.ACCEPTED, responded_at=timezone.now())
    _set(delivery, DeliveryStatus.ACCEPTED, accepted_at=timezone.now())
    audit(user, "delivery.accepted", delivery, request)
    return delivery


def _unassign(delivery, actor, reason):
    _close_assignment(delivery, AssignmentStatus.REJECTED, reason)
    _set(delivery, DeliveryStatus.UNASSIGNED, rider=None, assigned_at=None, accepted_at=None)
    transition(delivery.order, OrderStatus.READY_FOR_PICKUP, actor, reason=reason)


@transaction.atomic
def reject(delivery_id, user, reason, request=None):
    """Allowed only before accepting; afterwards staff must reassign."""
    delivery = _lock_own(delivery_id, user, DeliveryStatus.ASSIGNED)
    _unassign(delivery, user, reason)
    notify_staff("assign_riders", "Assignment rejected", f"{delivery.order.order_number}: {reason}",
                 NotificationType.RIDER_ASSIGNMENT, {"order_number": delivery.order.order_number})
    audit(user, "delivery.rejected", delivery, request, reason=reason)
    return delivery


@transaction.atomic
def release_rider(rider, actor, reason):
    """Return not-yet-picked-up jobs to the queue (suspension/deactivation)."""
    ids = list(rider.deliveries.filter(
        status__in=[DeliveryStatus.ASSIGNED, DeliveryStatus.ACCEPTED]).values_list("id", flat=True))
    for delivery_id in ids:
        delivery = _lock(delivery_id)
        _unassign(delivery, actor, reason)
    if rider.deliveries.filter(status__in=ACTIVE_STATUSES).exists():
        notify_staff("assign_riders", "Attention: rider unavailable",
                     f"{rider.user.full_name} still carries food. Resolve the delivery manually.",
                     NotificationType.DELIVERY_FAILED, {"rider_id": rider.user_id})


def cancel_delivery_for(order):
    """Called inside the order cancellation transaction."""
    delivery = Delivery.objects.select_for_update().filter(order=order).first()
    if not delivery:
        return
    if delivery.rider:
        notify(delivery.rider.user, "Delivery cancelled", f"Order {order.order_number} was cancelled.",
               NotificationType.RIDER_ASSIGNMENT, {"delivery_id": delivery.id})
    _close_assignment(delivery, AssignmentStatus.CANCELLED)
    _set(delivery, DeliveryStatus.CANCELLED, completed_at=timezone.now())


# --- Progress ---------------------------------------------------------------
@transaction.atomic
def pick_up(delivery_id, user, request=None):
    delivery = _lock_own(delivery_id, user, DeliveryStatus.ACCEPTED)
    transition(delivery.order, OrderStatus.PICKED_UP, user)
    _set(delivery, DeliveryStatus.PICKED_UP, picked_up_at=timezone.now())
    audit(user, "delivery.picked_up", delivery, request)
    return delivery


@transaction.atomic
def start_trip(delivery_id, user, request=None):
    delivery = _lock_own(delivery_id, user, DeliveryStatus.PICKED_UP)
    transition(delivery.order, OrderStatus.ON_THE_WAY, user)
    _set(delivery, DeliveryStatus.ON_THE_WAY, on_the_way_at=timezone.now())
    return delivery


@transaction.atomic
def arrive(delivery_id, user, request=None):
    delivery = _lock_own(delivery_id, user, DeliveryStatus.ON_THE_WAY)
    if not delivery.arrived_at:
        delivery.arrived_at = timezone.now()
        delivery.save(update_fields=["arrived_at", "updated_at"])
        notify(delivery.order.customer, "Your rider has arrived", "Please collect your order.",
               NotificationType.ORDER_STATUS, {"order_number": delivery.order.order_number})
    return delivery


@transaction.atomic
def record_contact(delivery_id, user, method, outcome, note=""):
    delivery = _lock_own(delivery_id, user, DeliveryStatus.PICKED_UP, DeliveryStatus.ON_THE_WAY,
                         DeliveryStatus.FAILED)
    return ContactAttempt.objects.create(delivery=delivery, rider=delivery.rider, method=method,
                                         outcome=outcome, note=note)


def _finish_delivered(delivery, actor, reason=""):
    transition(delivery.order, OrderStatus.DELIVERED, actor, reason=reason)
    now = timezone.now()
    _set(delivery, DeliveryStatus.DELIVERED, delivered_at=now, completed_at=now)
    _pay_rider(delivery)


def _pay_rider(delivery):
    RiderEarning.objects.get_or_create(
        delivery=delivery, defaults={"rider": delivery.rider, "amount": Restaurant.load().rider_fee_per_delivery})


def complete(delivery_id, user, code, request=None):
    """Delivery requires the customer's 6-digit code. Wrong guesses are committed and capped."""
    with transaction.atomic():
        delivery = _lock_own(delivery_id, user, DeliveryStatus.ON_THE_WAY)
        if delivery.wrong_code_attempts >= MAX_CODE_ATTEMPTS:
            raise Conflict("Too many wrong codes. A manager must confirm this delivery.", code="code_locked")
        if secrets.compare_digest(code, delivery.order.delivery_code):
            _finish_delivered(delivery, user)
            audit(user, "delivery.completed", delivery, request)
            return delivery
        delivery.wrong_code_attempts += 1
        delivery.save(update_fields=["wrong_code_attempts", "updated_at"])
        audit(user, "delivery.wrong_code", delivery, request)
    raise DomainError("Incorrect delivery code.", code="wrong_code")


@transaction.atomic
def override_complete(delivery_id, actor, reason, request=None):
    """Staff fallback when the customer cannot produce the code."""
    delivery = _lock(delivery_id)
    if delivery.status != DeliveryStatus.ON_THE_WAY:
        raise Conflict("Only deliveries on the way can be confirmed.", code="invalid_state")
    _finish_delivered(delivery, actor, reason)
    audit(actor, "delivery.override_completed", delivery, request, reason=reason)
    return delivery


# --- Failure and return -----------------------------------------------------
def _check_failure_evidence(delivery, reason, notes):
    attempts = delivery.contact_attempts.filter(rider=delivery.rider).exclude(
        outcome=ContactOutcome.ANSWERED).count()
    required = Restaurant.load().min_contact_attempts
    if reason in (FailureReason.NO_ANSWER, FailureReason.CUSTOMER_UNAVAILABLE):
        if not delivery.arrived_at:
            raise DomainError("Mark your arrival first.", code="arrival_required")
        if attempts < required:
            raise DomainError(f"Record at least {required} unsuccessful contact attempts.",
                              code="contact_attempts_required")
    elif reason == FailureReason.CUSTOMER_REFUSED and not delivery.arrived_at:
        raise DomainError("Mark your arrival first.", code="arrival_required")
    elif reason in (FailureReason.INCORRECT_ADDRESS, FailureReason.CANNOT_LOCATE):
        if not delivery.contact_attempts.filter(rider=delivery.rider).exists():
            raise DomainError("Try to contact the customer first.", code="contact_attempts_required")
    elif reason == FailureReason.OTHER and not notes.strip():
        raise DomainError("Describe what happened.")


def _fail(delivery, actor, reason, notes):
    status_for = {
        FailureReason.NO_ANSWER: OrderStatus.CUSTOMER_UNAVAILABLE,
        FailureReason.CUSTOMER_UNAVAILABLE: OrderStatus.CUSTOMER_UNAVAILABLE,
        FailureReason.CUSTOMER_REFUSED: OrderStatus.CUSTOMER_REFUSED,
    }
    new_status = status_for.get(reason, OrderStatus.DELIVERY_FAILED)
    if delivery.status == DeliveryStatus.PICKED_UP and new_status != OrderStatus.DELIVERY_FAILED:
        raise Conflict("Start the trip before reporting a customer problem.", code="invalid_state")
    transition(delivery.order, new_status, actor, reason=reason, notes=notes)
    _set(delivery, DeliveryStatus.FAILED)
    report = FailedDeliveryReport.objects.create(
        delivery=delivery, rider=delivery.rider, customer=delivery.order.customer, reported_by=actor,
        reason=reason, notes=notes)
    notify_staff("manage_orders", "Delivery failed", f"{delivery.order.order_number}: {reason}",
                 NotificationType.DELIVERY_FAILED,
                 {"order_number": delivery.order.order_number, "report_id": report.id})
    return report


@transaction.atomic
def report_failure(delivery_id, user, reason, notes="", request=None):
    delivery = _lock_own(delivery_id, user, DeliveryStatus.PICKED_UP, DeliveryStatus.ON_THE_WAY)
    if reason == FailureReason.RESTAURANT_ABORTED:
        raise DomainError("Only staff can abort a delivery.")
    _check_failure_evidence(delivery, reason, notes)
    report = _fail(delivery, user, reason, notes)
    audit(user, "delivery.failed", delivery, request, reason=reason)
    return report


@transaction.atomic
def abort(delivery_id, actor, notes, request=None):
    """Staff stop a delivery after pickup; the food must come back."""
    delivery = _lock(delivery_id)
    if delivery.status not in (DeliveryStatus.PICKED_UP, DeliveryStatus.ON_THE_WAY):
        raise Conflict("Only picked-up deliveries can be aborted.", code="invalid_state")
    report = _fail(delivery, actor, FailureReason.RESTAURANT_ABORTED, notes)
    _start_return(delivery, report, actor, notes)
    notify(delivery.rider.user, "Return the order", f"Bring {delivery.order.order_number} back.",
           NotificationType.RIDER_ASSIGNMENT, {"delivery_id": delivery.id})
    audit(actor, "delivery.aborted", delivery, request)
    return report


def _open_report(delivery):
    return delivery.failure_reports.select_for_update().order_by("-id").first()


def _start_return(delivery, report, actor, notes):
    report.decision, report.decided_by = ManagerDecision.RETURN, actor
    report.decided_at, report.decision_notes = timezone.now(), notes
    report.save()
    transition(delivery.order, OrderStatus.RETURNING_TO_RESTAURANT, actor, notes=notes)
    _set(delivery, DeliveryStatus.RETURNING)


@transaction.atomic
def decide(delivery_id, actor, decision, notes="", request=None):
    """Manager review: retry the delivery or bring the food back."""
    delivery = _lock(delivery_id)
    if delivery.status != DeliveryStatus.FAILED:
        raise Conflict("There is no failed delivery awaiting a decision.", code="invalid_state")
    report = _open_report(delivery)
    if decision == ManagerDecision.RETURN:
        _start_return(delivery, report, actor, notes)
    else:
        report.decision, report.decided_by = ManagerDecision.RETRY, actor
        report.decided_at, report.decision_notes = timezone.now(), notes
        report.final_resolution = "Delivery retried"
        report.save()
        transition(delivery.order, OrderStatus.ON_THE_WAY, actor, notes=notes)
        _set(delivery, DeliveryStatus.ON_THE_WAY, arrived_at=None, wrong_code_attempts=0)
    notify(delivery.rider.user, "Manager decision",
           f"{delivery.order.order_number}: {'return the food' if decision == 'RETURN' else 'try again'}.",
           NotificationType.DELIVERY_FAILED, {"delivery_id": delivery.id})
    audit(actor, "delivery.decision", delivery, request, decision=decision)
    return report


@transaction.atomic
def rider_start_return(delivery_id, user, request=None):
    """The rider may head back without a decision after a refusal, or once the review window passes."""
    delivery = _lock_own(delivery_id, user, DeliveryStatus.FAILED)
    report = _open_report(delivery)
    wait = timedelta(minutes=Restaurant.load().return_wait_minutes)
    if report.reason != FailureReason.CUSTOMER_REFUSED and timezone.now() < report.created_at + wait:
        raise Conflict("Wait for the manager's decision.", code="awaiting_decision")
    _start_return(delivery, report, user, "Started by rider")
    audit(user, "delivery.return_started", delivery, request)
    return delivery


@transaction.atomic
def rider_returned(delivery_id, user, request=None):
    delivery = _lock_own(delivery_id, user, DeliveryStatus.RETURNING)
    if not delivery.returned_to_base_at:
        delivery.returned_to_base_at = timezone.now()
        delivery.save(update_fields=["returned_to_base_at", "updated_at"])
        notify_staff("manage_orders", "Returned food arrived",
                     f"Confirm receipt of {delivery.order.order_number}.", NotificationType.DELIVERY_FAILED,
                     {"order_number": delivery.order.order_number})
    return delivery


@transaction.atomic
def confirm_return(delivery_id, actor, food_condition, disposition, resolution, request=None):
    delivery = _lock(delivery_id)
    if delivery.status != DeliveryStatus.RETURNING:
        raise Conflict("This delivery is not being returned.", code="invalid_state")
    if disposition == Disposition.RESTOCK and food_condition != FoodCondition.INTACT:
        raise DomainError("Only intact food can be restocked.")
    report = _open_report(delivery)
    now = timezone.now()
    report.return_confirmed_by, report.return_confirmed_at = actor, now
    report.food_condition, report.disposition, report.final_resolution = food_condition, disposition, resolution
    report.save()
    order = delivery.order
    transition(order, OrderStatus.RETURNED_TO_RESTAURANT, actor, notes=resolution)
    _set(delivery, DeliveryStatus.RETURNED, completed_at=now)
    if disposition == Disposition.RESTOCK:
        restore_order_stock(order, actor, StockTransactionType.RETURN_RESTORE, note="Returned intact")
    payment_services.mark_failed(order, actor, "Food returned")
    order_services.release_charges(order)
    restaurant = Restaurant.load()
    if (restaurant.charge_fee_on_customer_fault and report.reason in CUSTOMER_FAULT_REASONS
            and order.delivery_fee > 0):
        CustomerCharge.objects.create(customer=order.customer, source_order=order, amount=order.delivery_fee)
    _pay_rider(delivery)
    audit(actor, "delivery.return_confirmed", delivery, request, condition=food_condition, disposition=disposition)
    return report


# --- Rider <-> customer messages --------------------------------------------
@transaction.atomic
def send_message(delivery, sender, body):
    if delivery.status not in ACTIVE_STATUSES or delivery.status == DeliveryStatus.ASSIGNED:
        raise Conflict("Messaging is closed for this delivery.", code="invalid_state")
    message = DeliveryMessage.objects.create(delivery=delivery, sender=sender, body=body)
    other = delivery.order.customer if sender.role == Role.RIDER else delivery.rider.user
    notify(other, "New delivery message", body[:200], NotificationType.MESSAGE,
           {"order_number": delivery.order.order_number})
    return message
