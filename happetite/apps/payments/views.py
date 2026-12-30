from drf_spectacular.utils import extend_schema
from rest_framework import mixins
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.viewsets import GenericViewSet

from apps.accounts.models import Role
from apps.common.permissions import IsRider, StaffPerm, has_staff_permission

from . import services
from .models import Payment
from .serializers import (CollectSerializer, PaymentSerializer, RefundSerializer, StaffPaymentSerializer,
                          VerifySerializer)


class PaymentViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, GenericViewSet):
    """Customers: own payments. Riders: their deliveries' payments. Staff: all (manage_payments)."""

    filterset_fields = ["status", "collected_by"]
    search_fields = ["order__order_number"]
    ordering_fields = ["created_at", "amount_due"]

    def get_permissions(self):
        if self.action == "collect":
            return [IsRider()]
        if self.action in ("verify", "refund"):
            return [StaffPerm("manage_payments")()]
        return [IsAuthenticated()]

    def _is_finance(self):
        return has_staff_permission(self.request.user, "manage_payments")

    def get_queryset(self):
        qs = Payment.objects.select_related("order").prefetch_related("history", "adjustments")
        if getattr(self, "swagger_fake_view", False):
            return qs.none()
        user = self.request.user
        if user.role == Role.CUSTOMER:
            return qs.filter(order__customer=user)
        if user.role == Role.RIDER:
            return qs.filter(order__delivery__rider__user=user)
        return qs if self._is_finance() else qs.none()

    def get_serializer_class(self):
        if getattr(self, "swagger_fake_view", False):
            return StaffPaymentSerializer
        return StaffPaymentSerializer if self._is_finance() else PaymentSerializer

    def _run(self, request, serializer_class, func):
        s = serializer_class(data=request.data)
        s.is_valid(raise_exception=True)
        payment = func(self.get_object().pk, request.user, request=request, **s.validated_data)
        return Response(self.get_serializer(self.get_queryset().get(pk=payment.pk)).data)

    @extend_schema(request=CollectSerializer, responses=PaymentSerializer)
    @action(detail=True, methods=["post"])
    def collect(self, request, pk=None):
        """Rider confirms the cash received."""
        return self._run(request, CollectSerializer, services.collect)

    @extend_schema(request=VerifySerializer, responses=StaffPaymentSerializer)
    @action(detail=True, methods=["post"])
    def verify(self, request, pk=None):
        """Staff reconcile handed-over cash."""
        return self._run(request, VerifySerializer, services.verify)

    @extend_schema(request=RefundSerializer, responses=StaffPaymentSerializer)
    @action(detail=True, methods=["post"])
    def refund(self, request, pk=None):
        """Record a full or partial cash refund."""
        return self._run(request, RefundSerializer, services.refund)
