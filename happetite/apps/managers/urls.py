from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter()
router.register("admin/accounts", views.AccountDirectoryViewSet, basename="admin-account-directory")
router.register("admin/customers", views.CustomerAdminViewSet, basename="admin-customer")
router.register("admin/managers", views.ManagerAdminViewSet, basename="admin-manager")
router.register("admin/riders", views.RiderAdminViewSet, basename="admin-rider")
router.register("admin/admins", views.AdminAccountViewSet, basename="admin-admin")
urlpatterns = router.urls
