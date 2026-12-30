from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone

from apps.deliveries.models import FailedDeliveryReport
from apps.orders.models import CustomerCharge

from .flows import (assign, data, error, fail_unavailable, kitchen, on_the_way, place, rider_step, staff_step)

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def _restaurant(restaurant):
    return restaurant


@pytest.fixture
def order(customer, address, product):
    return place(customer, address, product, 2)


def stock(product):
    product.inventory.refresh_from_db()
    return product.inventory.quantity


def test_complete_delivery_then_cash_reconciliation(order, manager, admin, rider, make_manager, customer, client_for):
    delivery = on_the_way(order, manager, rider)
    wrong = "000000" if order.delivery_code != "000000" else "111111"
    rider_step(rider, delivery, "complete", {"code": wrong}, 400)
    rider_step(rider, delivery, "complete", {"code": order.delivery_code})
    order.refresh_from_db()
    assert order.status == "DELIVERED" and order.payment.status == "PENDING"  # delivered is not paid
    assert rider.rider_profile.earnings.get().amount == Decimal("100")
    pay = f"/api/v1/payments/{order.payment.id}"
    error(client_for(rider).post(f"{pay}/collect/", {"amount": "10"}), 400)
    assert data(client_for(rider).post(f"{pay}/collect/", {"amount": "1150.00"}))["status"] == "COLLECTED"
    error(client_for(rider).post(f"{pay}/collect/", {"amount": "1150.00"}), 409)
    error(client_for(rider).post(f"{pay}/verify/", {"amount_received": "1150"}), 403)
    error(client_for(manager).post(f"{pay}/verify/", {"amount_received": "1150"}), 403)  # no manage_payments
    cashier = make_manager(["manage_payments"])
    body = data(client_for(cashier).post(f"{pay}/verify/", {"amount_received": "1150.00"}))
    assert body["status"] == "VERIFIED"
    assert [h["new_status"] for h in body["history"]] == ["PENDING", "COLLECTED", "VERIFIED"]
    error(client_for(cashier).post(f"{pay}/refund/", {"amount": "5000", "reason": "x"}), 400)
    assert data(client_for(cashier).post(f"{pay}/refund/", {"amount": "100", "reason": "cold"}))["status"] \
        == "REFUNDED"
    assert data(client_for(customer).get(f"{pay}/"))["amount_refunded"] == "100.00"


def test_cash_shortfall_is_recorded_as_adjustment(order, manager, admin, rider, client_for):
    delivery = on_the_way(order, manager, rider)
    rider_step(rider, delivery, "complete", {"code": order.delivery_code})
    pay = f"/api/v1/payments/{order.payment.id}"
    data(client_for(rider).post(f"{pay}/collect/", {"amount": "1100", "note": "no change"}))
    error(client_for(admin).post(f"{pay}/verify/", {"amount_received": "1100"}), 400)
    body = data(client_for(admin).post(f"{pay}/verify/", {"amount_received": "1100", "note": "short"}))
    assert body["status"] == "ADJUSTED" and body["adjustments"][0]["amount"] == "-50.00"


def test_payments_are_private(order, make_user, make_rider, client_for):
    pay = f"/api/v1/payments/{order.payment.id}/"
    error(client_for(make_user()).get(pay), 404)
    error(client_for(make_rider()).get(pay), 404)


def test_code_locks_after_five_guesses_and_staff_can_override(order, manager, rider):
    delivery = on_the_way(order, manager, rider)
    wrong = "000000" if order.delivery_code != "000000" else "111111"
    for _ in range(5):
        rider_step(rider, delivery, "complete", {"code": wrong}, 400)
    rider_step(rider, delivery, "complete", {"code": order.delivery_code}, 409)
    staff_step(manager, delivery, "override-complete", {"reason": "Verified by phone"})
    assert delivery.status == "DELIVERED"


def test_assignment_rules_and_reassignment(order, manager, rider, make_rider, client_for, customer, address,
                                           product):
    error(client_for(manager).post(f"/api/v1/staff/orders/{order.order_number}/assign/", {"rider_id": rider.id}),
          409, "invalid_state")
    kitchen(order, manager)
    delivery = assign(order, manager, rider)
    second = place(customer, address, product)
    kitchen(second, manager)
    error(client_for(manager).post(f"/api/v1/staff/orders/{second.order_number}/assign/", {"rider_id": rider.id}),
          409, "rider_busy")
    other = make_rider()
    assign(order, manager, other)
    delivery.refresh_from_db()
    assert delivery.rider.user == other
    error(client_for(rider).post(f"/api/v1/rider/deliveries/{delivery.id}/accept/"), 404)
    assert list(delivery.assignments.values_list("status", flat=True).order_by("id")) == ["REPLACED", "PENDING"]


def test_rider_can_reject_before_accepting_only(order, manager, rider):
    kitchen(order, manager)
    delivery = assign(order, manager, rider)
    rider_step(rider, delivery, "reject", {"reason": "flat tyre"})
    order.refresh_from_db()
    assert order.status == "READY_FOR_PICKUP" and delivery.rider is None
    delivery = assign(order, manager, rider)
    rider_step(rider, delivery, "accept")
    rider_step(rider, delivery, "reject", {"reason": "no"}, 409)


def test_rider_cannot_skip_steps(order, manager, rider):
    kitchen(order, manager)
    delivery = assign(order, manager, rider)
    for step, payload in (("pick-up", None), ("start", None), ("complete", {"code": order.delivery_code})):
        rider_step(rider, delivery, step, payload, 409)


def test_failure_needs_evidence(order, manager, rider):
    delivery = on_the_way(order, manager, rider)
    fail = {"reason": "NO_ANSWER"}
    rider_step(rider, delivery, "fail", fail, 400)
    rider_step(rider, delivery, "arrive")
    rider_step(rider, delivery, "contact-attempts", {"method": "CALL", "outcome": "NO_ANSWER"}, 201)
    rider_step(rider, delivery, "fail", fail, 400)
    rider_step(rider, delivery, "fail", {"reason": "OTHER"}, 400)
    rider_step(rider, delivery, "fail", {"reason": "RESTAURANT_ABORTED"}, 400)
    rider_step(rider, delivery, "contact-attempts", {"method": "SMS", "outcome": "NO_ANSWER"}, 201)
    rider_step(rider, delivery, "fail", fail, 201)
    order.refresh_from_db()
    assert order.status == "CUSTOMER_UNAVAILABLE"
    assert manager.notifications.filter(notification_type="DELIVERY_FAILED").exists()


@pytest.mark.parametrize("condition,disposition,expected", [("INTACT", "RESTOCK", 10), ("SPOILED", "DISCARD", 8)])
def test_full_return_workflow(order, product, manager, rider, condition, disposition, expected):
    delivery = on_the_way(order, manager, rider)
    fail_unavailable(rider, delivery)
    rider_step(rider, delivery, "start-return", status=409)  # must wait for the manager
    staff_step(manager, delivery, "decide", {"decision": "RETURN", "notes": "bring it back"})
    order.refresh_from_db()
    assert order.status == "RETURNING_TO_RESTAURANT" and stock(product) == 8
    rider_step(rider, delivery, "returned")
    staff_step(manager, delivery, "confirm-return",
               {"food_condition": condition, "disposition": disposition, "resolution": "closed"})
    order.refresh_from_db()
    report = FailedDeliveryReport.objects.get()
    assert order.status == "RETURNED_TO_RESTAURANT" and order.payment.status == "FAILED"
    assert (report.food_condition, report.disposition) == (condition, disposition)
    assert report.return_confirmed_by == manager and report.decided_by == manager
    assert stock(product) == expected and delivery.returned_to_base_at
    assert list(order.history.values_list("new_status", flat=True))[-3:] == [
        "CUSTOMER_UNAVAILABLE", "RETURNING_TO_RESTAURANT", "RETURNED_TO_RESTAURANT"]


def test_damaged_food_cannot_be_restocked(order, manager, rider):
    delivery = on_the_way(order, manager, rider)
    rider_step(rider, delivery, "arrive")
    rider_step(rider, delivery, "fail", {"reason": "CUSTOMER_REFUSED"}, 201)
    rider_step(rider, delivery, "start-return")  # refusals need not wait
    staff_step(manager, delivery, "confirm-return",
               {"food_condition": "DAMAGED", "disposition": "RESTOCK", "resolution": "x"}, 400)


def test_rider_may_return_after_review_window(order, manager, rider):
    delivery = on_the_way(order, manager, rider)
    fail_unavailable(rider, delivery)
    FailedDeliveryReport.objects.update(created_at=timezone.now() - timedelta(minutes=11))
    rider_step(rider, delivery, "start-return")


def test_manager_can_retry_and_abort(order, manager, rider):
    delivery = on_the_way(order, manager, rider)
    fail_unavailable(rider, delivery)
    staff_step(manager, delivery, "decide", {"decision": "RETRY"})
    order.refresh_from_db()
    assert order.status == "ON_THE_WAY" and delivery.arrived_at is None
    staff_step(manager, delivery, "abort", {"notes": "Accident on route"})
    order.refresh_from_db()
    assert order.status == "RETURNING_TO_RESTAURANT"


def test_cannot_cancel_once_picked_up(order, manager, rider, client_for, admin):
    on_the_way(order, manager, rider)
    for user in (manager, admin):
        error(client_for(user).post(f"/api/v1/staff/orders/{order.order_number}/cancel/", {"reason": "x"}), 409)


def test_customer_fault_fee_carries_to_next_order(order, restaurant, manager, rider, customer, address, product):
    restaurant.charge_fee_on_customer_fault = True
    restaurant.save()
    delivery = on_the_way(order, manager, rider)
    fail_unavailable(rider, delivery)
    staff_step(manager, delivery, "decide", {"decision": "RETURN"})
    staff_step(manager, delivery, "confirm-return",
               {"food_condition": "INTACT", "disposition": "DISCARD", "resolution": "done"})
    assert CustomerCharge.objects.get().status == "OUTSTANDING"
    following = place(customer, address, product)
    assert following.previous_dues == Decimal("150") and following.total == Decimal("800")
    assert CustomerCharge.objects.get().status == "APPLIED"
