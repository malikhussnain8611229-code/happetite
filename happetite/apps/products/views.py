from django.db.models import Avg, Q
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.viewsets import ModelViewSet

from apps.audit.services import audit
from apps.common.exceptions import DomainError
from apps.common.permissions import ReadOnlyOr, StaffPerm, has_staff_permission

from . import services
from .filters import ProductFilter
from .models import Category, Product
from .serializers import (CategorySerializer, ProductImageSerializer, ProductImageUpdateSerializer,
                          ProductImageUploadSerializer, ProductSerializer)


class CategoryViewSet(ModelViewSet):
    """Categories. DELETE archives."""

    serializer_class = CategorySerializer
    permission_classes = [ReadOnlyOr(StaffPerm("manage_categories"))]
    search_fields = ["name", "name_ur"]
    filterset_fields = ["is_active"]
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        qs = Category.objects.all()
        if not has_staff_permission(self.request.user, "manage_categories"):
            qs = qs.filter(is_active=True, is_archived=False)
        return qs

    def perform_create(self, serializer):
        obj = serializer.save()
        audit(self.request.user, "category.saved", obj, self.request)

    perform_update = perform_create

    def perform_destroy(self, instance):
        if instance.products.filter(is_archived=False).exists():
            raise DomainError("Move or archive this category's products first.")
        instance.is_archived, instance.is_active = True, False
        instance.save()
        audit(self.request.user, "category.archived", instance, self.request)

    @extend_schema(request=None)
    @action(detail=True, methods=["post"])
    def restore(self, request, pk=None):
        """Un-archive a category (still inactive until you activate it)."""
        category = self.get_object()
        if Category.objects.filter(name__iexact=category.name, is_archived=False).exclude(pk=category.pk).exists():
            raise DomainError("Another live category already uses this name.")
        category.is_archived = False
        category.save()
        audit(request.user, "category.restored", category, request)
        return Response(self.get_serializer(category).data)


class ProductViewSet(ModelViewSet):
    """Products. Public reads show only active items; DELETE archives."""

    serializer_class = ProductSerializer
    permission_classes = [ReadOnlyOr(StaffPerm("manage_products"))]
    filterset_class = ProductFilter
    search_fields = ["name", "name_ur", "description", "description_ur", "category__name", "category__name_ur"]
    ordering_fields = ["price", "name", "created_at"]
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        qs = (Product.objects.select_related("category", "inventory").prefetch_related("images")
              .annotate(rating_avg=Avg("reviews__rating", filter=Q(reviews__is_visible=True)))
              .order_by("name", "id"))
        if not has_staff_permission(self.request.user, "manage_products"):
            qs = qs.filter(is_active=True, is_archived=False, category__is_active=True,
                           category__is_archived=False)
        return qs

    def perform_create(self, serializer):
        services.create_product(serializer, self.request)

    def perform_update(self, serializer):
        if serializer.instance.is_archived:
            raise DomainError("Restore the product before editing it.")
        services.update_product(serializer, self.request)

    def perform_destroy(self, instance):
        instance.is_archived, instance.is_active = True, False
        instance.save()
        audit(self.request.user, "product.archived", instance, self.request)

    @extend_schema(request=None)
    @action(detail=True, methods=["post"])
    def restore(self, request, pk=None):
        """Un-archive a product (it stays inactive until you activate it)."""
        product = self.get_object()
        if product.category.is_archived:
            raise DomainError("Its category is archived.")
        product.is_archived = False
        product.save()
        audit(request.user, "product.restored", product, request)
        return Response(self.get_serializer(product).data)

    @extend_schema(request={"multipart/form-data": ProductImageUploadSerializer},
                   responses={201: ProductImageSerializer})
    @action(detail=True, methods=["post"], parser_classes=[MultiPartParser])
    def images(self, request, pk=None):
        """Upload a JPEG/PNG/WEBP image (5 MB max; re-encoded on the server)."""
        s = ProductImageUploadSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        image = services.add_image(self.get_object(), s.validated_data, request)
        return Response(ProductImageSerializer(image, context=self.get_serializer_context()).data,
                        status=status.HTTP_201_CREATED)

    @extend_schema(request=ProductImageUpdateSerializer, responses=ProductImageSerializer, methods=["PATCH"])
    @extend_schema(request=None, responses={204: None}, methods=["DELETE"])
    @action(detail=True, methods=["patch", "delete"], url_path=r"images/(?P<image_id>\d+)")
    def image_detail(self, request, pk=None, image_id=None):
        """Edit (alt text, primary) or delete a product image."""
        image = get_object_or_404(self.get_object().images, pk=image_id)
        if request.method == "DELETE":
            services.delete_image(image, request)
            return Response(status=status.HTTP_204_NO_CONTENT)
        s = ProductImageUpdateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        image = services.update_image(image, s.validated_data, request)
        return Response(ProductImageSerializer(image, context=self.get_serializer_context()).data)
