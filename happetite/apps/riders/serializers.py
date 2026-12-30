from rest_framework import serializers

from apps.accounts.serializers import UserSerializer
from apps.common.crypto import decrypt_text
from apps.common.validators import normalise_cnic, phone_validator

from .models import (ApplicationDocument, ApplicationStatusHistory, DocumentType, IdentityVerification,
                     RiderApplication, RiderEarning, RiderProfile, VehicleType)


class RiderOpeningsSerializer(serializers.Serializer):
    openings = serializers.IntegerField(min_value=0, max_value=999)


class RiderProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = RiderProfile
        fields = ["user", "is_approved", "is_online", "vehicle_type", "vehicle_number"]
        read_only_fields = ["is_approved", "is_online"]


class AvailabilitySerializer(serializers.Serializer):
    online = serializers.BooleanField()


class ApplicationSubmitSerializer(serializers.Serializer):
    """multipart/form-data. Document fields: cnic_front, cnic_back, photo (required),
    driving_licence, vehicle_registration, other."""

    full_name = serializers.CharField(max_length=120)
    phone = serializers.CharField(max_length=16, validators=[phone_validator])
    email = serializers.EmailField()
    address = serializers.CharField(max_length=300)
    cnic = serializers.CharField(max_length=15, write_only=True)
    vehicle_type = serializers.ChoiceField(choices=VehicleType.choices, required=False)
    vehicle_number = serializers.CharField(max_length=20, required=False)
    cnic_front = serializers.FileField(required=False, write_only=True)
    cnic_back = serializers.FileField(required=False, write_only=True)
    photo = serializers.FileField(required=False, write_only=True)
    driving_licence = serializers.FileField(required=False, write_only=True)
    vehicle_registration = serializers.FileField(required=False, write_only=True)
    other = serializers.FileField(required=False, write_only=True)

    def validate_cnic(self, value):
        return normalise_cnic(value)


class DocumentUploadSerializer(serializers.Serializer):
    doc_type = serializers.ChoiceField(choices=DocumentType.choices)
    file = serializers.FileField()


class DocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = ApplicationDocument
        fields = ["id", "doc_type", "content_type", "is_current", "created_at"]  # never a URL or path


class ApplicationHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = ApplicationStatusHistory
        fields = ["previous_status", "new_status", "changed_by", "reason", "created_at"]


class ApplicationSerializer(serializers.ModelSerializer):
    documents = DocumentSerializer(many=True, read_only=True)
    history = ApplicationHistorySerializer(many=True, read_only=True)

    class Meta:
        model = RiderApplication
        fields = ["id", "full_name", "phone", "email", "address", "status", "rejection_reason",
                  "requested_documents", "submitted_at", "documents", "history"]


class IdentitySerializer(serializers.ModelSerializer):
    number = serializers.SerializerMethodField()

    class Meta:
        model = IdentityVerification
        fields = ["id", "number", "status", "rejection_reason", "reviewed_by", "reviewed_at", "created_at"]

    def get_number(self, obj) -> str:
        if self.context.get("reveal"):
            return decrypt_text(obj.number_encrypted)
        return f"*********{obj.last_four}"


class AdminApplicationSerializer(ApplicationSerializer):
    rider_id = serializers.IntegerField(source="rider.user_id", read_only=True)
    identity_history = serializers.SerializerMethodField()
    duplicate_warning = serializers.SerializerMethodField()

    class Meta(ApplicationSerializer.Meta):
        fields = ApplicationSerializer.Meta.fields + ["rider_id", "identity_history", "duplicate_warning"]

    def get_identity_history(self, obj) -> list[dict]:
        return IdentitySerializer(obj.rider.user.identity_verifications.all(), many=True,
                                  context=self.context).data

    def get_duplicate_warning(self, obj) -> bool:
        latest = obj.rider.user.identity_verifications.first()
        return bool(latest) and IdentityVerification.objects.filter(
            number_hash=latest.number_hash).exclude(user=obj.rider.user).exists()


class DocumentRequestSerializer(serializers.Serializer):
    message = serializers.CharField(max_length=500)


class ApplicationReasonSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=500)


class IdentityDecisionSerializer(serializers.Serializer):
    approve = serializers.BooleanField()
    reason = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")


class EarningSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source="delivery.order.order_number", read_only=True)

    class Meta:
        model = RiderEarning
        fields = ["id", "order_number", "amount", "created_at"]


class AvailableRiderSerializer(serializers.ModelSerializer):
    rider_id = serializers.IntegerField(source="user_id")
    name = serializers.CharField(source="user.full_name")
    phone = serializers.CharField(source="user.phone")
    active_deliveries = serializers.IntegerField()

    class Meta:
        model = RiderProfile
        fields = ["rider_id", "name", "phone", "vehicle_type", "active_deliveries"]
