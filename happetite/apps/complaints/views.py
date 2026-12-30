from django.db.models import Q
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, status
from rest_framework.decorators import action
from rest_framework.parsers import JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.viewsets import GenericViewSet

from apps.accounts.models import Role
from apps.common.permissions import IsCustomer, IsStaffRole, StaffPerm, has_staff_permission
from apps.common.storage import private_file_response

from . import services
from .models import Complaint
from .serializers import (AssignManagerSerializer, ComplaintCreateSerializer, ComplaintSerializer, ComplaintMessageSerializer,
                          ComplaintReplySerializer, StatusSerializer)


class ComplaintViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, GenericViewSet):
    """Customers: own complaints. Managers: unassigned or assigned to them. Admins: all."""

    serializer_class = ComplaintSerializer
    parser_classes = [JSONParser, MultiPartParser]  # multipart for optional images
    filterset_fields = ["status", "category"]
    search_fields = ["description", "order__order_number"]
    ordering_fields = ["created_at", "updated_at"]

    def get_permissions(self):
        if self.action == "create":
            return [IsCustomer()]
        if self.action in ("set_status", "assign"):
            return [StaffPerm("manage_complaints")()]
        return super().get_permissions()

    def get_queryset(self):
        qs = (Complaint.objects.select_related("order", "assigned_manager__user", "customer")
              .prefetch_related("attachments", "messages__author", "history"))
        if getattr(self, "swagger_fake_view", False):
            return qs.none()
        user = self.request.user
        if user.role == Role.CUSTOMER:
            return qs.filter(customer=user)
        if user.role == Role.ADMIN:
            return qs
        if has_staff_permission(user, "manage_complaints"):
            return qs.filter(Q(assigned_manager__isnull=True) | Q(assigned_manager__user=user))
        return qs.none()

    def _respond(self, pk, code=200):
        complaint = Complaint.objects.select_related("order", "assigned_manager").get(pk=pk)
        return Response(self.get_serializer(complaint).data, status=code)

    def _validated(self, serializer_class):
        s = serializer_class(data=self.request.data)
        s.is_valid(raise_exception=True)
        return s.validated_data

    @extend_schema(request={"multipart/form-data": ComplaintCreateSerializer},
                   responses={201: ComplaintSerializer})
    def create(self, request):
        """Submit a complaint with up to 3 optional images."""
        complaint = services.create_complaint(request.user, request=request,
                                              **self._validated(ComplaintCreateSerializer))
        return self._respond(complaint.pk, status.HTTP_201_CREATED)

    @extend_schema(request=ComplaintReplySerializer, responses={201: ComplaintMessageSerializer})
    @action(detail=True, methods=["post"])
    def messages(self, request, pk=None):
        """Reply (staff may mark a note as internal)."""
        complaint = self.get_object()  # enforces visibility
        if request.user.role == Role.RIDER:
            self.permission_denied(request)
        data = self._validated(ComplaintReplySerializer)
        message = services.add_message(complaint.pk, request.user, data["body"], data["is_internal"], request)
        return Response(ComplaintMessageSerializer(message).data, status=status.HTTP_201_CREATED)

    @extend_schema(request=StatusSerializer)
    @action(detail=True, methods=["post"], url_path="status")
    def set_status(self, request, pk=None):
        """Move through the complaint workflow."""
        complaint = services.change_status(self.get_object().pk, request.user, request=request,
                                           **self._validated(StatusSerializer))
        return self._respond(complaint.pk)

    @extend_schema(request=AssignManagerSerializer)
    @action(detail=True, methods=["post"])
    def assign(self, request, pk=None):
        """Assign to a manager."""
        complaint = services.assign(self.get_object().pk, request.user, request=request,
                                    **self._validated(AssignManagerSerializer))
        return self._respond(complaint.pk)

    @extend_schema(responses={(200, "application/octet-stream"): bytes})
    @action(detail=True, url_path=r"attachments/(?P<attachment_id>\d+)")
    def attachment(self, request, pk=None, attachment_id=None):
        """Download an attachment you are allowed to see."""
        item = get_object_or_404(self.get_object().attachments, pk=attachment_id)
        return private_file_response(item.image, item.content_type)
