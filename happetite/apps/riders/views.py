from django.db import transaction
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, serializers, status
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound
from rest_framework.parsers import MultiPartParser
from rest_framework.generics import GenericAPIView, ListAPIView, RetrieveUpdateAPIView
from rest_framework.response import Response
from rest_framework.viewsets import GenericViewSet

from apps.accounts.models import Role
from apps.audit.services import audit
from apps.common.exceptions import Conflict
from apps.common.permissions import IsAdmin, IsRider, ReadOnlyOr, StaffPerm
from apps.common.storage import private_file_response
from apps.deliveries.models import ACTIVE_STATUSES
from apps.restaurant.models import Restaurant

from . import reporting, services
from .models import ApplicationDocument, ApplicationStatus, RiderApplication, RiderEarning, RiderProfile
from .serializers import (AdminApplicationSerializer, ApplicationSerializer, ApplicationSubmitSerializer,
                          AvailabilitySerializer, AvailableRiderSerializer, DocumentUploadSerializer,
                          EarningSerializer, IdentityDecisionSerializer, IdentitySerializer, DocumentRequestSerializer,
                          ApplicationReasonSerializer, RiderOpeningsSerializer, RiderProfileSerializer)


class RiderOpeningsView(GenericAPIView):
    """Public hiring availability. Admins and managers with assign_riders update the number."""

    permission_classes = [ReadOnlyOr(StaffPerm("assign_riders"))]
    serializer_class = RiderOpeningsSerializer

    def get(self, request):
        return Response({"openings": Restaurant.load().rider_openings})

    @transaction.atomic
    def patch(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        Restaurant.load()
        restaurant = Restaurant.objects.select_for_update().get(pk=1)
        restaurant.rider_openings = serializer.validated_data["openings"]
        restaurant.save(update_fields=["rider_openings", "updated_at"])
        audit(request.user, "rider.openings_set", restaurant, request, openings=restaurant.rider_openings)
        return Response(serializer.data)


class HiringQueueSerializer(serializers.Serializer):
    pending = serializers.IntegerField()
    under_review = serializers.IntegerField()
    documents_required = serializers.IntegerField()


class HiringQueueView(GenericAPIView):
    """Application counts for staff scheduling without exposing applicants' details."""

    permission_classes = [StaffPerm("assign_riders")]
    serializer_class = HiringQueueSerializer

    def get(self, request):
        counts = RiderApplication.objects.aggregate(
            pending=Count("pk", filter=Q(status=ApplicationStatus.PENDING)),
            under_review=Count("pk", filter=Q(status=ApplicationStatus.UNDER_REVIEW)),
            documents_required=Count("pk", filter=Q(status=ApplicationStatus.DOCUMENTS_REQUIRED)),
        )
        return Response(counts)


class RiderProfileView(RetrieveUpdateAPIView):
    """Your rider profile."""

    permission_classes = [IsRider]
    serializer_class = RiderProfileSerializer
    http_method_names = ["get", "patch"]

    def get_object(self):
        return self.request.user.rider_profile


class AvailabilityView(GenericAPIView):
    permission_classes = [IsRider]
    serializer_class = AvailabilitySerializer

    @extend_schema(responses=RiderProfileSerializer)
    def post(self, request):
        """Go online or offline."""
        s = self.get_serializer(data=request.data)
        s.is_valid(raise_exception=True)
        rider = services.set_availability(request.user, s.validated_data["online"], request)
        return Response(RiderProfileSerializer(rider).data)


class ApplicationView(GenericAPIView):
    parser_classes = [MultiPartParser]
    permission_classes = [IsRider]
    serializer_class = ApplicationSerializer

    def get(self, request):
        """Your application, its status and history."""
        application = RiderApplication.objects.filter(rider__user=request.user).first()
        if not application:
            raise NotFound("You have not applied yet.")
        return Response(ApplicationSerializer(application).data)

    @extend_schema(request={"multipart/form-data": ApplicationSubmitSerializer},
                   responses={201: ApplicationSerializer})
    def post(self, request):
        """Submit or resubmit your application with documents."""
        s = ApplicationSubmitSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        data = dict(s.validated_data)
        files = {k: data.pop(k) for k in list(data) if k in services.DOCUMENT_FIELDS}
        application = services.submit_application(request.user, data, files, request)
        return Response(ApplicationSerializer(application).data, status=status.HTTP_201_CREATED)


class EarningsView(ListAPIView):
    """Your earnings (flat fee per completed or returned delivery)."""

    permission_classes = [IsRider]
    serializer_class = EarningSerializer

    def get_queryset(self):
        qs = RiderEarning.objects.select_related("delivery__order")
        if getattr(self, "swagger_fake_view", False):
            return qs.none()
        return qs.filter(rider__user=self.request.user)


class PerformanceView(GenericAPIView):
    permission_classes = [IsRider]
    serializer_class = RiderProfileSerializer

    @extend_schema(responses={200: dict})
    def get(self, request):
        """Your delivery performance."""
        return Response(reporting.performance(request.user.rider_profile))


class AvailableRidersView(ListAPIView):
    """Approved, online riders with spare capacity."""

    permission_classes = [StaffPerm("assign_riders")]
    serializer_class = AvailableRiderSerializer
    filter_backends = []

    def get_queryset(self):
        limit = 1 if getattr(self, "swagger_fake_view", False) else \
            Restaurant.load().max_active_deliveries_per_rider
        return (RiderProfile.objects.filter(is_approved=True, is_online=True, user__is_active=True)
                .select_related("user")
                .annotate(active_deliveries=Count("deliveries", filter=Q(deliveries__status__in=ACTIVE_STATUSES)))
                .filter(active_deliveries__lt=limit).order_by("active_deliveries", "user__full_name"))


class ApplicationAdminViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, GenericViewSet):
    """Review rider applications (admin only)."""

    permission_classes = [IsAdmin]
    serializer_class = AdminApplicationSerializer
    queryset = RiderApplication.objects.select_related("rider__user").prefetch_related("documents", "history")
    filterset_fields = ["status"]
    search_fields = ["full_name", "email", "phone"]
    ordering_fields = ["submitted_at"]

    def _respond(self):
        return Response(self.get_serializer(self.get_queryset().get(pk=self.kwargs["pk"])).data)

    def _run(self, request, func, serializer_class=None):
        data = {}
        if serializer_class:
            s = serializer_class(data=request.data)
            s.is_valid(raise_exception=True)
            data = s.validated_data
        func(self.get_object().pk, request.user, request=request, **data)
        return self._respond()

    @extend_schema(request=None)
    @action(detail=True, methods=["post"], url_path="start-review")
    def start_review(self, request, pk=None):
        """PENDING -> UNDER_REVIEW."""
        return self._run(request, services.start_review)

    @extend_schema(request=DocumentRequestSerializer)
    @action(detail=True, methods=["post"], url_path="request-documents")
    def request_documents(self, request, pk=None):
        """Ask the applicant for more documents."""
        return self._run(request, services.request_documents, DocumentRequestSerializer)

    @extend_schema(request=IdentityDecisionSerializer)
    @action(detail=True, methods=["post"], url_path="verify-identity")
    def verify_identity(self, request, pk=None):
        """Approve or reject the CNIC."""
        return self._run(request, services.review_identity, IdentityDecisionSerializer)

    @extend_schema(request=None)
    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        """Approve (identity must be verified)."""
        return self._run(request, services.approve)

    @extend_schema(request=ApplicationReasonSerializer)
    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        """Reject with a reason."""
        return self._run(request, services.reject, ApplicationReasonSerializer)

    @extend_schema(request=ApplicationReasonSerializer)
    @action(detail=True, methods=["post"])
    def suspend(self, request, pk=None):
        """Suspend an approved rider."""
        return self._run(request, services.suspend, ApplicationReasonSerializer)

    @extend_schema(request=None)
    @action(detail=True, methods=["post"])
    def reinstate(self, request, pk=None):
        """Lift a suspension."""
        return self._run(request, services.reinstate)

    @extend_schema(responses=IdentitySerializer(many=True))
    @action(detail=True, pagination_class=None, filter_backends=[])
    def identity(self, request, pk=None):
        """Full CNIC numbers (every access is audited)."""
        application = self.get_object()
        audit(request.user, "identity.viewed", application, request)
        records = application.rider.user.identity_verifications.all()
        return Response(IdentitySerializer(records, many=True, context={"reveal": True}).data)


class ApplicationDocumentUploadView(GenericAPIView):
    parser_classes = [MultiPartParser]
    permission_classes = [IsRider]
    serializer_class = DocumentUploadSerializer

    @extend_schema(request={"multipart/form-data": DocumentUploadSerializer},
                   responses={201: ApplicationSerializer})
    def post(self, request):
        """Add or replace one document while the application is open."""
        s = self.get_serializer(data=request.data)
        s.is_valid(raise_exception=True)
        application = get_object_or_404(RiderApplication, rider__user=request.user)
        if application.status not in (ApplicationStatus.PENDING, ApplicationStatus.DOCUMENTS_REQUIRED):
            raise Conflict("Documents cannot be changed at this stage.")
        services._add_document(application, s.validated_data["doc_type"], s.validated_data["file"])
        audit(request.user, "application.document_uploaded", application, request)
        return Response(ApplicationSerializer(application).data, status=status.HTTP_201_CREATED)


class DocumentDownloadView(GenericAPIView):
    """Decrypt and stream a document to an admin or its owner."""

    serializer_class = DocumentUploadSerializer

    @extend_schema(responses={(200, "application/octet-stream"): bytes})
    def get(self, request, pk):
        """Download one identity document."""
        documents = ApplicationDocument.objects.all()
        if request.user.role != Role.ADMIN:
            documents = documents.filter(application__rider__user=request.user)
        document = get_object_or_404(documents, pk=pk)
        audit(request.user, "identity.document_downloaded", document, request)
        return private_file_response(document.file, document.content_type)
