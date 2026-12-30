from django.db.models import Avg
from rest_framework import serializers

from .models import Category, Product, ProductImage


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "name", "name_ur", "description", "is_active", "is_archived", "sort_order"]
        read_only_fields = ["is_archived"]

    def validate_name(self, value):
        clash = Category.objects.filter(name__iexact=value, is_archived=False)
        if self.instance:
            clash = clash.exclude(pk=self.instance.pk)
        if clash.exists():
            raise serializers.ValidationError("A category with this name already exists.")
        return value


class ProductImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = ["id", "image", "alt_text", "is_primary"]


class ProductImageUploadSerializer(serializers.Serializer):
    image = serializers.FileField()
    alt_text = serializers.CharField(max_length=150, required=False, default="")
    is_primary = serializers.BooleanField(required=False, default=False)


class ProductImageUpdateSerializer(serializers.Serializer):
    alt_text = serializers.CharField(max_length=150, required=False, allow_blank=True)
    is_primary = serializers.BooleanField(required=False)


class ProductSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    images = ProductImageSerializer(many=True, read_only=True)
    in_stock = serializers.SerializerMethodField()
    average_rating = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = ["id", "name", "description", "price", "category", "category_name", "images",
                  "name_ur", "description_ur", "spice_level", "serving_size", "ingredients", "allergens",
                  "pairing_role", "is_featured", "preparation_minutes", "is_available", "is_active", "is_archived", "in_stock",
                  "average_rating", "created_at", "updated_at"]
        read_only_fields = ["is_archived"]

    def validate_category(self, category):
        if category.is_archived:
            raise serializers.ValidationError("This category is archived.")
        return category

    def get_in_stock(self, obj) -> bool:
        inventory = getattr(obj, "inventory", None)
        return bool(inventory and inventory.quantity > 0)

    def get_average_rating(self, obj) -> float | None:
        value = getattr(obj, "rating_avg", None)
        if not hasattr(obj, "rating_avg"):
            value = obj.reviews.filter(is_visible=True).aggregate(a=Avg("rating"))["a"]
        return round(float(value), 2) if value is not None else None
