import pytest

from .flows import data, error


pytestmark = pytest.mark.django_db


def test_directory_and_session_permissions(admin, customer, make_manager, client_for):
    manager = make_manager(["manage_orders"])
    url = "/api/v1/admin/accounts/"
    error(client_for(manager).get(url), 403)
    directory = data(client_for(admin).get(url, {"role": "CUSTOMER"}))
    assert [user["id"] for user in directory["results"]] == [customer.id]
    manager_session = data(client_for(manager).get("/api/v1/auth/me/"))
    assert manager_session["permissions"] == ["manage_orders"]


def test_dashboard_respects_manager_grants(customer, make_manager, client_for):
    manager = make_manager(["manage_orders"])
    client = client_for(manager)
    payload = data(client.get("/api/v1/reports/operations/"))
    assert payload == {"todays_orders": 0, "pending_orders": 0}
    error(client_for(customer).get("/api/v1/reports/operations/"), 403)
    error(client.get("/api/v1/reports/customers/"), 403)
    grants = make_manager(["view_reports"])
    assert data(client_for(grants).get("/api/v1/reports/customers/"))["repeat_customers"] == 0


def test_restaurant_profile_round_trip(admin, client_for, anon):
    patch = {"description": "Fresh meals", "opening_time": "10:00", "closing_time": "22:00"}
    data(client_for(admin).patch("/api/v1/restaurant/settings/", patch))
    profile = data(anon.get("/api/v1/restaurant/"))
    assert profile["description"] == patch["description"]
    assert profile["opening_time"] == "10:00:00"
    assert profile["closing_time"] == "22:00:00"


def test_admin_provisions_rider_for_shared_sign_in(admin, manager, customer, client_for, anon):
    url = "/api/v1/admin/riders/"
    payload = {
        "email": "deliveries@example.com",
        "password": "Fresh-Rider!Pass-9342",
        "full_name": "Happetite Rider",
        "phone": "+923011448812",
        "role": "ADMIN",
    }
    error(anon.post(url, payload), 401)
    error(client_for(customer).post(url, payload), 403)
    error(client_for(manager).post(url, payload), 403)

    admin_client = client_for(admin)
    account = data(admin_client.post(url, payload), 201)
    assert account["role"] == "RIDER"
    assert "password" not in account
    error(admin_client.post(url, payload), 400)

    session = data(anon.post("/api/v1/auth/login/", {"email": payload["email"], "password": payload["password"]}))
    assert session["role"] == "RIDER"
    assert session["id"] == account["id"]
    assert not data(anon.get("/api/v1/rider/profile/"))["is_approved"]
    error(anon.get("/api/v1/admin/accounts/"), 403)


def test_hiring_queue_is_aggregate_and_permissioned(admin, customer, make_manager, client_for):
    url = "/api/v1/staff/riders/hiring-queue/"
    error(client_for(customer).get(url), 403)
    error(client_for(make_manager(["manage_orders"])).get(url), 403)
    response = data(client_for(make_manager(["assign_riders"])).get(url))
    assert set(response) == {"pending", "under_review", "documents_required"}
    assert data(client_for(admin).get(url)) == response
