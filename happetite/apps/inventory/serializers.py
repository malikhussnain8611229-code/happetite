from rest_framework import serializers

from .models import Inventory, StockTransaction


class InventorySerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True)
    is_low = serializers.BooleanField(read_only=True)

    class Meta:
        model = Inventory
        fields = ["product", "product_name", "quantity", "low_stock_threshold", "is_low", "updated_at"]
        read_only_fields = ["product", "quantity", "updated_at"]


class StockTransactionSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True)
    performed_by_email = serializers.EmailField(source="performed_by.email", read_only=True)
    order_number = serializers.CharField(source="order.order_number", read_only=True, default=None)

    class Meta:
        model = StockTransaction
        fields = ["id", "product", "product_name", "transaction_type", "quantity_change", "previous_quantity",
                  "new_quantity", "performed_by", "performed_by_email", "order_number", "note", "created_at"]


class StockQuantitySerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1, max_value=100000)
    note = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")


class StockAdjustSerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=0, max_value=1000000, help_text="Counted stock on hand")
    note = serializers.CharField(max_length=300, help_text="Required for adjustments")
