from django.db import transaction

from apps.accounts.models import Role
from apps.accounts.services import create_user_with_profile
from apps.audit.services import audit

from .models import DEFAULT_MANAGER_PERMISSIONS, ManagerPermissionGrant


@transaction.atomic
def set_permissions(user, codes, actor, request=None):
    profile = user.manager_profile
    codes = {str(c) for c in codes}
    profile.grants.exclude(code__in=codes).delete()
    existing = set(profile.grants.values_list("code", flat=True))
    ManagerPermissionGrant.objects.bulk_create(
        [ManagerPermissionGrant(manager=profile, code=c, granted_by=actor) for c in codes - existing])
    audit(actor, "manager.permissions_set", user, request, permissions=sorted(codes))


@transaction.atomic
def create_manager(data, actor, request=None):
    codes = data.pop("permissions", None)
    extra = {"employee_code": data.pop("employee_code", None)}
    user = create_user_with_profile(role=Role.MANAGER, **data, **extra)
    user.is_email_verified = True  # vouched for by the admin
    user.save(update_fields=["is_email_verified"])
    set_permissions(user, DEFAULT_MANAGER_PERMISSIONS if codes is None else codes, actor, request)
    audit(actor, "manager.created", user, request)
    return user
