from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import AnnouncementViewSet, SendNotificationView

router = SimpleRouter()
router.register("announcements", AnnouncementViewSet, basename="announcement")
urlpatterns = [path("admin/notifications/send/", SendNotificationView.as_view())] + router.urls
