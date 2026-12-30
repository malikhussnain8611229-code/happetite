"""Real parallel transactions against PostgreSQL."""
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

import pytest
from django.db import connection

from apps.orders.models import Order
from apps.orders.services import place_order
from apps.carts.services import set_item
from conftest import make_address


def run_together(calls):
    barrier = Barrier(len(calls))

    def wrapped(call):
        try:
            barrier.wait()
            return ("ok", call())
        except Exception as exc:  # noqa: BLE001
            return ("error", type(exc).__name__ + ": " + str(exc))
        finally:
            connection.close()

    with ThreadPoolExecutor(len(calls)) as pool:
        return list(pool.map(wrapped, calls))


@pytest.mark.django_db(transaction=True)
def test_last_item_cannot_be_sold_twice(make_user, make_product, restaurant):
    product = make_product(stock=1)
    buyers = [make_user() for _ in range(5)]
    addresses = [make_address(u) for u in buyers]
    for user in buyers:
        set_item(user, product.id, 1)
    results = run_together([
        lambda u=u, a=a: place_order(u, address_id=a.id, idempotency_key=f"key-{u.id}-abc")
        for u, a in zip(buyers, addresses)])
    assert sum(r[0] == "ok" for r in results) == 1, results
    assert Order.objects.count() == 1
    product.inventory.refresh_from_db()
    assert product.inventory.quantity == 0


@pytest.mark.django_db(transaction=True)
def test_parallel_double_submit_creates_one_order(make_user, make_product, restaurant):
    product = make_product(stock=10)
    user = make_user()
    address = make_address(user)
    set_item(user, product.id, 2)
    results = run_together([
        lambda: place_order(user, address_id=address.id, idempotency_key="double-click-1") for _ in range(4)])
    assert all(r[0] == "ok" for r in results), results
    assert sum(created for _, (_, created) in results) == 1 and Order.objects.count() == 1
    product.inventory.refresh_from_db()
    assert product.inventory.quantity == 8
