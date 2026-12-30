import pytest

from apps.accounts.models import User
from apps.audit.models import AuditLog

from .flows import data, error

pytestmark = pytest.mark.django_db

ADMIN_ONLY = ["/api/v1/admin/customers/", "/api/v1/admin/managers/", "/api/v1/admin/rider-applications/",
              "/api/v1/restaurant/settings/", "/api/v1/audit-logs/", "/api/v1/reports/summary/"]
STAFF = ["/api/v1/staff/orders/", "/api/v1/inventory/items/", "/api/v1/staff/deliveries/",
         "/api/v1/staff/failed-deliveries/", "/api/v1/staff/riders/available/"]


@pytest.mark.parametrize("url", ADMIN_ONLY + STAFF)
def test_customers_riders_and_anonymous_are_locked_out(url, customer, rider, anon, client_for):
    error(anon.get(url), 401)
    error(client_for(customer).get(url), 403)
    error(client_for(rider).get(url), 403)


@pytest.mark.parametrize("url", ADMIN_ONLY)
def test_managers_never_reach_admin_areas(url, manager, admin, client_for):
    error(client_for(manager).get(url), 403)
    assert client_for(admin).get(url).status_code == 200


def test_anonymous_writes_get_401(anon):
    error(anon.post("/api/v1/orders/", {}), 401)
    error(anon.post("/api/v1/catalog/products/", {}), 401)


def test_manager_permissions_are_individual_and_admin_controlled(make_manager, admin, client_for):
    limited = make_manager(["manage_products"])
    client = client_for(limited)
    error(client.get("/api/v1/staff/orders/"), 403)
    error(client.get("/api/v1/inventory/items/"), 403)
    data(client_for(admin).put(f"/api/v1/admin/managers/{limited.id}/permissions/",
                               {"permissions": ["manage_orders"]}, format="json"))
    data(client_for(limited).get("/api/v1/staff/orders/"))
    error(client_for(limited).post("/api/v1/catalog/products/", {}), 403)


def test_manager_cannot_grant_own_permissions(manager, client_for):
    error(client_for(manager).put(f"/api/v1/admin/managers/{manager.id}/permissions/",
                                  {"permissions": ["view_reports"]}, format="json"), 403)


def test_admin_creates_and_updates_manager(admin, client_for):
    client = client_for(admin)
    body = data(client.post("/api/v1/admin/managers/", {
        "email": "m@example.com", "password": "Str0ng!Passw0rd-x", "full_name": "M", "phone": "+923222222222",
        "permissions": ["manage_products"]}, format="json"), 201)
    assert body["role"] == "MANAGER" and body["permissions"] == ["manage_products"]
    assert data(client.patch(f"/api/v1/admin/managers/{body['id']}/", {"full_name": "Renamed"}))["full_name"] \
        == "Renamed"
    assert User.objects.get(pk=body["id"]).manager_profile


def test_only_the_owner_creates_admins(admin, owner, client_for):
    payload = {"email": "a2@example.com", "password": "Str0ng!Passw0rd-x", "full_name": "A", "phone": "+923333333333"}
    error(client_for(admin).post("/api/v1/admin/admins/", payload), 400)
    data(client_for(owner).post("/api/v1/admin/admins/", payload), 201)


def test_audit_log_is_immutable(admin, customer, client_for):
    data(client_for(admin).post(f"/api/v1/admin/customers/{customer.id}/deactivate/"))
    entry = AuditLog.objects.filter(action="user.deactivated").get()
    with pytest.raises(PermissionError):
        entry.save()
    with pytest.raises(PermissionError):
        entry.delete()
