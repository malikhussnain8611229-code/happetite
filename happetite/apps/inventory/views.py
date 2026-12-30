from django.db.models import F
from drf_spectacular.utils import extend_schema
from rest_framework import mixins
from rest_framework.decorators import action
from rest_framework.generics import ListAPIView
from rest_framework.response import Response
from rest_framework.viewsets import GenericViewSet

from apps.common.permissions import StaffPerm
from apps.common.views import paginated

from . import services
from .models import Inventory, StockTransaction, StockTransactionType
from .serializers import (InventorySerializer, StockAdjustSerializer, StockQuantitySerializer,
                          StockTransactionSerializer)

Perm = StaffPerm("manage_inventory")


class InventoryViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin, GenericViewSet):
    """Stock levels, looked up by product id. PATCH changes only the low-stock threshold."""

    permission_classes = [Perm]
    serializer_class = InventorySerializer
    queryset = Inventory.objects.select_related("product")
    lookup_field = "product_id"
    search_fields = ["product__name"]
    ordering_fields = ["quantity", "product__name"]
    http_method_names = ["get", "post", "patch"]

    def _move(self, request, operation, serializer_class):
        s = serializer_class(data=request.data)
        s.is_valid(raise_exception=True)
        entry = services.manual_movement(self.get_object().product_id, operation, user=request.user,
                                         request=request, **s.validated_data)
        return Response(StockTransactionSerializer(entry).data)

    @extend_schema(request=StockQuantitySerializer, responses=StockTransactionSerializer)
    @action(detail=True, methods=["post"])
    def add(self, request, product_id=None):
        """Receive stock."""
        return self._move(request, StockTransactionType.ADD, StockQuantitySerializer)

    @extend_schema(request=StockQuantitySerializer, responses=StockTransactionSerializer)
    @action(detail=True, methods=["post"])
    def reduce(self, request, product_id=None):
        """Remove stock (waste, damage)."""
        return self._move(request, StockTransactionType.REDUCE, StockQuantitySerializer)

    @extend_schema(request=StockAdjustSerializer, responses=StockTransactionSerializer)
    @action(detail=True, methods=["post"])
    def adjust(self, request, product_id=None):
        """Set stock to a physically counted quantity."""
        return self._move(request, StockTransactionType.ADJUST, StockAdjustSerializer)

    @action(detail=False, url_path="low-stock")
    def low_stock(self, request):
        """Products at or below their threshold."""
        qs = self.get_queryset().filter(quantity__lte=F("low_stock_threshold"), product__is_archived=False)
        return paginated(self, qs, InventorySerializer)


class StockTransactionListView(ListAPIView):
    """Stock movement ledger."""

    permission_classes = [Perm]
    serializer_class = StockTransactionSerializer
    queryset = StockTransaction.objects.select_related("product", "performed_by", "order")
    filterset_fields = ["product", "transaction_type", "performed_by"]
    ordering_fields = ["created_at"]
