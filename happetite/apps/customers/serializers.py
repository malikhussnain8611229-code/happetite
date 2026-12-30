from rest_framework import serializers

from apps.accounts.serializers import UserSerializer

from .models import Address, CustomerProfile


class CustomerProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = CustomerProfile
        fields = ["user", "date_of_birth"]


class AddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = Address
        fields = ["id", "label", "recipient_name", "phone", "line1", "line2", "city", "instructions",
                  "latitude", "longitude", "is_default", "created_at", "updated_at"]
