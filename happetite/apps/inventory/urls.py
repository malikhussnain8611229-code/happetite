from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import InventoryViewSet, StockTransactionListView

router = SimpleRouter()
router.register("inventory/items", InventoryViewSet, basename="inventory")
urlpatterns = [path("inventory/transactions/", StockTransactionListView.as_view())] + router.urls
