from django.urls import path

from . import views

urlpatterns = [
    path("customer/cart/", views.CartView.as_view()),
    path("customer/cart/items/", views.CartItemsView.as_view()),
    path("customer/cart/items/<int:pk>/", views.CartItemView.as_view()),
]
