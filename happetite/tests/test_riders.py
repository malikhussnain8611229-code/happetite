import pytest

from apps.accounts.models import Role
from apps.common.storage import private_storage
from apps.riders.models import ApplicationDocument, IdentityVerification

from .flows import assign, data, error, kitchen, place

pytestmark = pytest.mark.django_db
APPLY, ADMIN = "/api/v1/rider/application/", "/api/v1/admin/rider-applications/"


@pytest.fixture
def submit(client_for, image_file):
    def make(user, cnic="35202-1234567-1", skip=()):
        payload = {"full_name": user.full_name, "phone": user.phone, "email": user.email, "address": "Lahore",
                   "cnic": cnic}
        for field in ("cnic_front", "cnic_back", "photo"):
            if field not in skip:
                payload[field] = image_file()
        return client_for(user).post(APPLY, payload, format="multipart")
    return make


def admin_post(client_for, admin, pk, action, payload=None):
    return client_for(admin).post(f"{ADMIN}{pk}/{action}/", payload or {})


def test_application_to_approval(make_rider, admin, manager, submit, client_for):
    user = make_rider(approved=False, online=False)
    error(client_for(user).post("/api/v1/rider/availability/", {"online": True}), 409, "rider_not_approved")
    error(submit(user, skip=("photo",)), 400, "documents_missing")
    pk = data(submit(user), 201)["id"]
    error(submit(user), 409)
    error(admin_post(client_for, manager, pk, "approve"), 403)
    error(admin_post(client_for, admin, pk, "approve"), 409, "identity_not_verified")
    data(admin_post(client_for, admin, pk, "start-review"))
    data(admin_post(client_for, admin, pk, "verify-identity", {"approve": True}))
    body = data(admin_post(client_for, admin, pk, "approve"))
    assert body["status"] == "APPROVED"
    assert [h["new_status"] for h in body["history"]] == ["PENDING", "UNDER_REVIEW", "APPROVED"]
    data(client_for(user).post("/api/v1/rider/availability/", {"online": True}))
    assert user.notifications.filter(notification_type="APPLICATION").exists()


def test_documents_and_cnic_are_protected(make_rider, admin, submit, client_for):
    user, stranger = make_rider(False, False), make_rider()
    body = data(submit(user), 201)
    assert all(set(d) == {"id", "doc_type", "content_type", "is_current", "created_at"} for d in body["documents"])
    record = IdentityVerification.objects.get()
    assert "3520212345671" not in record.number_encrypted and record.number_hash != "3520212345671"
    document = ApplicationDocument.objects.first()
    with private_storage.open(document.file.name, "rb") as fh:
        assert not fh.read().startswith(b"\x89PNG")  # encrypted at rest
    with pytest.raises(ValueError):
        _ = document.file.url
    url = f"/api/v1/rider/documents/{document.id}/"
    assert client_for(user).get(url).content.startswith(b"\x89PNG")
    assert client_for(admin).get(url).status_code == 200
    error(client_for(stranger).get(url), 404)
    listing = data(client_for(admin).get(f"{ADMIN}{body['id']}/"))
    assert listing["identity_history"][0]["number"].endswith("5671")
    assert "35202123" not in listing["identity_history"][0]["number"]
    full = data(client_for(admin).get(f"{ADMIN}{body['id']}/identity/"))
    assert full[0]["number"] == "3520212345671"


def test_verified_identity_cannot_be_reused(make_rider, admin, submit, client_for):
    first, second = make_rider(False, False), make_rider(False, False)
    pk = data(submit(first), 201)["id"]
    pk2 = data(submit(second), 201)["id"]  # both pending
    assert data(client_for(admin).get(f"{ADMIN}{pk2}/"))["duplicate_warning"]
    data(admin_post(client_for, admin, pk, "verify-identity", {"approve": True}))
    error(admin_post(client_for, admin, pk2, "verify-identity", {"approve": True}), 409, "duplicate_identity")
    error(submit(make_rider(False, False)), 400, "duplicate_identity")


def test_document_request_rejection_and_resubmission(make_rider, admin, submit, client_for):
    user = make_rider(False, False)
    pk = data(submit(user), 201)["id"]
    data(admin_post(client_for, admin, pk, "request-documents", {"message": "Clearer CNIC please"}))
    assert data(submit(user), 201)["status"] == "PENDING"
    error(admin_post(client_for, admin, pk, "reject"), 400)
    body = data(admin_post(client_for, admin, pk, "reject", {"reason": "Expired CNIC"}))
    assert body["rejection_reason"] == "Expired CNIC"
    assert data(submit(user), 201)["status"] == "PENDING"


def test_suspension_releases_jobs(make_rider, admin, manager, submit, customer, address, product, client_for,
                                  restaurant):
    user = make_rider(False, False)
    pk = data(submit(user), 201)["id"]
    data(admin_post(client_for, admin, pk, "verify-identity", {"approve": True}))
    data(admin_post(client_for, admin, pk, "approve"))
    data(client_for(user).post("/api/v1/rider/availability/", {"online": True}))
    order = place(customer, address, product)
    kitchen(order, manager)
    delivery = assign(order, manager, user)
    data(admin_post(client_for, admin, pk, "suspend", {"reason": "complaints"}))
    order.refresh_from_db()
    delivery.refresh_from_db()
    assert order.status == "READY_FOR_PICKUP" and delivery.rider is None
    error(client_for(manager).post(f"/api/v1/staff/orders/{order.order_number}/assign/", {"rider_id": user.id}),
          409, "rider_not_approved")
    assert data(admin_post(client_for, admin, pk, "reinstate"))["status"] == "APPROVED"


@pytest.mark.parametrize("approved,online,code", [(False, True, "rider_not_approved"), (True, False, "rider_offline")])
def test_ineligible_riders_get_no_assignments(make_rider, manager, customer, address, product, client_for,
                                              restaurant, approved, online, code):
    user = make_rider(approved, online)
    order = place(customer, address, product)
    kitchen(order, manager)
    error(client_for(manager).post(f"/api/v1/staff/orders/{order.order_number}/assign/", {"rider_id": user.id}),
          409, code)
    assert user.role == Role.RIDER


def test_public_hiring_openings_and_notifications(anon, admin, manager, make_manager, customer, client_for, submit):
    from apps.accounts.models import User

    openings = "/api/v1/rider/openings/"
    register = "/api/v1/auth/register/rider/"
    payload = {"full_name": "Rider Applicant", "phone": "+923011448814",
               "email": "careers@example.com", "password": "Openings!Pass-5041"}
    assert data(anon.get(openings)) == {"openings": 0}
    error(anon.post(register, payload), 409, "rider_hiring_closed")
    error(client_for(customer).patch(openings, {"openings": 1}), 403)
    error(client_for(make_manager(["manage_products"])).patch(openings, {"openings": 1}), 403)
    error(client_for(admin).patch(openings, {"openings": -1}), 400)
    assert data(client_for(manager).patch(openings, {"openings": 1})) == {"openings": 1}

    account = data(anon.post(register, payload), 201)
    assert account["role"] == Role.RIDER
    rider = User.objects.get(pk=account["id"])
    assert rider.rider_profile.is_public_applicant
    data(client_for(admin).patch(openings, {"openings": 0}))
    error(submit(rider), 409, "rider_hiring_closed")
    data(client_for(manager).patch(openings, {"openings": 1}))
    application = data(submit(rider), 201)
    assert rider.notifications.filter(title="Rider application received").exists()
    assert manager.notifications.filter(data__application_id=application["id"]).exists()

    data(admin_post(client_for, admin, application["id"], "verify-identity", {"approve": True}))
    data(client_for(manager).patch(openings, {"openings": 0}))
    error(admin_post(client_for, admin, application["id"], "approve"), 409, "rider_hiring_closed")
    data(client_for(manager).patch(openings, {"openings": 1}))
    assert data(admin_post(client_for, admin, application["id"], "approve"))["status"] == "APPROVED"
    assert data(anon.get(openings)) == {"openings": 0}
