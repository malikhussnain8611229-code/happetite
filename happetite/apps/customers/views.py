from drf_spectacular.utils import extend_schema
from rest_framework.generics import RetrieveUpdateAPIView
from rest_framework.viewsets import ModelViewSet

from apps.common.permissions import IsCustomer

from . import services
from .models import Address
from .serializers import AddressSerializer, CustomerProfileSerializer


class CustomerProfileView(RetrieveUpdateAPIView):
    """Your customer profile."""

    permission_classes = [IsCustomer]
    serializer_class = CustomerProfileSerializer
    http_method_names = ["get", "patch"]

    def get_object(self):
        return self.request.user.customer_profile


@extend_schema(tags=["customers"])
class AddressViewSet(ModelViewSet):
    """Your delivery addresses (soft-deleted)."""

    permission_classes = [IsCustomer]
    serializer_class = AddressSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Address.objects.none()
        return Address.objects.filter(customer=self.request.user, is_deleted=False)

    def perform_create(self, serializer):
        services.save_address(serializer, self.request.user, self.request)

    perform_update = perform_create

    def perform_destroy(self, instance):
        services.delete_address(instance, self.request)
