"""End-to-end through the ASGI stack: origin check, cookie auth, authorization and broadcast."""
import asyncio

import pytest
from channels.db import database_sync_to_async
from channels.testing import WebsocketCommunicator

from apps.notifications.services import notify
from config.asgi import application
from conftest import login_client, make_address

from .flows import on_the_way, place, rider_step

pytestmark = pytest.mark.django_db(transaction=True)
ORIGIN = b"http://localhost:3000"
FIX = {"type": "location", "latitude": 31.51, "longitude": 74.35, "accuracy": 5}


def socket(path, client=None, origin=ORIGIN):
    headers = [(b"origin", origin), (b"host", b"testserver")]
    if client:
        headers.append((b"cookie", f"happetite_session={client.cookies['happetite_session'].value}".encode()))
    return WebsocketCommunicator(application, path, headers)


@pytest.fixture
def world(make_user, make_manager, make_rider, make_product, restaurant):
    customer, stranger, manager, rider = make_user(), make_user(), make_manager(), make_rider()
    order = place(customer, make_address(customer), make_product())
    delivery = on_the_way(order, manager, rider)
    return {
        "order": order, "delivery": delivery, "rider": rider,
        "path": f"/ws/tracking/{order.order_number}/",
        "c": login_client(customer), "x": login_client(stranger), "m": login_client(manager),
        "r": login_client(rider), "customer": customer,
    }


async def refused(communicator, code):
    connected, close_code = await communicator.connect()
    assert not connected and close_code == code


async def opened(path, client):
    communicator = socket(path, client)
    connected, _ = await communicator.connect()
    assert connected
    return communicator


async def test_handshake_requires_cookie_origin_and_ownership(world):
    await refused(socket(world["path"]), 4401)
    await refused(socket(world["path"], world["x"]), 4403)
    await refused(socket(world["path"], world["c"], b"https://evil.example"), 4403)
    await refused(socket("/ws/tracking/HP-000000-NOPE/", world["c"]), 4403)
    await refused(socket("/ws/monitor/", world["c"]), 4403)
    await refused(socket("/ws/notifications/"), 4401)


async def test_live_location_reaches_customer_and_monitor_then_stops(world):
    customer = await opened(world["path"], world["c"])
    rider = await opened(world["path"], world["r"])
    monitor = await opened("/ws/monitor/", world["m"])
    assert (await customer.receive_json_from())["type"] == "snapshot"
    assert (await rider.receive_json_from())["role"] == "rider"

    await customer.send_json_to(FIX)  # customers may not publish positions
    assert (await customer.receive_json_from())["code"] == "not_allowed"

    await rider.send_json_to(FIX)
    assert (await rider.receive_json_from()) == {"type": "ack", "stored": True}
    for listener in (customer, monitor):
        message = await listener.receive_json_from(timeout=3)
        assert message["type"] == "location" and message["data"]["latitude"] == 31.51

    await rider.send_json_to({**FIX, "latitude": 500})
    assert (await rider.receive_json_from())["type"] == "error"

    await database_sync_to_async(rider_step)(
        world["rider"], world["delivery"], "complete", {"code": world["order"].delivery_code})
    assert (await customer.receive_json_from(timeout=3))["type"] == "tracking_ended"
    assert (await customer.receive_output(timeout=3))["type"] == "websocket.close"
    await monitor.disconnect()
    await rider.disconnect()


async def test_logout_revokes_an_open_socket(world):
    customer = await opened(world["path"], world["c"])
    await customer.receive_json_from()
    rider = await opened(world["path"], world["r"])
    await rider.receive_json_from()
    await database_sync_to_async(world["c"].post)("/api/v1/auth/logout/")
    await rider.send_json_to(FIX)
    assert (await customer.receive_output(timeout=3)) == {"type": "websocket.close", "code": 4403}
    await rider.disconnect()


async def test_notifications_are_pushed_to_their_owner_only(world):
    mine = await opened("/ws/notifications/", world["c"])
    other = await opened("/ws/notifications/", world["x"])
    await database_sync_to_async(notify)(world["customer"], "Hi", "There", "ANNOUNCEMENT")
    message = await mine.receive_json_from(timeout=3)
    assert message["data"]["title"] == "Hi"
    assert await other.receive_nothing(timeout=0.3)
    await asyncio.gather(mine.disconnect(), other.disconnect())
