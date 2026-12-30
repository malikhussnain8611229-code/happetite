from rest_framework import serializers

from .models import (ACTIVE_STATUSES, ContactAttempt, ContactMethod, ContactOutcome, Delivery, DeliveryAssignment,
                     DeliveryMessage, Disposition, FailedDeliveryReport, FailureReason, FoodCondition,
                     ManagerDecision)


class ContactAttemptSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactAttempt
        fields = ["id", "method", "outcome", "note", "rider", "created_at"]
        read_only_fields = ["rider"]


class ReportSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source="delivery.order.order_number", read_only=True)

    class Meta:
        model = FailedDeliveryReport
        fields = ["id", "delivery", "order_number", "rider", "customer", "reported_by", "reason", "notes",
                  "decision", "decision_notes", "decided_by", "decided_at", "return_confirmed_by",
                  "return_confirmed_at", "food_condition", "disposition", "final_resolution", "created_at"]


class AssignmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = DeliveryAssignment
        fields = ["rider", "assigned_by", "status", "response_reason", "created_at", "responded_at"]


TIMES = ["assigned_at", "accepted_at", "picked_up_at", "on_the_way_at", "arrived_at", "delivered_at",
         "returned_to_base_at", "completed_at"]


class RiderDeliverySerializer(serializers.ModelSerializer):
    """Customer contact details are exposed only while the job is active."""

    order_number = serializers.CharField(source="order.order_number", read_only=True)
    order_status = serializers.CharField(source="order.status", read_only=True)
    amount_to_collect = serializers.DecimalField(source="order.total", max_digits=12, decimal_places=2,
                                                 read_only=True)
    payment_id = serializers.IntegerField(source="order.payment.id", read_only=True)
    payment_status = serializers.CharField(source="order.payment.status", read_only=True)
    customer = serializers.SerializerMethodField()

    class Meta:
        model = Delivery
        fields = ["id", "order_number", "order_status", "status", "amount_to_collect", "payment_id",
                  "payment_status", "customer"] + TIMES

    def get_customer(self, obj) -> dict | None:
        if obj.status not in ACTIVE_STATUSES:
            return None
        o = obj.order
        return {"name": o.recipient_name, "phone": o.recipient_phone, "address": o.address_text,
                "instructions": o.delivery_instructions, "latitude": float(o.latitude),
                "longitude": float(o.longitude),
                "navigation_url": "https://www.google.com/maps/dir/?api=1&destination="
                                  f"{o.latitude},{o.longitude}"}


class StaffDeliverySerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source="order.order_number", read_only=True)
    order_status = serializers.CharField(source="order.status", read_only=True)
    rider_id = serializers.IntegerField(source="rider.user_id", read_only=True, default=None)
    rider_name = serializers.CharField(source="rider.user.full_name", read_only=True, default=None)
    contact_attempts = ContactAttemptSerializer(many=True, read_only=True)
    failure_reports = ReportSerializer(many=True, read_only=True)
    assignments = AssignmentSerializer(many=True, read_only=True)

    class Meta:
        model = Delivery
        fields = ["id", "order_number", "order_status", "status", "rider_id", "rider_name", "contact_attempts",
                  "failure_reports", "assignments"] + TIMES


class ContactCreateSerializer(serializers.Serializer):
    method = serializers.ChoiceField(choices=ContactMethod.choices)
    outcome = serializers.ChoiceField(choices=ContactOutcome.choices)
    note = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")


class CodeSerializer(serializers.Serializer):
    code = serializers.RegexField(r"^\d{6}$")


class RejectSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=300)


class FailSerializer(serializers.Serializer):
    reason = serializers.ChoiceField(
        choices=[c for c in FailureReason.choices if c[0] != FailureReason.RESTAURANT_ABORTED])
    notes = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")


class DecisionSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=[(ManagerDecision.RETRY, "Retry"), (ManagerDecision.RETURN, "Return")])
    notes = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")


class ConfirmReturnSerializer(serializers.Serializer):
    food_condition = serializers.ChoiceField(choices=FoodCondition.choices)
    disposition = serializers.ChoiceField(choices=Disposition.choices)
    resolution = serializers.CharField(max_length=500)


class OverrideSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=300)


class AbortSerializer(serializers.Serializer):
    notes = serializers.CharField(max_length=500)


class DeliveryMessageSerializer(serializers.ModelSerializer):
    sender_role = serializers.CharField(source="sender.role", read_only=True)

    class Meta:
        model = DeliveryMessage
        fields = ["id", "sender_role", "body", "created_at"]


class TrackingSerializer(serializers.Serializer):
    order_number = serializers.CharField()
    order_status = serializers.CharField()
    location = serializers.DictField(allow_null=True)
    eta_seconds = serializers.IntegerField(allow_null=True)
