"""Shared fixtures. Tests run against real PostgreSQL so locks and constraints are exercised."""
import io
import itertools
import time
from decimal import Decimal

import pytest
from django.core.cache import cache
from PIL import Image
from rest_framework.test import APIClient

from apps.accounts.models import Role
from apps.accounts.services import create_user_with_profile
from apps.accounts.sms import outbox
from apps.customers.models import Address
from apps.inventory.models import Inventory
from apps.managers.services import set_permissions
from apps.managers.models import DEFAULT_MANAGER_PERMISSIONS
from apps.products.models import Category, Product
from apps.restaurant.models import Restaurant

PASSWORD = "Str0ng!Passw0rd-x"
_counter = itertools.count(1)


@pytest.fixture(autouse=True)
def _clean():
    cache.clear()
    outbox.clear()


def login_client(user, **kwargs):
    client = APIClient(**kwargs)
    client.force_login(user)
    session = client.session
    session["login_at"] = time.time()
    session.save()
    client.cookies["happetite_session"] = session.session_key
    return client


@pytest.fixture
def client_for():
    return login_client


@pytest.fixture
def anon():
    return APIClient()


@pytest.fixture
def make_user(db):
    def make(role=Role.CUSTOMER, verified=True, **extra):
        n = next(_counter)
        user = create_user_with_profile(
            email=extra.pop("email", f"user{n}@example.com"), password=PASSWORD,
            full_name=extra.pop("full_name", f"User {n}"), role=role, phone=f"+92300{n:07d}", **extra)
        if verified:
            user.is_email_verified = user.is_phone_verified = True
            user.save()
        return user
    return make


@pytest.fixture
def admin(make_user):
    return make_user(Role.ADMIN)


@pytest.fixture
def owner(make_user):
    user = make_user(Role.ADMIN)
    user.is_superuser = True
    user.save()
    return user


@pytest.fixture
def make_manager(make_user, admin):
    def make(permissions=DEFAULT_MANAGER_PERMISSIONS):
        user = make_user(Role.MANAGER)
        set_permissions(user, permissions, admin)
        return user
    return make


@pytest.fixture
def manager(make_manager):
    return make_manager()


@pytest.fixture
def customer(make_user):
    return make_user()


@pytest.fixture
def make_rider(make_user):
    def make(approved=True, online=True):
        user = make_user(Role.RIDER)
        profile = user.rider_profile
        profile.is_approved, profile.is_online = approved, online
        profile.save()
        return user
    return make


@pytest.fixture
def rider(make_rider):
    return make_rider()


@pytest.fixture
def restaurant(db):
    obj = Restaurant.load()
    obj.delivery_fee = Decimal("150.00")
    obj.return_wait_minutes = 10
    obj.save()
    return obj


@pytest.fixture
def category(db):
    return Category.objects.create(name="Burgers")


@pytest.fixture
def make_product(category):
    def make(price="500.00", stock=10, **extra):
        n = next(_counter)
        product = Product.objects.create(category=extra.pop("category", category), name=extra.pop("name", f"Item {n}"),
                                         price=Decimal(price), **extra)
        Inventory.objects.create(product=product, quantity=stock, low_stock_threshold=2)
        return product
    return make


@pytest.fixture
def product(make_product):
    return make_product()


def make_address(user):
    return Address.objects.create(customer=user, recipient_name=user.full_name, phone=user.phone,
                                  line1="12 Canal Road", city="Lahore", latitude=Decimal("31.520400"),
                                  longitude=Decimal("74.358700"), is_default=True)


@pytest.fixture
def address(customer):
    return make_address(customer)


@pytest.fixture
def image_file():
    def make(fmt="PNG", name="photo.png"):
        buffer = io.BytesIO()
        Image.new("RGB", (40, 40), "red").save(buffer, fmt)
        buffer.seek(0)
        buffer.name = name
        return buffer
    return make
