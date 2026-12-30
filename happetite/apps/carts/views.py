from django.db import transaction
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.generics import GenericAPIView
from rest_framework.response import Response

from apps.common.permissions import IsCustomer

from . import services
from .models import CartItem
from .serializers import AddItemSerializer, CartSerializer, UpdateItemSerializer


class CartBase(GenericAPIView):
    permission_classes = [IsCustomer]
    serializer_class = CartSerializer

    def cart_response(self, code=200):
        return Response(CartSerializer(services.summarise(self.request.user)).data, status=code)


class CartView(CartBase):
    def get(self, request):
        """Your cart with live prices, fees and problems."""
        return self.cart_response()

    @extend_schema(responses=CartSerializer)
    @transaction.atomic
    def delete(self, request):
        """Empty the cart."""
        services.get_cart(request.user, lock=True).items.all().delete()
        return self.cart_response()


class CartItemsView(CartBase):
    @extend_schema(request=AddItemSerializer, responses={201: CartSerializer})
    def post(self, request):
        """Add a product (quantities accumulate; one line per product)."""
        s = AddItemSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        services.set_item(request.user, s.validated_data["product"], s.validated_data["quantity"], increment=True)
        return self.cart_response(status.HTTP_201_CREATED)


class CartItemView(CartBase):
    def _item(self, pk):
        return get_object_or_404(CartItem, pk=pk, cart__customer=self.request.user)

    @extend_schema(request=UpdateItemSerializer, responses=CartSerializer)
    def patch(self, request, pk):
        """Set a line's quantity."""
        item = self._item(pk)
        s = UpdateItemSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        services.set_item(request.user, item.product_id, s.validated_data["quantity"])
        return self.cart_response()

    @extend_schema(responses=CartSerializer)
    def delete(self, request, pk):
        """Remove a line."""
        self._item(pk).delete()
        return self.cart_response()
