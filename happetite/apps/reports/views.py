from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.generics import GenericAPIView
from rest_framework.response import Response

from apps.common.permissions import IsAdmin, IsStaffRole, StaffPerm

from . import services


class RangeSerializer(serializers.Serializer):
    start = serializers.DateField(required=False)
    end = serializers.DateField(required=False)

    def validate(self, attrs):
        if attrs.get("start") and attrs.get("end") and attrs["start"] > attrs["end"]:
            raise serializers.ValidationError("start must not be after end.")
        return attrs


class SalesQuerySerializer(RangeSerializer):
    period = serializers.ChoiceField(choices=list(services.PERIODS), default="daily")


class ReportView(GenericAPIView):
    permission_classes = [StaffPerm("view_reports")]
    serializer_class = RangeSerializer
    pagination_class = None
    filter_backends = []

    def params(self):
        s = self.get_serializer(data=self.request.query_params)
        s.is_valid(raise_exception=True)
        return s.validated_data


ranged = extend_schema(parameters=[RangeSerializer], responses={200: dict})


class SummaryView(ReportView):
    permission_classes = [IsAdmin]

    @ranged
    def get(self, request):
        """User totals, order totals and delivered sales."""
        return Response(services.summary(**self.params()))


class SalesView(ReportView):
    serializer_class = SalesQuerySerializer

    @extend_schema(parameters=[SalesQuerySerializer], responses={200: dict})
    def get(self, request):
        """Daily, weekly or monthly sales."""
        return Response(services.sales(**self.params()))


class ProductPerformanceView(ReportView):
    @ranged
    def get(self, request):
        """Units and revenue per product."""
        return Response(services.product_performance(**self.params()))


class LowStockView(ReportView):
    @extend_schema(responses={200: dict})
    def get(self, request):
        """Products at or below threshold."""
        return Response(services.low_stock())


class InventoryReportView(ReportView):
    @ranged
    def get(self, request):
        """Stock movements by product and type."""
        return Response(services.inventory_movements(**self.params()))


class RiderPerformanceView(ReportView):
    @extend_schema(responses={200: dict})
    def get(self, request):
        """Per-rider performance."""
        return Response(services.rider_performance())


class FailedDeliveryReportView(ReportView):
    @ranged
    def get(self, request):
        """Failed deliveries by reason and food disposition."""
        return Response(services.failed_deliveries(**self.params()))


class ComplaintReportView(ReportView):
    @ranged
    def get(self, request):
        """Complaints by status and category."""
        return Response(services.complaints(**self.params()))


class ReconciliationView(ReportView):
    permission_classes = [StaffPerm("manage_payments")]

    @ranged
    def get(self, request):
        """Cash due, collected, verified and still held by riders."""
        return Response(services.reconciliation(**self.params()))


class OperationsView(ReportView):

    permission_classes = [IsStaffRole]

    @extend_schema(responses={200: dict})
    def get(self, request):
        """Dashboard totals for the current staff member's grants."""
        return Response(services.operations(request.user))


class CustomersView(ReportView):
    @ranged
    def get(self, request):
        """Aggregate customer and repeat-order activity."""
        return Response(services.customer_activity(**self.params()))


class OrdersReportView(ReportView):
    @ranged
    def get(self, request):
        """Order counts by status for the selected dates."""
        summary = services.summary(**self.params())
        return Response({key: summary[key] for key in ("total_orders", "orders_by_status")})
