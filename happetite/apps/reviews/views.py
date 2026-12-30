from drf_spectacular.utils import extend_schema
from rest_framework import mixins, status
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.viewsets import GenericViewSet

from apps.audit.services import audit
from apps.common.permissions import IsAdmin, IsCustomer

from . import services
from .models import Review
from .serializers import ReviewCreateSerializer, ReviewSerializer, VisibilitySerializer


class ReviewViewSet(mixins.ListModelMixin, GenericViewSet):
    """Public product reviews; customers review delivered items; admins moderate."""

    serializer_class = ReviewSerializer
    filterset_fields = ["product", "rating"]
    ordering_fields = ["created_at", "rating"]

    def get_permissions(self):
        if self.action == "create":
            return [IsCustomer()]
        if self.action == "moderate":
            return [IsAdmin()]
        return [AllowAny()]

    def get_queryset(self):
        qs = Review.objects.select_related("customer")
        show_hidden = (self.request.query_params.get("include_hidden") == "true"
                       and IsAdmin().has_permission(self.request, self))
        return qs if self.action == "moderate" or show_hidden else qs.filter(is_visible=True)

    @extend_schema(request=ReviewCreateSerializer, responses={201: ReviewSerializer})
    def create(self, request):
        """Review a product from a delivered order (once per order)."""
        s = ReviewCreateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        review = services.create_review(request.user, request=request, **s.validated_data)
        return Response(ReviewSerializer(review).data, status=status.HTTP_201_CREATED)

    @extend_schema(request=VisibilitySerializer, responses=ReviewSerializer)
    @action(detail=True, methods=["post"])
    def moderate(self, request, pk=None):
        """Hide or show a review."""
        s = VisibilitySerializer(data=request.data)
        s.is_valid(raise_exception=True)
        review = self.get_object()
        review.is_visible = s.validated_data["is_visible"]
        review.save(update_fields=["is_visible", "updated_at"])
        audit(request.user, "review.moderated", review, request, visible=review.is_visible)
        return Response(ReviewSerializer(review).data)
