from django.db import transaction

from apps.audit.services import audit
from apps.common.exceptions import DomainError
from apps.common.validators import clean_image
from apps.inventory.models import Inventory

from .models import Product, ProductImage

MAX_IMAGES = 8


@transaction.atomic
def create_product(serializer, request):
    product = serializer.save()
    Inventory.objects.create(product=product)  # every product has exactly one stock row
    audit(request.user, "product.created", product, request)
    return product


def update_product(serializer, request):
    old_price = serializer.instance.price
    product = serializer.save()
    audit(request.user, "product.updated", product, request, old_price=old_price, new_price=product.price,
          fields=sorted(serializer.validated_data))
    return product


@transaction.atomic
def add_image(product, data, request):
    Product.objects.select_for_update().get(pk=product.pk)
    images = ProductImage.objects.filter(product=product)  # bypass prefetch cache
    if images.count() >= MAX_IMAGES:
        raise DomainError(f"A product can have at most {MAX_IMAGES} images.")
    content, _ = clean_image(data["image"])
    primary = data["is_primary"] or not images.exists()
    if primary:
        images.update(is_primary=False)
    image = ProductImage.objects.create(product=product, image=content, alt_text=data["alt_text"],
                                        is_primary=primary)
    audit(request.user, "product.image_added", product, request)
    return image


@transaction.atomic
def update_image(image, data, request):
    Product.objects.select_for_update().get(pk=image.product_id)
    if "alt_text" in data:
        image.alt_text = data["alt_text"]
    if data.get("is_primary"):  # to un-set, promote another image instead
        ProductImage.objects.filter(product_id=image.product_id).update(is_primary=False)
        image.is_primary = True
    image.save()
    audit(request.user, "product.image_updated", image.product, request)
    return image


def delete_image(image, request):
    product, was_primary = image.product, image.is_primary
    image.image.delete(save=False)
    image.delete()
    if was_primary and (nxt := ProductImage.objects.filter(product=product).first()):
        nxt.is_primary = True
        nxt.save(update_fields=["is_primary"])
    audit(request.user, "product.image_deleted", product, request)
