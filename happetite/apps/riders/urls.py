from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter()
router.register("admin/rider-applications", views.ApplicationAdminViewSet, basename="rider-application")
urlpatterns = [
    path("rider/openings/", views.RiderOpeningsView.as_view()),
    path("rider/profile/", views.RiderProfileView.as_view()),
    path("rider/availability/", views.AvailabilityView.as_view()),
    path("rider/application/", views.ApplicationView.as_view()),
    path("rider/application/documents/", views.ApplicationDocumentUploadView.as_view()),
    path("rider/documents/<int:pk>/", views.DocumentDownloadView.as_view()),
    path("rider/earnings/", views.EarningsView.as_view()),
    path("rider/performance/", views.PerformanceView.as_view()),
    path("staff/riders/hiring-queue/", views.HiringQueueView.as_view()),
    path("staff/riders/available/", views.AvailableRidersView.as_view()),
] + router.urls
