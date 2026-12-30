"""Role and permission classes. Object ownership is enforced by filtering querysets."""
from rest_framework.permissions import SAFE_METHODS, BasePermission

from apps.accounts.models import Role


def has_staff_permission(user, code):
    """Admins hold every permission; managers need an explicit grant."""
    if not (user and user.is_authenticated and user.is_active):
        return False
    if user.role == Role.ADMIN:
        return True
    if user.role != Role.MANAGER:
        return False
    if code is None:
        return True
    return user.manager_profile.grants.filter(code=code).exists()


class IsAdmin(BasePermission):
    role_description = "ADMIN"

    def has_permission(self, request, view):
        u = request.user
        return bool(u.is_authenticated and u.role == Role.ADMIN)


class IsCustomer(BasePermission):
    role_description = "CUSTOMER"

    def has_permission(self, request, view):
        u = request.user
        return bool(u.is_authenticated and u.role == Role.CUSTOMER)


class IsRider(BasePermission):
    role_description = "RIDER"

    def has_permission(self, request, view):
        u = request.user
        return bool(u.is_authenticated and u.role == Role.RIDER)


class IsApprovedRider(BasePermission):
    role_description = "RIDER (approved)"
    message = "Your rider application has not been approved."

    def has_permission(self, request, view):
        u = request.user
        return bool(u.is_authenticated and u.role == Role.RIDER and u.rider_profile.is_approved)


class IsStaffRole(BasePermission):
    role_description = "ADMIN or MANAGER"

    def has_permission(self, request, view):
        return has_staff_permission(request.user, None)


def StaffPerm(code):
    """ADMIN, or MANAGER holding `code`."""

    class _StaffPerm(BasePermission):
        role_description = f"ADMIN, or MANAGER with '{code}'"
        message = f"This action requires the '{code}' permission."

        def has_permission(self, request, view):
            return has_staff_permission(request.user, code)

    return _StaffPerm


def ReadOnlyOr(write_permission):
    """Anyone may read; writing needs `write_permission`."""

    class _ReadOnlyOr(write_permission):
        role_description = f"Public read; write: {write_permission.role_description}"

        def has_permission(self, request, view):
            return request.method in SAFE_METHODS or super().has_permission(request, view)

    return _ReadOnlyOr
