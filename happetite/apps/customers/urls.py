from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import AddressViewSet, CustomerProfileView

router = SimpleRouter()
router.register("customer/addresses", AddressViewSet, basename="address")
urlpatterns = [path("customer/profile/", CustomerProfileView.as_view())] + router.urls
