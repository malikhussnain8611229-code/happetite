from datetime import timedelta

import pytest
from django.core.management import call_command
from django.utils import timezone

from apps.announcements.models import Announcement
from apps.complaints.models import Complaint
from apps.notifications.models import Notification

from .flows import data, error, on_the_way, place, rider_step

pytestmark = pytest.mark.django_db
C = "/api/v1/complaints/"


@pytest.fixture
def delivered(customer, address, product, manager, rider, restaurant):
    order = place(customer, address, product, 2)
    delivery = on_the_way(order, manager, rider)
    rider_step(rider, delivery, "complete", {"code": order.delivery_code})
    order.refresh_from_db()
    return order


def test_complaint_workflow(delivered, customer, manager, make_manager, admin, client_for, image_file):
    client = client_for(customer)
    body = data(client.post(C, {"category": "MISSING_ITEMS", "description": "No fries",
                                "order_number": delivered.order_number, "images": [image_file()]},
                            format="multipart"), 201)
    url = f"{C}{body['id']}/"
    assert len(body["attachments"]) == 1
    other_manager = make_manager(["manage_complaints"])
    data(client_for(manager).post(url + "assign/", {"manager_id": manager.id}))
    error(client_for(other_manager).get(url), 404)  # assigned to someone else
    data(client_for(admin).get(url))
    data(client_for(manager).post(url + "messages/", {"body": "internal", "is_internal": True}), 201)
    data(client_for(manager).post(url + "status/", {"status": "WAITING_FOR_CUSTOMER"}))
    assert [m["body"] for m in data(client_for(customer).get(url))["messages"]] == []
    data(client_for(customer).post(url + "messages/", {"body": "Still waiting"}), 201)
    assert data(client_for(customer).get(url))["status"] == "UNDER_REVIEW"
    error(client_for(manager).post(url + "status/", {"status": "RESOLVED"}), 400)
    data(client_for(manager).post(url + "status/", {"status": "RESOLVED", "resolution_notes": "Refunded"}))
    data(client_for(manager).post(url + "status/", {"status": "CLOSED"}))
    error(client_for(customer).post(url + "messages/", {"body": "?"}), 409)
    attachment = body["attachments"][0]["id"]
    assert client_for(customer).get(f"{url}attachments/{attachment}/").status_code == 200


def test_multipart_is_only_accepted_on_upload_endpoints(admin, client_for):
    response = client_for(admin).post("/api/v1/announcements/", {"title": "t", "body": "b"}, format="multipart")
    assert response.status_code == 415


def test_complaint_privacy_and_validation(delivered, customer, make_user, client_for):
    body = data(client_for(customer).post(C, {"category": "OTHER", "description": "x"}), 201)
    other = client_for(make_user())
    error(other.get(f"{C}{body['id']}/"), 404)
    error(other.post(C, {"category": "OTHER", "description": "x", "order_number": delivered.order_number}), 400)
    error(client_for(customer).post(C, {"category": "NOPE", "description": "x"}), 400)
    error(client_for(customer).post(f"{C}{body['id']}/status/", {"status": "CLOSED"}), 403)
    assert Complaint.objects.count() == 1


def test_announcements_reach_the_right_audience(admin, make_manager, customer, rider, client_for):
    publisher = make_manager(["manage_announcements"])
    url = "/api/v1/announcements/"
    error(client_for(publisher).post(url, {"title": "t", "body": "b", "audience": "ALL"}), 400)
    data(client_for(publisher).post(url, {"title": "Deal", "body": "b", "audience": "CUSTOMERS"}), 201)
    assert data(client_for(customer).get(url))["count"] == 1
    assert data(client_for(rider).get(url))["count"] == 0
    assert Notification.objects.filter(recipient=customer).count() == 1
    error(client_for(customer).post(url, {"title": "t", "body": "b"}), 403)


def test_scheduled_announcement_is_sent_once_when_due(admin, customer):
    item = Announcement.objects.create(title="Later", body="b", created_by=admin,
                                       publish_at=timezone.now() + timedelta(hours=1))
    call_command("publish_announcements")
    assert not Notification.objects.exists()
    Announcement.objects.filter(pk=item.pk).update(publish_at=timezone.now())
    call_command("publish_announcements")
    call_command("publish_announcements")
    assert Notification.objects.filter(recipient=customer).count() == 1


def test_notification_read_state_and_direct_send(admin, customer, make_user, client_for):
    data(client_for(admin).post("/api/v1/admin/notifications/send/",
                                {"recipient_ids": [customer.id], "title": "Hi", "message": "m"}, format="json"), 201)
    client = client_for(customer)
    pk = data(client.get("/api/v1/notifications/"))["results"][0]["id"]
    error(client_for(make_user()).post(f"/api/v1/notifications/{pk}/read/"), 404)
    assert data(client_for(customer).post(f"/api/v1/notifications/{pk}/read/"))["is_read"]
    assert data(client_for(customer).get("/api/v1/notifications/unread-count/"))["count"] == 0


def test_reviews_only_after_delivery_and_once(delivered, customer, address, product, make_user, client_for, anon):
    url = "/api/v1/reviews/"
    payload = {"order_number": delivered.order_number, "product": product.id, "rating": 5}
    error(client_for(make_user()).post(url, payload), 400)
    data(client_for(customer).post(url, payload), 201)
    error(client_for(customer).post(url, payload), 409, "already_reviewed")
    pending = place(customer, address, product)
    error(client_for(customer).post(url, {**payload, "order_number": pending.order_number}), 409, "not_eligible")
    error(client_for(customer).post(url, {**payload, "rating": 6}), 400)
    assert data(anon.get(f"/api/v1/catalog/products/{product.id}/"))["average_rating"] == 5.0


def test_reports(delivered, admin, manager, make_manager, client_for):
    client = client_for(admin)
    summary = data(client.get("/api/v1/reports/summary/"))
    assert summary["total_orders"] == 1 and float(summary["delivered_sales"]) == 1150
    for period in ("daily", "weekly", "monthly"):
        assert float(data(client.get(f"/api/v1/reports/sales/?period={period}"))[0]["total"]) == 1150
    assert data(client.get("/api/v1/reports/products/"))[0]["units"] == 2
    assert data(client.get("/api/v1/reports/riders/"))[0]["completed"] == 1
    assert data(client.get("/api/v1/reports/reconciliation/"))["awaiting_collection"] == 1
    for name in ("low-stock", "inventory", "failed-deliveries", "complaints"):
        data(client.get(f"/api/v1/reports/{name}/"))
    error(client.get("/api/v1/reports/sales/?start=2030-01-02&end=2030-01-01"), 400)
    error(client_for(manager).get("/api/v1/reports/sales/"), 403)
    data(client_for(make_manager(["view_reports"])).get("/api/v1/reports/sales/"))


def test_rider_history_and_customer_activity(delivered, rider, customer, admin, client_for):
    assert data(client_for(rider).get("/api/v1/rider/deliveries/"))["results"][0]["customer"] is None
    assert data(client_for(rider).get("/api/v1/rider/performance/"))["completed"] == 1
    assert data(client_for(rider).get("/api/v1/rider/earnings/"))["count"] == 1
    activity = data(client_for(admin).get(f"/api/v1/admin/customers/{customer.id}/activity/"))
    assert activity["orders_by_status"] == {"DELIVERED": 1}


def test_openapi_schema_and_docs(anon):
    response = anon.get("/api/schema/?format=json")
    schema = response.json()
    assert response.status_code == 200 and len(schema["paths"]) > 80
    assert "Required role" in schema["paths"]["/api/v1/orders/"]["post"]["description"]
    assert anon.get("/api/docs/").status_code == 200
