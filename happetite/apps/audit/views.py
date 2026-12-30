from rest_framework.generics import ListAPIView

from apps.common.permissions import IsAdmin

from .models import AuditLog
from .serializers import AuditLogSerializer


class AuditLogListView(ListAPIView):
    """List audit entries (filter by actor, action, object)."""

    permission_classes = [IsAdmin]
    serializer_class = AuditLogSerializer
    queryset = AuditLog.objects.select_related("actor")
    filterset_fields = ["actor", "action", "object_type", "object_id"]
    search_fields = ["action", "actor__email"]
    ordering_fields = ["created_at"]
