from rest_framework import serializers

from apps.common.validators import phone_validator

from .models import User, UserSession


class UserSerializer(serializers.ModelSerializer):
    permissions = serializers.SerializerMethodField()

    def get_permissions(self, user) -> list[str]:
        if user.role != "MANAGER":
            return []
        return sorted(grant.code for grant in user.manager_profile.grants.all())

    class Meta:
        model = User
        fields = ["id", "email", "phone", "full_name", "role", "is_active", "is_email_verified",
                  "is_phone_verified", "date_joined", "permissions"]
        read_only_fields = fields


class RegisterSerializer(serializers.Serializer):
    """Role is decided by the endpoint, never by the client."""

    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, max_length=128, trim_whitespace=False)
    full_name = serializers.CharField(max_length=120)
    phone = serializers.CharField(max_length=16, validators=[phone_validator])


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, max_length=128, trim_whitespace=False)


class ProfileUpdateSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=120, required=False)
    phone = serializers.CharField(max_length=16, validators=[phone_validator], required=False)


class PasswordChangeSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True, trim_whitespace=False)
    new_password = serializers.CharField(write_only=True, max_length=128, trim_whitespace=False)


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.IntegerField()
    token = serializers.CharField(max_length=100)
    new_password = serializers.CharField(write_only=True, max_length=128, trim_whitespace=False)


class EmailVerifySerializer(serializers.Serializer):
    uid = serializers.IntegerField()
    token = serializers.CharField(max_length=100)


class OTPSerializer(serializers.Serializer):
    code = serializers.RegexField(r"^\d{6}$")


class PasswordOnlySerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False)


class SessionSerializer(serializers.ModelSerializer):
    is_current = serializers.SerializerMethodField()

    class Meta:
        model = UserSession
        fields = ["id", "ip_address", "user_agent", "created_at", "is_current"]

    def get_is_current(self, obj) -> bool:
        return obj.session_key == self.context["request"].session.session_key


class MessageSerializer(serializers.Serializer):
    message = serializers.CharField()


class CSRFSerializer(serializers.Serializer):
    csrf_token = serializers.CharField()
