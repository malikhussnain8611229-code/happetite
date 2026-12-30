from rest_framework import serializers

from apps.deliveries.models import ACTIVE_STATUSES

from .models import CustomerCharge, Order, OrderItem, OrderStatusHistory


class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = ["product", "product_name", "unit_price", "quantity", "line_total"]


class PlaceOrderSerializer(serializers.Serializer):
    """Prices and totals are never accepted; `expected_total` only guards against surprise changes."""

    address_id = serializers.IntegerField(min_value=1)
    note = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")
    expected_total = serializers.DecimalField(max_digits=12, decimal_places=2, required=False)
    expected_items = serializers.DictField(child=serializers.IntegerField(min_value=1), required=False)


class OrderListSerializer(serializers.ModelSerializer):
    payment_status = serializers.CharField(source="payment.status", read_only=True)

    class Meta:
        model = Order
        fields = ["order_number", "status", "total", "payment_status", "created_at"]


class CustomerHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderStatusHistory
        fields = ["previous_status", "new_status", "created_at"]


class StaffHistorySerializer(serializers.ModelSerializer):
    changed_by_email = serializers.EmailField(source="changed_by.email", read_only=True)

    class Meta:
        model = OrderStatusHistory
        fields = ["previous_status", "new_status", "changed_by", "changed_by_email", "reason", "notes",
                  "created_at"]


class OrderBaseSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    payment_status = serializers.CharField(source="payment.status", read_only=True)

    class Meta:
        model = Order
        fields = ["order_number", "status", "items", "subtotal", "delivery_fee", "previous_dues", "total",
                  "payment_status", "recipient_name", "recipient_phone", "address_text",
                  "delivery_instructions", "latitude", "longitude", "customer_note", "preparation_minutes",
                  "created_at", "updated_at"]


class CustomerOrderSerializer(OrderBaseSerializer):
    history = CustomerHistorySerializer(many=True, read_only=True)
    delivery_code = serializers.CharField(read_only=True, help_text="Give this to the rider on receipt")
    rider = serializers.SerializerMethodField()

    class Meta(OrderBaseSerializer.Meta):
        fields = OrderBaseSerializer.Meta.fields + ["history", "delivery_code", "rider"]

    def get_rider(self, order) -> dict | None:
        delivery = getattr(order, "delivery", None)
        if not delivery or not delivery.rider or delivery.status not in ACTIVE_STATUSES:
            return None
        user = delivery.rider.user
        return {"name": user.full_name, "phone": user.phone, "vehicle": delivery.rider.vehicle_type}


class StaffOrderSerializer(OrderBaseSerializer):
    history = StaffHistorySerializer(many=True, read_only=True)
    customer_email = serializers.EmailField(source="customer.email", read_only=True)
    delivery_id = serializers.IntegerField(source="delivery.id", read_only=True, default=None)

    class Meta(OrderBaseSerializer.Meta):
        fields = OrderBaseSerializer.Meta.fields + ["customer", "customer_email", "delivery_id", "history"]


class CancelSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=300)


class StaffActionSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")
    notes = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")


class StaffCancelSerializer(StaffActionSerializer):
    reason = serializers.CharField(max_length=300)


class AssignRiderSerializer(serializers.Serializer):
    rider_id = serializers.IntegerField(min_value=1, help_text="User id of an approved, online rider")


class ChargeSerializer(serializers.ModelSerializer):
    source_order_number = serializers.CharField(source="source_order.order_number", read_only=True)

    class Meta:
        model = CustomerCharge
        fields = ["id", "customer", "source_order_number", "amount", "status", "created_at"]


class ReorderQuoteSerializer(serializers.Serializer):
    quote = serializers.RegexField(regex=r"^[a-f0-9]{64}$")


class ReorderItemSerializer(serializers.Serializer):
    product = serializers.IntegerField()
    name = serializers.CharField()
    quantity = serializers.IntegerField()
    in_cart = serializers.IntegerField()
    add_quantity = serializers.IntegerField()
    old_price = serializers.CharField()
    current_price = serializers.CharField(allow_null=True)
    problem = serializers.CharField(allow_null=True)


class ReorderPreviewSerializer(ReorderQuoteSerializer):
    items = ReorderItemSerializer(many=True)
