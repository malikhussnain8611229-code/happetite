from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.generics import GenericAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.viewsets import ModelViewSet

from apps.accounts.models import Role, User
from apps.audit.services import audit
from apps.common.exceptions import DomainError
from apps.common.permissions import IsAdmin, StaffPerm, has_staff_permission
from apps.notifications.services import notify_many

from . import services
from .models import Announcement
from .serializers import AnnouncementSerializer, SendNotificationSerializer


class AnnouncementViewSet(ModelViewSet):
    """Everyone sees announcements addressed to them; admins and permitted managers publish."""

    serializer_class = AnnouncementSerializer
    filterset_fields = ["audience", "is_active"]
    search_fields = ["title", "body"]
    http_method_names = ["get", "post", "patch", "delete"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [IsAuthenticated()]
        return [StaffPerm("manage_announcements")()]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Announcement.objects.none()
        user = self.request.user
        if self.action in ("list", "retrieve"):
            if user.role == Role.ADMIN:
                return Announcement.objects.all()
            visible = services.visible_to(user.role)
            if has_staff_permission(user, "manage_announcements"):
                return (visible | Announcement.objects.filter(created_by=user)).distinct()
            return visible
        if user.role == Role.ADMIN:
            return Announcement.objects.all()
        return Announcement.objects.filter(created_by=user)  # managers edit only their own

    def perform_create(self, serializer):
        item = serializer.save(created_by=self.request.user)
        services.dispatch_if_due(item.pk)
        audit(self.request.user, "announcement.created", item, self.request)

    def perform_update(self, serializer):
        item = serializer.save()
        services.dispatch_if_due(item.pk)
        audit(self.request.user, "announcement.updated", item, self.request)

    def perform_destroy(self, instance):
        instance.is_active = False
        instance.save(update_fields=["is_active", "updated_at"])
        audit(self.request.user, "announcement.withdrawn", instance, self.request)


class SendNotificationView(GenericAPIView):
    permission_classes = [IsAdmin]
    serializer_class = SendNotificationSerializer

    @extend_schema(responses={201: dict})
    def post(self, request):
        """Admin: send a direct notification to chosen users."""
        s = self.get_serializer(data=request.data)
        s.is_valid(raise_exception=True)
        data = dict(s.validated_data)
        ids = set(data.pop("recipient_ids"))
        users = list(User.objects.filter(pk__in=ids, is_active=True))
        if len(users) != len(ids):
            raise DomainError("Some recipients do not exist or are inactive.")
        notify_many(users, **data)
        audit(request.user, "notification.sent", None, request, recipients=sorted(ids))
        return Response({"sent": len(users)}, status=status.HTTP_201_CREATED)
