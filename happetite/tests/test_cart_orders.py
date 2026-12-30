from decimal import Decimal

import pytest

from apps.inventory.models import StockTransaction
from apps.orders.models import Order, OrderStatusHistory
from apps.payments import services as payment_services
from conftest import make_address

from .flows import data, error, kitchen, place

pytestmark = pytest.mark.django_db
CART, ITEMS, ORDERS = "/api/v1/customer/cart/", "/api/v1/customer/cart/items/", "/api/v1/orders/"


@pytest.fixture(autouse=True)
def _restaurant(restaurant):
    return restaurant


def stock(product):
    product.inventory.refresh_from_db()
    return product.inventory.quantity


def test_cart_accumulates_and_prices_on_server(customer, product, client_for):
    client = client_for(customer)
    data(client.post(ITEMS, {"product": product.id, "quantity": 1, "unit_price": "1"}), 201)
    body = data(client.post(ITEMS, {"product": product.id, "quantity": 2}), 201)
    assert len(body["items"]) == 1 and body["items"][0]["quantity"] == 3
    assert (body["subtotal"], body["delivery_fee"], body["total"]) == ("1500.00", "150.00", "1650.00")
    line = body["items"][0]["id"]
    assert data(client.patch(f"{ITEMS}{line}/", {"quantity": 1}))["subtotal"] == "500.00"
    assert data(client.delete(f"{ITEMS}{line}/"))["items"] == []


@pytest.mark.parametrize("quantity", [0, -1, 51, "abc"])
def test_cart_rejects_invalid_quantities(customer, product, client_for, quantity):
    error(client_for(customer).post(ITEMS, {"product": product.id, "quantity": quantity}), 400)


def test_cart_flags_price_and_availability_changes(customer, product, client_for, address):
    client = client_for(customer)
    error(client.post(ITEMS, {"product": product.id, "quantity": 11}), 409, "insufficient_stock")
    data(client.post(ITEMS, {"product": product.id}), 201)
    product.price = Decimal("600.00")
    product.save()
    line = data(client.get(CART))["items"][0]
    assert line["price_changed"] and line["unit_price"] == "600.00"
    error(client.post(ORDERS, {"address_id": address.id, "expected_total": "650.00"},
                      HTTP_IDEMPOTENCY_KEY="k" * 10), 409, "total_changed")
    product.is_available = False
    product.save()
    body = data(client.get(CART))
    assert body["items"][0]["problem"] == "temporarily_unavailable" and not body["can_checkout"]
    error(client.post(ORDERS, {"address_id": address.id}, HTTP_IDEMPOTENCY_KEY="k" * 10),
          409, "temporarily_unavailable")


def test_customers_cannot_touch_each_others_cart_or_addresses(customer, make_user, product, address, client_for):
    line = data(client_for(customer).post(ITEMS, {"product": product.id}), 201)["items"][0]["id"]
    other = client_for(make_user())
    error(other.delete(f"{ITEMS}{line}/"), 404)
    error(other.get(f"/api/v1/customer/addresses/{address.id}/"), 404)
    other.post(ITEMS, {"product": product.id})
    error(other.post(ORDERS, {"address_id": address.id}, HTTP_IDEMPOTENCY_KEY="z" * 10), 400, "invalid_address")


def test_address_lifecycle_keeps_one_default(customer, client_for):
    client = client_for(customer)
    payload = {"recipient_name": "A", "phone": "+923001112223", "line1": "1", "city": "Lahore",
               "latitude": "31.5", "longitude": "74.3"}
    first = data(client.post("/api/v1/customer/addresses/", payload), 201)
    second = data(client.post("/api/v1/customer/addresses/", {**payload, "is_default": True}), 201)
    assert first["is_default"] and second["is_default"]
    assert not data(client.get(f"/api/v1/customer/addresses/{first['id']}/"))["is_default"]
    assert client.delete(f"/api/v1/customer/addresses/{second['id']}/").status_code == 204
    rows = data(client.get("/api/v1/customer/addresses/"))["results"]
    assert len(rows) == 1 and rows[0]["is_default"]
    error(client.post("/api/v1/customer/addresses/", {**payload, "latitude": "95"}), 400)


def test_order_creation_snapshots_and_deducts(customer, address, product, manager):
    order = place(customer, address, product, 2)
    assert (order.subtotal, order.delivery_fee, order.total) == (Decimal("1000"), Decimal("150"), Decimal("1150"))
    assert order.order_number.startswith("HP-") and order.payment.amount_due == order.total
    assert stock(product) == 8 and StockTransaction.objects.get().order == order
    assert OrderStatusHistory.objects.get().new_status == "PENDING"
    assert manager.notifications.filter(notification_type="ORDER_PLACED").exists()
    product.price, product.name = Decimal("999"), "Renamed"
    product.save()
    address.line1 = "Moved"
    address.save()
    item = order.items.get()
    order.refresh_from_db()
    assert item.unit_price == Decimal("500") and item.product_name != "Renamed" and "Canal" in order.address_text


def test_duplicate_submission_returns_the_same_order(customer, address, product, client_for):
    order = place(customer, address, product, key="same-key-123")
    again = client_for(customer).post(ORDERS, {"address_id": address.id}, HTTP_IDEMPOTENCY_KEY="same-key-123")
    assert data(again)["order_number"] == order.order_number and Order.objects.count() == 1 and stock(product) == 9


def test_order_preconditions(make_user, product, client_for, restaurant):
    user = make_user(verified=False)
    address = make_address(user)
    client = client_for(user)
    client.post(ITEMS, {"product": product.id})
    error(client.post(ORDERS, {"address_id": address.id}, HTTP_IDEMPOTENCY_KEY="a" * 10), 403)
    user.is_email_verified = user.is_phone_verified = True
    user.save()
    error(client.post(ORDERS, {"address_id": address.id}), 400, "idempotency_key_required")
    restaurant.is_accepting_orders = False
    restaurant.save()
    error(client.post(ORDERS, {"address_id": address.id}, HTTP_IDEMPOTENCY_KEY="a" * 10), 409, "closed")
    restaurant.is_accepting_orders = True
    restaurant.save()
    client.delete(CART)
    error(client.post(ORDERS, {"address_id": address.id}, HTTP_IDEMPOTENCY_KEY="a" * 10), 400, "empty_cart")


def test_failed_checkout_rolls_everything_back(customer, address, product, client_for, monkeypatch):
    def boom(*args, **kwargs):
        raise RuntimeError("database hiccup")

    monkeypatch.setattr(payment_services, "create_payment", boom)
    client = client_for(customer)
    client.post(ITEMS, {"product": product.id, "quantity": 3})
    response = client.post(ORDERS, {"address_id": address.id}, HTTP_IDEMPOTENCY_KEY="r" * 10)
    error(response, 500, "server_error")
    assert not Order.objects.exists() and stock(product) == 10
    assert data(client.get(CART))["items"]


@pytest.mark.parametrize("step,restocked", [(None, True), ("confirm", True), ("prepare", False)])
def test_cancellation_and_stock_restoration(customer, address, product, manager, client_for, step, restocked):
    order = place(customer, address, product, 2)
    if step:
        kitchen(order, manager, step)
    body = data(client_for(manager).post(f"/api/v1/staff/orders/{order.order_number}/cancel/",
                                         {"reason": "out of ingredients"}))
    assert body["status"] == "CANCELLED_BY_RESTAURANT" and body["payment_status"] == "FAILED"
    assert stock(product) == (10 if restocked else 8)


def test_customer_cancellation_rules(customer, address, product, manager, client_for):
    order = place(customer, address, product)
    kitchen(order, manager, "prepare")
    url = f"{ORDERS}{order.order_number}/cancel/"
    error(client_for(customer).post(url, {"reason": "late"}), 409, "invalid_transition")
    order2 = place(customer, address, product)
    body = data(client_for(customer).post(f"{ORDERS}{order2.order_number}/cancel/", {"reason": "changed mind"}))
    assert body["status"] == "CANCELLED_BY_CUSTOMER"
    error(client_for(customer).post(f"{ORDERS}{order2.order_number}/cancel/", {"reason": "again"}), 409)


def test_rejection_and_admin_cancellation(customer, address, product, manager, admin, client_for):
    first = place(customer, address, product)
    url = f"/api/v1/staff/orders/{first.order_number}"
    error(client_for(manager).post(f"{url}/reject/"), 400)
    assert data(client_for(manager).post(f"{url}/reject/", {"reason": "closed"}))["status"] == "REJECTED"
    second = place(customer, address, product)
    body = data(client_for(admin).post(f"/api/v1/staff/orders/{second.order_number}/cancel/", {"reason": "fraud"}))
    assert body["status"] == "CANCELLED_BY_ADMIN"


@pytest.mark.parametrize("action", ["prepare", "ready"])
def test_invalid_transitions_are_refused(customer, address, product, manager, client_for, action):
    order = place(customer, address, product)
    error(client_for(manager).post(f"/api/v1/staff/orders/{order.order_number}/{action}/"), 409,
          "invalid_transition")


def test_order_privacy_and_delivery_code_visibility(customer, address, product, make_user, manager, client_for):
    order = place(customer, address, product)
    url = f"{ORDERS}{order.order_number}/"
    assert data(client_for(customer).get(url))["delivery_code"] == order.delivery_code
    other = client_for(make_user())
    error(other.get(url), 404)
    error(other.post(url + "cancel/", {"reason": "x"}), 404)
    assert data(other.get(ORDERS))["count"] == 0
    assert "delivery_code" not in data(client_for(manager).get(f"/api/v1/staff/orders/{order.order_number}/"))


def test_checkout_can_skip_email_verification_when_configured(
    settings, customer, address, product, client_for
):
    customer.is_email_verified = False
    customer.save(update_fields=["is_email_verified"])
    client = client_for(customer)
    data(client.post(ITEMS, {"product": product.id, "quantity": 1}), 201)
    payload = {"address_id": address.id}
    headers = {"HTTP_IDEMPOTENCY_KEY": "checkout-email-config-test"}

    settings.REQUIRE_VERIFIED_EMAIL_TO_ORDER = True
    error(client.post(ORDERS, payload, **headers), 403)
    assert Order.objects.count() == 0

    settings.REQUIRE_VERIFIED_EMAIL_TO_ORDER = False
    data(client.post(ORDERS, payload, **headers), 201)
    customer.refresh_from_db()
    assert not customer.is_email_verified


def test_checkout_validates_radius_and_cart_snapshot(customer, product, address, restaurant, client_for):
    client = client_for(customer)
    data(client.post(ITEMS, {"product": product.id, "quantity": 2}), 201)
    restaurant.latitude, restaurant.longitude = Decimal("0"), Decimal("0")
    restaurant.delivery_radius_km = Decimal("3")
    restaurant.save()
    payload = {"address_id": address.id, "expected_items": {str(product.id): 1}}
    header = {"HTTP_IDEMPOTENCY_KEY": "cart-and-radius"}
    error(client.post(ORDERS, payload, **header), 400, "outside_delivery_area")
    assert not Order.objects.exists() and stock(product) == 10

    restaurant.latitude, restaurant.longitude = address.latitude, address.longitude
    restaurant.save()
    error(client.post(ORDERS, payload, **header), 409, "cart_changed")
    assert stock(product) == 10
    payload["expected_items"][str(product.id)] = 2
    placed = data(client.post(ORDERS, payload, **header), 201)
    assert data(client.post(ORDERS, payload, **header))["order_number"] == placed["order_number"]
    assert Order.objects.count() == 1 and stock(product) == 8


def test_reorder_reprices_limits_and_keeps_the_existing_cart(customer, address, product, client_for, make_user):
    order = place(customer, address, product, 3)
    client = client_for(customer)
    url = f"{ORDERS}{order.order_number}/reorder/"
    error(client_for(make_user()).get(url), 404)
    product.price = Decimal("810.00")
    product.save()
    data(client.post(ITEMS, {"product": product.id, "quantity": 6}), 201)
    quote = data(client.get(url))
    row, = quote["items"]
    assert (row["old_price"], row["current_price"], row["add_quantity"], row["problem"]) == (
        "500.00", "810.00", 1, "quantity_limited",
    )
    assert data(client.get(CART))["items"][0]["quantity"] == 6
    assert data(client.post(url, {"quote": quote["quote"]})) == quote
    error(client.post(url, {"quote": quote["quote"]}), 409, "reorder_changed")
    assert data(client.get(CART))["items"][0]["quantity"] == 7
    assert Order.objects.count() == 1


def test_reorder_skips_dishes_that_were_removed(customer, address, product, client_for):
    order = place(customer, address, product)
    product.is_available = False
    product.save()
    client = client_for(customer)
    url = f"{ORDERS}{order.order_number}/reorder/"
    quote = data(client.get(url))
    assert quote["items"][0]["add_quantity"] == 0
    assert quote["items"][0]["problem"] == "temporarily_unavailable"
    data(client.post(url, {"quote": quote["quote"]}))
    assert data(client.get(CART))["items"] == []


def test_public_coverage_check_uses_configured_radius(anon, restaurant):
    url = "/api/v1/restaurant/delivery-area/"
    assert data(anon.post(url, {"latitude": "31.52", "longitude": "74.35"})) == {
        "in_area": True, "radius_configured": False, "accepting_orders": True,
    }
    restaurant.latitude, restaurant.longitude = Decimal("31.52"), Decimal("74.35")
    restaurant.delivery_radius_km = Decimal("3")
    restaurant.save()
    assert data(anon.post(url, {"latitude": "31.53", "longitude": "74.35"}))["in_area"]
    assert not data(anon.post(url, {"latitude": "33.72", "longitude": "73.06"}))["in_area"]
    error(anon.post(url, {"latitude": "95", "longitude": "74"}), 400)
