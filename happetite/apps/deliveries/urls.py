from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter()
router.register("rider/deliveries", views.RiderDeliveryViewSet, basename="rider-delivery")
router.register("staff/deliveries", views.StaffDeliveryViewSet, basename="staff-delivery")
urlpatterns = [
    path("orders/<str:order_number>/tracking/", views.OrderTrackingView.as_view()),
    path("orders/<str:order_number>/messages/", views.DeliveryMessageView.as_view()),
    path("staff/failed-deliveries/", views.FailedDeliveryListView.as_view()),
] + router.urls
