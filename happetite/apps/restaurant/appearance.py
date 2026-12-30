from django.db import transaction
from django.utils.cache import add_never_cache_headers
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.generics import GenericAPIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.accounts.models import Role
from apps.audit.services import audit
from apps.common.permissions import IsStaffRole

from .designs import DESIGN_IDS
from .models import SiteAppearance


class AppearanceSerializer(serializers.Serializer):
    design = serializers.ChoiceField(choices=DESIGN_IDS)


class SiteAppearanceView(GenericAPIView):
    serializer_class = AppearanceSerializer

    def get_permissions(self):
        public_read = self.kwargs["area"] == SiteAppearance.Area.STOREFRONT and self.request.method in ("GET", "HEAD")
        return [AllowAny()] if public_read else [IsStaffRole()]

    def check_area(self, request, area):
        if area not in SiteAppearance.Area.values:
            raise NotFound()
        if area == SiteAppearance.Area.ADMIN and request.user.role != Role.ADMIN:
            raise PermissionDenied()

    @extend_schema(responses=AppearanceSerializer)
    def get(self, request, area):
        self.check_area(request, area)
        design = SiteAppearance.objects.filter(pk=area).values_list("design", flat=True).first()
        response = Response({"design": design or "classic"})
        add_never_cache_headers(response)
        return response

    @extend_schema(request=AppearanceSerializer, responses=AppearanceSerializer)
    @transaction.atomic
    def put(self, request, area):
        self.check_area(request, area)
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        design = serializer.validated_data["design"]
        setting, created = SiteAppearance.objects.select_for_update().get_or_create(pk=area)
        previous = setting.design
        if created or design != previous:
            setting.design = design
            setting.save(update_fields=["design", "updated_at"])
            audit(request.user, "appearance.published", setting, request, area=area, before=previous, after=design)
        return Response({"design": design})
