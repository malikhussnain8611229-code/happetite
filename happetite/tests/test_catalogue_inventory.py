import pytest
from django.db import IntegrityError, models, transaction

from apps.inventory.models import Inventory, StockTransaction
from apps.notifications.models import Notification
from apps.products.models import Product
from apps.restaurant.models import Restaurant

from .flows import data, error

pytestmark = pytest.mark.django_db
PRODUCTS = "/api/v1/catalog/products/"


def test_there_can_only_be_one_restaurant(restaurant):
    with pytest.raises(IntegrityError), transaction.atomic():
        Restaurant.objects.create(id=2, name="Second")
    with pytest.raises(models.ProtectedError):
        restaurant.delete()


def test_product_crud_and_archival(manager, category, client_for, anon):
    client = client_for(manager)
    body = data(client.post(PRODUCTS, {"name": "Zinger", "price": "450.00", "category": category.id}), 201)
    assert Inventory.objects.get(product_id=body["id"]).quantity == 0
    assert data(client.patch(f"{PRODUCTS}{body['id']}/", {"price": "500.00"}))["price"] == "500.00"
    data(client.patch(f"{PRODUCTS}{body['id']}/", {"is_active": False}))
    error(anon.get(f"{PRODUCTS}{body['id']}/"), 404)
    assert client.delete(f"{PRODUCTS}{body['id']}/").status_code == 204
    assert Product.objects.get(pk=body["id"]).is_archived
    data(client_for(manager).post(f"{PRODUCTS}{body['id']}/restore/"))


@pytest.mark.parametrize("payload", [{"price": "0"}, {"price": "-5"}, {"name": ""}, {"category": 999999}])
def test_product_validation(manager, category, client_for, payload):
    body = {"name": "X", "price": "10", "category": category.id, **payload}
    error(client_for(manager).post(PRODUCTS, body), 400)


def test_public_search_filters_and_pagination(anon, make_product):
    make_product(name="Beef Burger", price="700")
    make_product(name="Fries", price="200", stock=0)
    make_product(name="Cola", price="100")
    assert data(anon.get(PRODUCTS + "?search=beef"))["count"] == 1
    assert data(anon.get(PRODUCTS + "?min_price=150&max_price=800"))["count"] == 2
    assert data(anon.get(PRODUCTS + "?available=true"))["count"] == 2
    page = data(anon.get(PRODUCTS + "?page_size=2"))
    assert page["count"] == 3 and len(page["results"]) == 2 and page["next"]


def test_category_rules(make_manager, product, client_for):
    client = client_for(make_manager(["manage_categories"]))
    error(client.post("/api/v1/catalog/categories/", {"name": "burgers"}), 400)
    error(client.delete(f"/api/v1/catalog/categories/{product.category_id}/"), 400)
    body = data(client.post("/api/v1/catalog/categories/", {"name": "Drinks"}), 201)
    assert client.delete(f"/api/v1/catalog/categories/{body['id']}/").status_code == 204
    assert not data(client.post(f"/api/v1/catalog/categories/{body['id']}/restore/"))["is_archived"]


def test_image_upload_validation(manager, product, client_for, image_file):
    client = client_for(manager)
    url = f"{PRODUCTS}{product.id}/images/"
    body = data(client.post(url, {"image": image_file()}, format="multipart"), 201)
    assert body["is_primary"] and body["image"].endswith(".png") and "photo" not in body["image"]
    fake = image_file()
    fake.seek(0)
    fake.write(b"<?php echo 1; ?>" * 10)
    fake.seek(0)
    error(client.post(url, {"image": fake}, format="multipart"), 400)
    error(client.post(url, {"image": image_file("GIF", "a.gif")}, format="multipart"), 400)
    second = data(client.post(url, {"image": image_file("JPEG", "b.jpg")}, format="multipart"), 201)
    edited = data(client.patch(f"{url}{second['id']}/", {"is_primary": True, "alt_text": "Side view"}))
    assert edited["is_primary"] and edited["alt_text"] == "Side view"
    assert client.delete(f"{url}{second['id']}/").status_code == 204
    assert product.images.get().is_primary
    assert client.delete(f"{url}{body['id']}/").status_code == 204


def test_stock_movements_keep_a_ledger(manager, product, client_for):
    client = client_for(manager)
    base = f"/api/v1/inventory/items/{product.id}"
    data(client.post(f"{base}/add/", {"quantity": 5}))
    data(client.post(f"{base}/reduce/", {"quantity": 3, "note": "waste"}))
    entry = data(client.post(f"{base}/adjust/", {"quantity": 1, "note": "count"}))
    assert (entry["previous_quantity"], entry["new_quantity"], entry["performed_by"]) == (12, 1, manager.id)
    assert data(client.get(f"/api/v1/inventory/transactions/?product={product.id}"))["count"] == 3
    assert data(client.get("/api/v1/inventory/items/low-stock/"))["count"] == 1
    assert Notification.objects.filter(recipient=manager, notification_type="LOW_STOCK").count() == 1


def test_stock_can_never_be_negative(manager, product, client_for):
    client = client_for(manager)
    error(client.post(f"/api/v1/inventory/items/{product.id}/reduce/", {"quantity": 11}), 409, "insufficient_stock")
    error(client.post(f"/api/v1/inventory/items/{product.id}/add/", {"quantity": -4}), 400)
    assert product.inventory.quantity == 10 and not StockTransaction.objects.exists()
    with pytest.raises(IntegrityError), transaction.atomic():
        Inventory.objects.filter(product=product).update(quantity=-1)


def test_storefront_fields_can_be_updated_and_searched(product, manager, client_for, anon):
    staff = client_for(manager)
    result = data(staff.patch(f"{PRODUCTS}{product.id}/", {
        "name_ur": "مرغی", "is_featured": True, "spice_level": "HOT", "allergens": "Contains milk",
        "serving_size": "Serves 2",
    }))
    assert result["allergens"] == "Contains milk"
    public = data(anon.get(PRODUCTS, {"search": "مرغی", "is_featured": "true", "spice_level": "HOT"}))
    assert [item["id"] for item in public["results"]] == [product.id]
