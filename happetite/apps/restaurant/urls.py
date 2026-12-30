from django.urls import path

from .appearance import SiteAppearanceView
from .views import DeliveryAreaView, RestaurantSettingsView, RestaurantView

urlpatterns = [
    path("restaurant/appearance/<str:area>/", SiteAppearanceView.as_view()),
    path("restaurant/", RestaurantView.as_view()),
    path("restaurant/delivery-area/", DeliveryAreaView.as_view()),
    path("restaurant/settings/", RestaurantSettingsView.as_view()),
]
