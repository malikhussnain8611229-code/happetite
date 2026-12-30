import re

from django_filters import rest_framework as filters
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.viewsets import GenericViewSet

from apps.accounts.models import Role
from apps.audit.services import audit
from apps.common.exceptions import DomainError
from apps.common.permissions import IsAdmin, IsCustomer, StaffPerm
from apps.deliveries.services import assign_rider

from . import reorder as reorder_service, services
from .models import ChargeStatus, CustomerCharge, Order, OrderStatus
from .serializers import (AssignRiderSerializer, CancelSerializer, ChargeSerializer, CustomerOrderSerializer,
                          OrderListSerializer, PlaceOrderSerializer, ReorderPreviewSerializer, ReorderQuoteSerializer, StaffActionSerializer, StaffCancelSerializer,
                          StaffOrderSerializer)

KEY_HEADER = OpenApiParameter("Idempotency-Key", str, OpenApiParameter.HEADER, required=True,
                              description="Unique per checkout attempt (8-64 chars, e.g. a UUID)")


class OrderFilter(filters.FilterSet):
    created_after = filters.DateFilter(field_name="created_at", lookup_expr="date__gte")
    created_before = filters.DateFilter(field_name="created_at", lookup_expr="date__lte")

    class Meta:
        model = Order
        fields = ["status", "customer"]


class BaseOrderViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, GenericViewSet):
    lookup_field = "order_number"
    filterset_class = OrderFilter
    search_fields = ["order_number", "recipient_name", "recipient_phone"]
    ordering_fields = ["created_at", "total"]

    def base_queryset(self):
        qs = Order.objects.select_related("payment", "customer", "delivery__rider__user")
        if self.action != "list":
            qs = qs.prefetch_related("items", "history__changed_by")
        return qs


class CustomerOrderViewSet(BaseOrderViewSet):
    """Your own orders."""

    permission_classes = [IsCustomer]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Order.objects.none()
        return self.base_queryset().filter(customer=self.request.user)

    def get_serializer_class(self):
        return OrderListSerializer if self.action == "list" else CustomerOrderSerializer

    def get_throttles(self):
        if self.action == "create":
            self.throttle_scope = "order"
            return [ScopedRateThrottle()]
        return super().get_throttles()

    @extend_schema(request=PlaceOrderSerializer, responses={201: CustomerOrderSerializer},
                   parameters=[KEY_HEADER])
    def create(self, request):
        """Check out the cart (Cash on Delivery). Repeating a key returns the same order with 200."""
        key = request.headers.get("Idempotency-Key", "")
        if not re.fullmatch(r"[A-Za-z0-9_-]{8,64}", key):
            raise DomainError("Send an Idempotency-Key header (8-64 letters, digits, - or _).",
                              code="idempotency_key_required")
        s = PlaceOrderSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        order, created = services.place_order(request.user, idempotency_key=key, request=request,
                                              **s.validated_data)
        return Response(CustomerOrderSerializer(order).data,
                        status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)

    @extend_schema(methods=["GET"], responses=ReorderPreviewSerializer)
    @extend_schema(methods=["POST"], request=ReorderQuoteSerializer, responses=ReorderPreviewSerializer)
    @action(detail=True, methods=["get", "post"])
    def reorder(self, request, order_number=None):
        """Review an old order at current prices and add available quantities to the cart."""
        order = self.get_object()
        if request.method == "GET":
            return Response(reorder_service.preview(order))
        serializer = ReorderQuoteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(reorder_service.add_to_cart(order, serializer.validated_data["quote"]))

    @extend_schema(request=CancelSerializer, responses=CustomerOrderSerializer)
    @action(detail=True, methods=["post"])
    def cancel(self, request, order_number=None):
        """Cancel while PENDING or CONFIRMED."""
        s = CancelSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        order = services.close_without_delivery(
            self.get_object().pk, OrderStatus.CANCELLED_BY_CUSTOMER, request.user,
            reason=s.validated_data["reason"], request=request)
        return Response(CustomerOrderSerializer(order).data)


class StaffOrderViewSet(BaseOrderViewSet):
    """All orders (kitchen and dispatch)."""

    permission_classes = [StaffPerm("manage_orders")]

    def get_queryset(self):
        return self.base_queryset()

    def get_serializer_class(self):
        return OrderListSerializer if self.action == "list" else StaffOrderSerializer

    def get_permissions(self):
        if self.action == "assign":
            return [StaffPerm("assign_riders")()]
        return super().get_permissions()

    def _respond(self, pk):
        return Response(StaffOrderSerializer(self.base_queryset().prefetch_related("items", "history__changed_by")
                                             .get(pk=pk)).data)

    def _advance(self, request, new_status):
        s = StaffActionSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        order = services.advance(self.get_object().pk, new_status, request.user, request=request,
                                 **s.validated_data)
        return self._respond(order.pk)

    def _close(self, request, new_status):
        s = StaffCancelSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        order = services.close_without_delivery(self.get_object().pk, new_status, request.user,
                                                request=request, **s.validated_data)
        return self._respond(order.pk)

    @extend_schema(request=StaffActionSerializer, responses=StaffOrderSerializer)
    @action(detail=True, methods=["post"])
    def confirm(self, request, order_number=None):
        """PENDING -> CONFIRMED."""
        return self._advance(request, OrderStatus.CONFIRMED)

    @extend_schema(request=StaffActionSerializer, responses=StaffOrderSerializer)
    @action(detail=True, methods=["post"])
    def prepare(self, request, order_number=None):
        """CONFIRMED -> PREPARING."""
        return self._advance(request, OrderStatus.PREPARING)

    @extend_schema(request=StaffActionSerializer, responses=StaffOrderSerializer)
    @action(detail=True, methods=["post"])
    def ready(self, request, order_number=None):
        """PREPARING -> READY_FOR_PICKUP."""
        return self._advance(request, OrderStatus.READY_FOR_PICKUP)

    @extend_schema(request=StaffCancelSerializer, responses=StaffOrderSerializer)
    @action(detail=True, methods=["post"])
    def reject(self, request, order_number=None):
        """Reject a PENDING order (reason required)."""
        return self._close(request, OrderStatus.REJECTED)

    @extend_schema(request=StaffCancelSerializer, responses=StaffOrderSerializer)
    @action(detail=True, methods=["post"])
    def cancel(self, request, order_number=None):
        """Cancel before pickup. Status records whether a manager or an admin cancelled."""
        new = (OrderStatus.CANCELLED_BY_ADMIN if request.user.role == Role.ADMIN
               else OrderStatus.CANCELLED_BY_RESTAURANT)
        return self._close(request, new)

    @extend_schema(request=AssignRiderSerializer, responses=StaffOrderSerializer)
    @action(detail=True, methods=["post"])
    def assign(self, request, order_number=None):
        """Assign or reassign a rider (before pickup)."""
        s = AssignRiderSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        order = self.get_object()
        assign_rider(order.pk, s.validated_data["rider_id"], request.user, request=request)
        return self._respond(order.pk)


class ChargeViewSet(mixins.ListModelMixin, GenericViewSet):
    """Customer-fault delivery charges. Customers see their own; admins see all and may waive."""

    serializer_class = ChargeSerializer
    filterset_fields = ["status"]

    def get_permissions(self):
        return [IsAdmin()] if self.action == "waive" else super().get_permissions()

    def get_queryset(self):
        qs = CustomerCharge.objects.select_related("source_order")
        if getattr(self, "swagger_fake_view", False):
            return qs.none()
        user = self.request.user
        if user.role == Role.ADMIN:
            return qs
        return qs.filter(customer=user)

    @extend_schema(request=None, responses=ChargeSerializer)
    @action(detail=True, methods=["post"])
    def waive(self, request, pk=None):
        """Forgive an outstanding charge."""
        charge = self.get_object()
        if charge.status != ChargeStatus.OUTSTANDING:
            raise DomainError("Only outstanding charges can be waived.")
        charge.status = ChargeStatus.WAIVED
        charge.save(update_fields=["status", "updated_at"])
        audit(request.user, "charge.waived", charge, request)
        return Response(ChargeSerializer(charge).data)
