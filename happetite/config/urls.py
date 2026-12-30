from django.conf import settings
from django.conf.urls.static import static
from django.http import JsonResponse
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView


def health(_request):
    return JsonResponse({"success": True, "data": {"status": "ok"}})


api = [
    path("", include("apps.accounts.urls")),
    path("", include("apps.managers.urls")),
    path("", include("apps.customers.urls")),
    path("", include("apps.riders.urls")),
    path("", include("apps.restaurant.urls")),
    path("", include("apps.products.urls")),
    path("", include("apps.inventory.urls")),
    path("", include("apps.carts.urls")),
    path("", include("apps.orders.urls")),
    path("", include("apps.deliveries.urls")),
    path("", include("apps.payments.urls")),
    path("", include("apps.complaints.urls")),
    path("", include("apps.notifications.urls")),
    path("", include("apps.announcements.urls")),
    path("", include("apps.reviews.urls")),
    path("", include("apps.audit.urls")),
    path("", include("apps.reports.urls")),
]

urlpatterns = [
    path("health/", health),
    path("api/v1/", include(api)),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger"),
]

if settings.DEBUG:  # production: the web server serves public media (never private_media)
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
