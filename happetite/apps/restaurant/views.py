from drf_spectacular.utils import extend_schema
from rest_framework.generics import GenericAPIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.audit.services import audit
from apps.common.permissions import IsAdmin
from apps.orders.pricing import is_in_delivery_area

from .models import Restaurant
from .serializers import DeliveryAreaSerializer, DeliveryPinSerializer, PublicRestaurantSerializer, RestaurantSettingsSerializer


class RestaurantView(GenericAPIView):
    serializer_class = PublicRestaurantSerializer
    permission_classes = [AllowAny]

    def get(self, request):
        """Public information about the restaurant."""
        return Response(PublicRestaurantSerializer(Restaurant.load()).data)


class RestaurantSettingsView(GenericAPIView):
    serializer_class = RestaurantSettingsSerializer
    permission_classes = [IsAdmin]

    def get(self, request):
        """All system settings."""
        return Response(self.get_serializer(Restaurant.load()).data)

    @extend_schema(request=RestaurantSettingsSerializer)
    def patch(self, request):
        """Change system settings."""
        s = self.get_serializer(Restaurant.load(), data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        s.save()
        audit(request.user, "restaurant.updated", s.instance, request, changes=dict(request.data))
        return Response(s.data)


class DeliveryAreaView(GenericAPIView):
    permission_classes = [AllowAny]
    serializer_class = DeliveryPinSerializer

    @extend_schema(responses=DeliveryAreaSerializer)
    def post(self, request):
        """Check a pin before checkout without saving an address."""
        pin = self.get_serializer(data=request.data)
        pin.is_valid(raise_exception=True)
        restaurant = Restaurant.load()
        return Response({
            "in_area": is_in_delivery_area(restaurant=restaurant, **pin.validated_data),
            "radius_configured": restaurant.delivery_radius_km is not None,
            "accepting_orders": restaurant.is_accepting_orders,
        })
