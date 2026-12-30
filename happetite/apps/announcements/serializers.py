from rest_framework import serializers

from apps.accounts.models import Role
from apps.notifications.models import NotificationType

from .models import Announcement, Audience


class AnnouncementSerializer(serializers.ModelSerializer):
    class Meta:
        model = Announcement
        fields = ["id", "title", "body", "audience", "publish_at", "expires_at", "is_active", "created_by",
                  "created_at"]
        read_only_fields = ["created_by"]

    def validate(self, attrs):
        start = attrs.get("publish_at", getattr(self.instance, "publish_at", None))
        end = attrs.get("expires_at", getattr(self.instance, "expires_at", None))
        if start and end and end <= start:
            raise serializers.ValidationError({"expires_at": "Must be after publish_at."})
        user = self.context["request"].user
        audience = attrs.get("audience", getattr(self.instance, "audience", Audience.ALL))
        if user.role == Role.MANAGER and audience not in (Audience.CUSTOMERS, Audience.RIDERS):
            raise serializers.ValidationError({"audience": "Managers can address customers or riders only."})
        return attrs


class SendNotificationSerializer(serializers.Serializer):
    recipient_ids = serializers.ListField(child=serializers.IntegerField(), min_length=1, max_length=500)
    title = serializers.CharField(max_length=150)
    message = serializers.CharField(max_length=1000)
    notification_type = serializers.ChoiceField(choices=NotificationType.choices,
                                                default=NotificationType.ANNOUNCEMENT)
