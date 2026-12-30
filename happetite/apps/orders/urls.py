from rest_framework.routers import SimpleRouter

from .views import ChargeViewSet, CustomerOrderViewSet, StaffOrderViewSet

router = SimpleRouter()
router.register("orders", CustomerOrderViewSet, basename="order")
router.register("staff/orders", StaffOrderViewSet, basename="staff-order")
router.register("charges", ChargeViewSet, basename="charge")
urlpatterns = router.urls
