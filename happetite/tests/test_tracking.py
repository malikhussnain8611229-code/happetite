from datetime import timedelta

import pytest
import requests
from django.utils import timezone

from apps.deliveries import routing
from apps.deliveries.models import RiderLocation

from .flows import assign, data, error, kitchen, on_the_way, place, rider_step

pytestmark = pytest.mark.django_db
FIX = {"latitude": 31.51, "longitude": 74.35, "accuracy": 8}


@pytest.fixture(autouse=True)
def _restaurant(restaurant):
    return restaurant


@pytest.fixture
def order(customer, address, product):
    return place(customer, address, product)


def send(client_for, rider, delivery, **extra):
    return client_for(rider).post(f"/api/v1/rider/deliveries/{delivery.id}/location/", {**FIX, **extra})


def track(client_for, user, order):
    return client_for(user).get(f"/api/v1/orders/{order.order_number}/tracking/")


def test_location_visibility_follows_delivery_state(order, customer, make_user, manager, make_manager, rider,
                                                    client_for):
    kitchen(order, manager)
    delivery = assign(order, manager, rider)
    error(send(client_for, rider, delivery), 400, "tracking_not_allowed")  # not yet accepted
    rider_step(rider, delivery, "accept")
    data(send(client_for, rider, delivery))
    assert data(track(client_for, customer, order))["location"] is None  # customer waits for pickup
    assert data(track(client_for, manager, order))["location"]
    rider_step(rider, delivery, "pick-up")
    body = data(track(client_for, customer, order))
    assert body["location"]["latitude"] == 31.51 and not body["location"]["is_stale"] and body["eta_seconds"] is None
    error(track(client_for, make_user(), order), 404)
    error(track(client_for, make_manager(["manage_products"]), order), 403)
    error(track(client_for, rider, order), 403)
    live = data(client_for(manager).get("/api/v1/staff/deliveries/active/"))
    assert live[0]["location"]["delivery_id"] == delivery.id
    rider_step(rider, delivery, "start")
    rider_step(rider, delivery, "complete", {"code": order.delivery_code})
    assert data(track(client_for, customer, order))["location"] is None
    error(send(client_for, rider, delivery), 400, "tracking_not_allowed")


@pytest.mark.parametrize("extra", [{"latitude": 99}, {"accuracy": -1}, {"longitude": "east"}])
def test_location_validation(order, manager, rider, client_for, extra):
    delivery = on_the_way(order, manager, rider)
    error(send(client_for, rider, delivery, **extra), 400)


def test_stale_out_of_order_throttle_and_history_limit(order, manager, rider, client_for, settings):
    delivery = on_the_way(order, manager, rider)
    old = (timezone.now() - timedelta(minutes=10)).isoformat()
    error(send(client_for, rider, delivery, recorded_at=old), 400, "stale_location")
    now = timezone.now()
    data(send(client_for, rider, delivery, recorded_at=now.isoformat()))
    error(send(client_for, rider, delivery, recorded_at=(now - timedelta(seconds=5)).isoformat()), 409,
          "out_of_order")
    settings.LOCATION_HISTORY_LIMIT = 3
    for _ in range(5):
        data(send(client_for, rider, delivery))
    assert RiderLocation.objects.count() == 3
    settings.LOCATION_MIN_INTERVAL_SECONDS = 30
    assert data(send(client_for, rider, delivery))["stored"]
    assert not data(send(client_for, rider, delivery))["stored"]


def test_other_rider_cannot_send_for_this_delivery(order, manager, rider, make_rider, client_for):
    delivery = on_the_way(order, manager, rider)
    error(send(client_for, make_rider(), delivery), 404)


def test_eta_is_optional(settings, monkeypatch):
    assert routing.estimate_seconds(1, 2, 3, 4) is None
    settings.ROUTING_SERVICE_URL = "https://routing.invalid"

    def down(*args, **kwargs):
        raise requests.ConnectionError

    monkeypatch.setattr(routing.requests, "get", down)
    assert routing.estimate_seconds(1, 2, 3, 4) is None

    class Ok:
        def raise_for_status(self):
            pass

        def json(self):
            return {"routes": [{"duration": 420.4}]}

    monkeypatch.setattr(routing.requests, "get", lambda *a, **k: Ok())
    assert routing.estimate_seconds(1, 2, 3, 4) == 420


def test_chat_only_between_participants_while_active(order, customer, manager, rider, make_user, client_for):
    url = f"/api/v1/orders/{order.order_number}/messages/"
    on_the_way(order, manager, rider)
    data(client_for(rider).post(url, {"body": "Outside the gate"}), 201)
    data(client_for(customer).post(url, {"body": "Coming"}), 201)
    assert len(data(client_for(customer).get(url))) == 2
    error(client_for(make_user()).get(url), 404)
