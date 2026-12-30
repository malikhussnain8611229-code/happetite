from decimal import Decimal

from rest_framework import serializers

from .models import Payment, PaymentAdjustment, PaymentHistory


class PaymentHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = PaymentHistory
        fields = ["previous_status", "new_status", "amount", "changed_by", "note", "created_at"]


class AdjustmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = PaymentAdjustment
        fields = ["adjustment_type", "amount", "reason", "created_by", "created_at"]


class PaymentSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source="order.order_number", read_only=True)

    class Meta:
        model = Payment
        fields = ["id", "order_number", "method", "status", "amount_due", "amount_collected", "amount_refunded",
                  "collected_at", "verified_at", "created_at"]


class StaffPaymentSerializer(PaymentSerializer):
    history = PaymentHistorySerializer(many=True, read_only=True)
    adjustments = AdjustmentSerializer(many=True, read_only=True)

    class Meta(PaymentSerializer.Meta):
        fields = PaymentSerializer.Meta.fields + ["collected_by", "verified_by", "history", "adjustments"]


def money(**kwargs):
    return serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0.00"), **kwargs)


class CollectSerializer(serializers.Serializer):
    amount = money()
    note = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")


class VerifySerializer(serializers.Serializer):
    amount_received = money()
    note = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")


class RefundSerializer(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0.01"))
    reason = serializers.CharField(max_length=300)
