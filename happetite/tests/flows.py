"""Drive the real API, so tests exercise permissions and serializers too."""
import uuid

from apps.orders.models import Order
from conftest import login_client


def data(response, status=200):
    assert response.status_code == status, f"{response.status_code}: {getattr(response, 'data', response.content)}"
    return response.json()["data"]


def error(response, status, code=None):
    assert response.status_code == status, f"{response.status_code}: {getattr(response, 'data', response.content)}"
    body = response.json()
    assert body["success"] is False
    if code:
        assert body["error"]["code"] == code, body
    return body["error"]


def place(customer, address, product, quantity=1, key=None, **payload):
    client = login_client(customer)
    data(client.post("/api/v1/customer/cart/items/", {"product": product.id, "quantity": quantity}), 201)
    response = client.post("/api/v1/orders/", {"address_id": address.id, **payload},
                           HTTP_IDEMPOTENCY_KEY=key or uuid.uuid4().hex)
    number = data(response, 201)["order_number"]
    return Order.objects.get(order_number=number)


def kitchen(order, staff, until="ready"):
    client = login_client(staff)
    for step in ("confirm", "prepare", "ready"):
        data(client.post(f"/api/v1/staff/orders/{order.order_number}/{step}/"))
        if step == until:
            break
    order.refresh_from_db()


def assign(order, staff, rider):
    data(login_client(staff).post(f"/api/v1/staff/orders/{order.order_number}/assign/", {"rider_id": rider.id}))
    order.refresh_from_db()
    return order.delivery


def rider_step(rider, delivery, step, payload=None, status=200):
    response = login_client(rider).post(f"/api/v1/rider/deliveries/{delivery.id}/{step}/", payload or {})
    assert response.status_code == status, f"{step}: {response.status_code} {response.data}"
    delivery.refresh_from_db()
    return response


def staff_step(staff, delivery, step, payload, status=200):
    response = login_client(staff).post(f"/api/v1/staff/deliveries/{delivery.id}/{step}/", payload)
    assert response.status_code == status, f"{step}: {response.status_code} {response.data}"
    delivery.refresh_from_db()
    return response


def on_the_way(order, staff, rider):
    kitchen(order, staff)
    delivery = assign(order, staff, rider)
    for step in ("accept", "pick-up", "start"):
        rider_step(rider, delivery, step)
    order.refresh_from_db()
    return delivery


def fail_unavailable(rider, delivery):
    rider_step(rider, delivery, "arrive")
    for _ in range(2):
        rider_step(rider, delivery, "contact-attempts", {"method": "CALL", "outcome": "NO_ANSWER"}, 201)
    rider_step(rider, delivery, "fail", {"reason": "CUSTOMER_UNAVAILABLE"}, 201)
