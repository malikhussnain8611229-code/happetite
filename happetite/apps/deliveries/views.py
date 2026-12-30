from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.generics import GenericAPIView, ListAPIView
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.viewsets import GenericViewSet

from apps.accounts.models import Role
from apps.common.permissions import IsRider, StaffPerm, has_staff_permission
from apps.orders.models import Order

from . import services, tracking
from .models import ACTIVE_STATUSES, CUSTOMER_VISIBLE_STATUSES, Delivery, DeliveryStatus, FailedDeliveryReport
from .routing import estimate_seconds
from .serializers import (AbortSerializer, CodeSerializer, ConfirmReturnSerializer, ContactAttemptSerializer,
                          ContactCreateSerializer, DecisionSerializer, FailSerializer, DeliveryMessageSerializer,
                          OverrideSerializer, RejectSerializer, ReportSerializer, RiderDeliverySerializer,
                          StaffDeliverySerializer, TrackingSerializer)


class DeliveryBase(mixins.ListModelMixin, mixins.RetrieveModelMixin, GenericViewSet):
    filterset_fields = ["status"]
    search_fields = ["order__order_number"]
    ordering_fields = ["created_at"]

    def validated(self, serializer_class):
        s = serializer_class(data=self.request.data)
        s.is_valid(raise_exception=True)
        return s.validated_data

    def refreshed(self):
        return Response(self.get_serializer(self.get_queryset().get(pk=self.kwargs["pk"])).data)

    def run(self, func, serializer_class=None):
        data = self.validated(serializer_class) if serializer_class else {}
        func(self.get_object().pk, self.request.user, request=self.request, **data)
        return self.refreshed()


class RiderDeliveryViewSet(DeliveryBase):
    """Your assigned deliveries and history."""

    permission_classes = [IsRider]
    serializer_class = RiderDeliverySerializer
    throttle_scope = "location"  # used only by the `location` action's ScopedRateThrottle

    def get_queryset(self):
        qs = Delivery.objects.select_related("order__payment", "rider__user")
        if getattr(self, "swagger_fake_view", False):
            return qs.none()
        qs = qs.filter(rider__user=self.request.user)
        if self.action != "list":
            return qs
        scope = self.request.query_params.get("scope")
        if scope == "history":
            return qs.filter(status__in=[DeliveryStatus.DELIVERED, DeliveryStatus.RETURNED, DeliveryStatus.CANCELLED])
        if scope == "active":
            return qs.exclude(status__in=[DeliveryStatus.DELIVERED, DeliveryStatus.RETURNED, DeliveryStatus.CANCELLED])
        return qs

    @extend_schema(request=None)
    @action(detail=True, methods=["post"])
    def accept(self, request, pk=None):
        """Accept the assignment."""
        return self.run(services.accept)

    @extend_schema(request=RejectSerializer, responses={200: None})
    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        """Decline before accepting; the order returns to the dispatch queue."""
        services.reject(self.get_object().pk, request.user, request=request, **self.validated(RejectSerializer))
        return Response({"message": "Assignment rejected."})

    @extend_schema(request=None)
    @action(detail=True, methods=["post"], url_path="pick-up")
    def pick_up(self, request, pk=None):
        """Collect the food."""
        return self.run(services.pick_up)

    @extend_schema(request=None)
    @action(detail=True, methods=["post"])
    def start(self, request, pk=None):
        """Leave for the customer (ON_THE_WAY)."""
        return self.run(services.start_trip)

    @extend_schema(request=None)
    @action(detail=True, methods=["post"])
    def arrive(self, request, pk=None):
        """Mark arrival at the address."""
        return self.run(services.arrive)

    @extend_schema(request=ContactCreateSerializer, responses={201: ContactAttemptSerializer})
    @action(detail=True, methods=["post"], url_path="contact-attempts")
    def contact_attempts(self, request, pk=None):
        """Log a call/SMS/doorbell attempt."""
        attempt = services.record_contact(self.get_object().pk, request.user,
                                          **self.validated(ContactCreateSerializer))
        return Response(ContactAttemptSerializer(attempt).data, status=status.HTTP_201_CREATED)

    @extend_schema(request=CodeSerializer)
    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        """Confirm delivery with the customer's 6-digit code."""
        return self.run(services.complete, CodeSerializer)

    @extend_schema(request=FailSerializer, responses={201: ReportSerializer})
    @action(detail=True, methods=["post"])
    def fail(self, request, pk=None):
        """Report a failed delivery (evidence rules apply)."""
        report = services.report_failure(self.get_object().pk, request.user, request=request,
                                         **self.validated(FailSerializer))
        return Response(ReportSerializer(report).data, status=status.HTTP_201_CREATED)

    @extend_schema(request=None)
    @action(detail=True, methods=["post"], url_path="start-return")
    def start_return(self, request, pk=None):
        """Head back (after a refusal, or when the review window has passed)."""
        return self.run(services.rider_start_return)

    @extend_schema(request=None)
    @action(detail=True, methods=["post"])
    def returned(self, request, pk=None):
        """Confirm you are back at the restaurant with the food."""
        return self.run(services.rider_returned)

    @extend_schema(request=tracking.LocationSerializer, responses={200: dict})
    @action(detail=True, methods=["post"], throttle_classes=[ScopedRateThrottle])
    def location(self, request, pk=None):
        """HTTP fallback for sharing GPS when the WebSocket is down."""
        result = tracking.record_location(request.user, self.get_object().pk, request.data)
        return Response({"stored": result is not None})


class StaffDeliveryViewSet(DeliveryBase):
    """All deliveries; `active` lists live ones with the rider's latest position."""

    serializer_class = StaffDeliverySerializer
    queryset = Delivery.objects.select_related("order", "rider__user").prefetch_related(
        "contact_attempts", "failure_reports__delivery__order", "assignments")

    def get_permissions(self):
        code = "view_tracking" if self.action == "active" else "manage_orders"
        return [StaffPerm(code)()]

    @extend_schema(responses={200: dict})
    @action(detail=False)
    def active(self, request):
        """Live map data for all active deliveries and riders."""
        rows = self.get_queryset().filter(status__in=ACTIVE_STATUSES)
        return Response([{
            "delivery_id": d.id, "order_number": d.order.order_number, "status": d.status,
            "rider_id": d.rider.user_id if d.rider else None,
            "destination": {"latitude": float(d.order.latitude), "longitude": float(d.order.longitude)},
            "location": tracking.latest_location(d),
        } for d in rows])

    @extend_schema(request=DecisionSerializer)
    @action(detail=True, methods=["post"])
    def decide(self, request, pk=None):
        """Review a failed delivery: RETRY or RETURN."""
        return self.run(services.decide, DecisionSerializer)

    @extend_schema(request=ConfirmReturnSerializer)
    @action(detail=True, methods=["post"], url_path="confirm-return")
    def confirm_return(self, request, pk=None):
        """Receive returned food; record condition and disposition."""
        return self.run(services.confirm_return, ConfirmReturnSerializer)

    @extend_schema(request=OverrideSerializer)
    @action(detail=True, methods=["post"], url_path="override-complete")
    def override_complete(self, request, pk=None):
        """Confirm delivery without the code (audited)."""
        return self.run(services.override_complete, OverrideSerializer)

    @extend_schema(request=AbortSerializer)
    @action(detail=True, methods=["post"])
    def abort(self, request, pk=None):
        """Stop a picked-up delivery and recall the rider."""
        return self.run(services.abort, AbortSerializer)


class FailedDeliveryListView(ListAPIView):
    """Failed delivery reports."""

    permission_classes = [StaffPerm("manage_orders")]
    serializer_class = ReportSerializer
    queryset = FailedDeliveryReport.objects.select_related("delivery__order")
    filterset_fields = ["reason", "decision", "rider", "customer"]


class OrderTrackingView(GenericAPIView):
    serializer_class = TrackingSerializer

    def get(self, request, order_number):
        """Order status, plus rider position and ETA when you are allowed to see them."""
        user = request.user
        orders = Order.objects.select_related("delivery__rider__user")
        if user.role == Role.CUSTOMER:
            orders = orders.filter(customer=user)
        elif not has_staff_permission(user, "view_tracking"):
            raise PermissionDenied()
        order = get_object_or_404(orders, order_number=order_number)
        delivery = getattr(order, "delivery", None)
        location = eta = None
        if delivery and tracking.tracking_access(user, delivery):
            location = tracking.latest_location(delivery)
            if location and delivery.status in CUSTOMER_VISIBLE_STATUSES and not location["is_stale"]:
                eta = estimate_seconds(location["latitude"], location["longitude"],
                                       order.latitude, order.longitude)
        return Response({"order_number": order.order_number, "order_status": order.status,
                         "location": location, "eta_seconds": eta})


class DeliveryMessageView(GenericAPIView):
    """Chat between the customer and the assigned rider; staff may read."""

    serializer_class = DeliveryMessageSerializer
    queryset = Delivery.objects.none()  # for schema generation
    pagination_class = None

    def _delivery(self):
        user = self.request.user
        qs = Delivery.objects.select_related("order__customer", "rider__user")
        if user.role == Role.CUSTOMER:
            qs = qs.filter(order__customer=user)
        elif user.role == Role.RIDER:
            qs = qs.filter(rider__user=user, rider__is_approved=True, status__in=ACTIVE_STATUSES)
        elif not has_staff_permission(user, "manage_orders"):
            raise PermissionDenied()
        return get_object_or_404(qs, order__order_number=self.kwargs["order_number"])

    @extend_schema(responses=DeliveryMessageSerializer(many=True))
    def get(self, request, order_number):
        """Conversation for an order."""
        messages = self._delivery().messages.select_related("sender")
        if request.user.role == Role.RIDER:  # a replacement rider never sees the previous rider's chat
            delivery = self._delivery()
            messages = messages.filter(created_at__gte=delivery.assigned_at)
        return Response(DeliveryMessageSerializer(messages, many=True).data)

    @extend_schema(responses={201: DeliveryMessageSerializer})
    def post(self, request, order_number):
        """Send a message (customer or rider, while the delivery is active)."""
        if request.user.role not in (Role.CUSTOMER, Role.RIDER):
            raise PermissionDenied()
        s = self.get_serializer(data=request.data)
        s.is_valid(raise_exception=True)
        message = services.send_message(self._delivery(), request.user, s.validated_data["body"])
        return Response(DeliveryMessageSerializer(message).data, status=status.HTTP_201_CREATED)
