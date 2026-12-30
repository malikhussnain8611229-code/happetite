from rest_framework import serializers

from .models import (Complaint, ComplaintAttachment, ComplaintCategory, ComplaintHistory, ComplaintMessage,
                     ComplaintStatus)


class AttachmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = ComplaintAttachment
        fields = ["id", "content_type", "created_at"]


class ComplaintMessageSerializer(serializers.ModelSerializer):
    author_role = serializers.CharField(source="author.role", read_only=True)

    class Meta:
        model = ComplaintMessage
        fields = ["id", "author_role", "body", "is_internal", "created_at"]


class ComplaintHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = ComplaintHistory
        fields = ["previous_status", "new_status", "note", "created_at"]


class ComplaintCreateSerializer(serializers.Serializer):
    category = serializers.ChoiceField(choices=ComplaintCategory.choices)
    description = serializers.CharField(max_length=3000)
    order_number = serializers.CharField(max_length=24, required=False, allow_blank=True, default="")
    images = serializers.ListField(child=serializers.FileField(), required=False, max_length=3, default=list)


class ComplaintSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source="order.order_number", read_only=True, default=None)
    attachments = AttachmentSerializer(many=True, read_only=True)
    messages = serializers.SerializerMethodField()
    history = ComplaintHistorySerializer(many=True, read_only=True)
    assigned_manager_id = serializers.IntegerField(source="assigned_manager.user_id", read_only=True, default=None)

    class Meta:
        model = Complaint
        fields = ["id", "order_number", "customer", "category", "description", "status", "assigned_manager_id",
                  "resolution_notes", "resolved_at", "created_at", "updated_at", "attachments", "messages",
                  "history"]

    def get_messages(self, obj) -> list[dict]:
        rows = obj.messages.all()
        if self.context["request"].user.role == "CUSTOMER":
            rows = [m for m in rows if not m.is_internal]
        return ComplaintMessageSerializer(rows, many=True).data

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if self.context["request"].user.role == "CUSTOMER":
            data.pop("history")
            data.pop("assigned_manager_id")
        return data


class ComplaintReplySerializer(serializers.Serializer):
    body = serializers.CharField(max_length=2000)
    is_internal = serializers.BooleanField(required=False, default=False)


class StatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=ComplaintStatus.choices)
    resolution_notes = serializers.CharField(max_length=3000, required=False, allow_blank=True, default="")


class AssignManagerSerializer(serializers.Serializer):
    manager_id = serializers.IntegerField(min_value=1)
