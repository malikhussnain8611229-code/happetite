from decimal import Decimal
from math import asin, cos, radians, sin, sqrt

from django.db.models import Sum

from .models import ChargeStatus, CustomerCharge


def delivery_fee_for(subtotal, restaurant):
    threshold = restaurant.free_delivery_threshold
    if threshold is not None and subtotal >= threshold:
        return Decimal("0.00")
    return restaurant.delivery_fee


def outstanding_dues(customer):
    return CustomerCharge.objects.filter(customer=customer, status=ChargeStatus.OUTSTANDING).aggregate(
        s=Sum("amount"))["s"] or Decimal("0.00")


def is_in_delivery_area(latitude, longitude, restaurant):
    if restaurant.delivery_radius_km is None:
        return True
    if restaurant.latitude is None or restaurant.longitude is None:
        return False
    kitchen_lat, kitchen_lng, address_lat, address_lng = map(radians, (
        restaurant.latitude, restaurant.longitude, latitude, longitude,
    ))
    a = sin((address_lat - kitchen_lat) / 2) ** 2 + (
        cos(kitchen_lat) * cos(address_lat) * sin((address_lng - kitchen_lng) / 2) ** 2
    )
    distance_km = 2 * 6371.0088 * asin(sqrt(min(1.0, a)))
    return distance_km <= float(restaurant.delivery_radius_km)
