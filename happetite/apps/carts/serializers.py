from rest_framework import serializers

from .models import MAX_ITEM_QUANTITY

Money = lambda: serializers.DecimalField(max_digits=12, decimal_places=2)  # noqa: E731


class CartLineSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    product = serializers.IntegerField()
    name = serializers.CharField()
    quantity = serializers.IntegerField()
    unit_price = Money()
    line_total = Money()
    problem = serializers.CharField(allow_null=True)
    price_changed = serializers.BooleanField()


class CartSerializer(serializers.Serializer):
    items = CartLineSerializer(many=True)
    subtotal = Money()
    delivery_fee = Money()
    previous_dues = Money()
    total = Money()
    currency = serializers.CharField()
    can_checkout = serializers.BooleanField()


class AddItemSerializer(serializers.Serializer):
    product = serializers.IntegerField(min_value=1)
    quantity = serializers.IntegerField(min_value=1, max_value=MAX_ITEM_QUANTITY, default=1)


class UpdateItemSerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1, max_value=MAX_ITEM_QUANTITY)
