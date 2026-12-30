from django.db import transaction

from apps.accounts.models import User
from apps.audit.services import audit

from .models import Address


@transaction.atomic
def save_address(serializer, customer, request):
    """Create or update while keeping exactly one default address."""
    User.objects.select_for_update().get(pk=customer.pk)  # serialise per customer
    live = Address.objects.filter(customer=customer, is_deleted=False)
    instance = serializer.instance
    make_default = serializer.validated_data.get("is_default", instance.is_default if instance else False)
    if not live.exclude(pk=getattr(instance, "pk", None)).exists():
        make_default = True
    if make_default:
        live.exclude(pk=getattr(instance, "pk", None)).update(is_default=False)
    changes = {k: str(v) for k, v in serializer.validated_data.items()}
    address = serializer.save(customer=customer, is_default=make_default)
    audit(customer, "address.updated" if instance else "address.created", address, request, changes=changes)
    return address


@transaction.atomic
def delete_address(address, request):
    User.objects.select_for_update().get(pk=address.customer_id)
    address.is_deleted, address.is_default = True, False
    address.save(update_fields=["is_deleted", "is_default", "updated_at"])
    replacement = Address.objects.filter(customer=address.customer, is_deleted=False).order_by("-created_at").first()
    if replacement and not Address.objects.filter(customer=address.customer, is_default=True).exists():
        replacement.is_default = True
        replacement.save(update_fields=["is_default"])
    audit(address.customer, "address.deleted", address, request)
