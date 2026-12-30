"""Admin-only management of customers, managers, riders and fellow admins."""
from django.db import transaction
from django.db.models import Count
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.viewsets import GenericViewSet

from apps.accounts.models import Role, User
from apps.accounts.serializers import RegisterSerializer, UserSerializer
from apps.accounts.services import create_user_with_profile, set_active
from apps.audit.services import audit
from apps.common.exceptions import DomainError
from apps.common.permissions import IsAdmin

from . import services
from .serializers import (ManagerCreateSerializer, ManagerSerializer, PermissionsSerializer, ReasonSerializer,
                          StaffUpdateSerializer)


class UserAdminViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, GenericViewSet):
    permission_classes = [IsAdmin]
    serializer_class = UserSerializer
    role = None
    search_fields = ["email", "full_name", "phone"]
    filterset_fields = ["is_active", "is_email_verified"]
    ordering_fields = ["date_joined", "full_name"]

    def get_queryset(self):
        return User.objects.filter(role=self.role)

    def _update(self, request):
        user = self.get_object()
        s = StaffUpdateSerializer(data=request.data, context={"target": user})
        s.is_valid(raise_exception=True)
        if "phone" in s.validated_data and s.validated_data["phone"] != user.phone:
            user.is_phone_verified = False
        for field, value in s.validated_data.items():
            setattr(user, field, value)
        user.save()
        audit(request.user, "user.updated_by_admin", user, request, fields=sorted(s.validated_data))
        return Response(self.get_serializer(user).data)

    @extend_schema(request=StaffUpdateSerializer)
    def partial_update(self, request, *args, **kwargs):
        """Update name or phone."""
        return self._update(request)

    def _toggle(self, request, active):
        user = self.get_object()
        s = ReasonSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        set_active(user, active, request.user, request, s.validated_data["reason"])
        return Response(self.get_serializer(user).data)

    @extend_schema(request=ReasonSerializer)
    @action(detail=True, methods=["post"])
    def activate(self, request, pk=None):
        """Re-enable an account."""
        return self._toggle(request, True)

    @extend_schema(request=ReasonSerializer)
    @action(detail=True, methods=["post"])
    def deactivate(self, request, pk=None):
        """Disable an account and end its sessions."""
        return self._toggle(request, False)


class AccountDirectoryViewSet(mixins.ListModelMixin, GenericViewSet):
    """Browse customer, staff and rider accounts in a single directory."""

    permission_classes = [IsAdmin]
    serializer_class = UserSerializer
    queryset = User.objects.select_related("manager_profile").prefetch_related("manager_profile__grants").order_by("-date_joined", "-id")
    filterset_fields = ["role", "is_active"]
    search_fields = ["email", "full_name", "phone"]


class CustomerAdminViewSet(UserAdminViewSet):
    role = Role.CUSTOMER

    @extend_schema(responses={200: dict})
    @action(detail=True)
    def activity(self, request, pk=None):
        """Orders by status, complaints and recent actions of one customer."""
        user = self.get_object()
        return Response({
            "orders_by_status": {r["status"]: r["n"] for r in
                                 user.orders.values("status").order_by().annotate(n=Count("id"))},
            "complaints": user.complaints.count(),
            "recent_actions": list(user.audit_logs.values("action", "created_at")[:50]),
        })


class ManagerAdminViewSet(UserAdminViewSet):
    role = Role.MANAGER
    serializer_class = ManagerSerializer

    def get_queryset(self):
        return super().get_queryset().select_related("manager_profile").prefetch_related("manager_profile__grants")

    @extend_schema(request=ManagerCreateSerializer, responses={201: ManagerSerializer})
    def create(self, request):
        """Create a manager. Omitting `permissions` grants the default operational set."""
        s = ManagerCreateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        user = services.create_manager(dict(s.validated_data), request.user, request)
        return Response(ManagerSerializer(user).data, status=status.HTTP_201_CREATED)

    @extend_schema(request=PermissionsSerializer)
    @action(detail=True, methods=["put"])
    def permissions(self, request, pk=None):
        """Replace a manager's permission set."""
        user = self.get_object()
        s = PermissionsSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        services.set_permissions(user, s.validated_data["permissions"], request.user, request)
        return Response(ManagerSerializer(self.get_queryset().get(pk=user.pk)).data)


class RiderAdminViewSet(UserAdminViewSet):
    role = Role.RIDER

    @extend_schema(request=RegisterSerializer, responses={201: UserSerializer})
    @transaction.atomic
    def create(self, request):
        """Create a rider account. The rider still needs to submit an application for approval."""
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        rider = create_user_with_profile(role=Role.RIDER, **serializer.validated_data)
        rider.is_email_verified = True  # Vouched for by the provisioning admin.
        rider.save(update_fields=["is_email_verified"])
        audit(request.user, "rider.created", rider, request)
        return Response(self.get_serializer(rider).data, status=status.HTTP_201_CREATED)


class AdminAccountViewSet(UserAdminViewSet):
    role = Role.ADMIN

    @extend_schema(request=RegisterSerializer, responses={201: UserSerializer})
    def create(self, request):
        """Add another administrator (superuser only)."""
        if not request.user.is_superuser:
            raise DomainError("Only the owner (superuser) account can create administrators.")
        s = RegisterSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        user = create_user_with_profile(role=Role.ADMIN, **s.validated_data)
        user.is_email_verified = True
        user.save(update_fields=["is_email_verified"])
        audit(request.user, "admin.created", user, request)
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)

    def _toggle(self, request, active):
        if not request.user.is_superuser:
            raise DomainError("Only the owner (superuser) account can manage administrators.")
        return super()._toggle(request, active)

    def _update(self, request):
        if not request.user.is_superuser and self.get_object() != request.user:
            raise DomainError("Only the owner (superuser) account can manage administrators.")
        return super()._update(request)
