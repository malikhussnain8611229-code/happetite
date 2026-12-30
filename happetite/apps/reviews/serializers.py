from rest_framework import serializers

from .models import Review


class ReviewSerializer(serializers.ModelSerializer):
    customer_name = serializers.SerializerMethodField()

    class Meta:
        model = Review
        fields = ["id", "product", "customer_name", "is_visible", "rating", "comment", "created_at"]

    def get_customer_name(self, obj) -> str:
        return (obj.customer.full_name.split() or ["Customer"])[0]


class ReviewCreateSerializer(serializers.Serializer):
    order_number = serializers.CharField(max_length=24)
    product = serializers.IntegerField(min_value=1)
    rating = serializers.IntegerField(min_value=1, max_value=5)
    comment = serializers.CharField(max_length=1000, required=False, allow_blank=True, default="")


class VisibilitySerializer(serializers.Serializer):
    is_visible = serializers.BooleanField()
