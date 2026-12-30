from django.conf import settings
from django.db import models

from apps.common.models import TimeStampedModel


class ManagerPermission(models.TextChoices):
    MANAGE_PRODUCTS = "manage_products"
    MANAGE_CATEGORIES = "manage_categories"
    MANAGE_INVENTORY = "manage_inventory"
    MANAGE_ORDERS = "manage_orders"
    ASSIGN_RIDERS = "assign_riders"
    VIEW_TRACKING = "view_tracking"
    MANAGE_PAYMENTS = "manage_payments"
    MANAGE_COMPLAINTS = "manage_complaints"
    MANAGE_ANNOUNCEMENTS = "manage_announcements"
    VIEW_REPORTS = "view_reports"


DEFAULT_MANAGER_PERMISSIONS = [
    ManagerPermission.MANAGE_PRODUCTS, ManagerPermission.MANAGE_INVENTORY, ManagerPermission.MANAGE_ORDERS,
    ManagerPermission.ASSIGN_RIDERS, ManagerPermission.VIEW_TRACKING, ManagerPermission.MANAGE_COMPLAINTS,
]


class ManagerProfile(TimeStampedModel):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="manager_profile")
    employee_code = models.CharField(max_length=30, unique=True, null=True, blank=True)


class ManagerPermissionGrant(TimeStampedModel):
    manager = models.ForeignKey(ManagerProfile, on_delete=models.CASCADE, related_name="grants")
    code = models.CharField(max_length=40, choices=ManagerPermission.choices)
    granted_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["manager", "code"], name="unique_manager_grant")]
