import django_filters
from django.db.models import Q

from .models import Product


class ProductFilter(django_filters.FilterSet):
    min_price = django_filters.NumberFilter(field_name="price", lookup_expr="gte")
    max_price = django_filters.NumberFilter(field_name="price", lookup_expr="lte")
    available = django_filters.BooleanFilter(method="filter_available", label="Orderable right now")

    class Meta:
        model = Product
        fields = ["category", "is_active", "is_featured", "pairing_role", "spice_level"]

    def filter_available(self, queryset, name, value):
        orderable = Q(is_available=True, is_active=True, inventory__quantity__gt=0)
        return queryset.filter(orderable) if value else queryset.exclude(orderable)
