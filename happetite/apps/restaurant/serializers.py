from rest_framework import serializers

from .models import Restaurant


class PublicRestaurantSerializer(serializers.ModelSerializer):
    class Meta:
        model = Restaurant
        fields = ["name", "description", "opening_time", "closing_time", "phone", "email", "address", "latitude", "longitude", "currency", "delivery_fee",
                  "free_delivery_threshold", "minimum_order_amount", "delivery_radius_km", "is_accepting_orders"]


class RestaurantSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = Restaurant
        exclude = ["id", "created_at", "updated_at"]

    def validate(self, attrs):
        def value(name):
            return attrs.get(name, getattr(self.instance, name, None))

        latitude, longitude = value("latitude"), value("longitude")
        if (latitude is None) != (longitude is None):
            raise serializers.ValidationError("Enter both kitchen coordinates or leave both blank.")
        if latitude is not None and (abs(latitude) > 90 or abs(longitude) > 180):
            raise serializers.ValidationError("Kitchen coordinates are outside their valid ranges.")
        if value("delivery_radius_km") is not None and latitude is None:
            raise serializers.ValidationError("Set the kitchen coordinates before enabling a delivery radius.")
        return attrs


class DeliveryPinSerializer(serializers.Serializer):
    latitude = serializers.DecimalField(max_digits=9, decimal_places=6, min_value=-90, max_value=90)
    longitude = serializers.DecimalField(max_digits=9, decimal_places=6, min_value=-180, max_value=180)


class DeliveryAreaSerializer(serializers.Serializer):
    in_area = serializers.BooleanField()
    radius_configured = serializers.BooleanField()
    accepting_orders = serializers.BooleanField()
