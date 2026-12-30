from rest_framework import serializers

from apps.accounts.models import User
from apps.accounts.serializers import RegisterSerializer, UserSerializer
from apps.common.validators import phone_validator

from .models import ManagerPermission


class ManagerSerializer(UserSerializer):
    employee_code = serializers.CharField(source="manager_profile.employee_code", read_only=True)

    class Meta(UserSerializer.Meta):
        fields = UserSerializer.Meta.fields + ["employee_code"]
        read_only_fields = fields


class ManagerCreateSerializer(RegisterSerializer):
    employee_code = serializers.CharField(max_length=30, required=False)
    permissions = serializers.MultipleChoiceField(choices=ManagerPermission.choices, required=False)


class StaffUpdateSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=120, required=False)
    phone = serializers.CharField(max_length=16, validators=[phone_validator], required=False)

    def validate_phone(self, value):
        if User.objects.filter(phone=value).exclude(pk=self.context["target"].pk).exists():
            raise serializers.ValidationError("This phone number is already in use.")
        return value


class PermissionsSerializer(serializers.Serializer):
    permissions = serializers.MultipleChoiceField(choices=ManagerPermission.choices)


class ReasonSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")
