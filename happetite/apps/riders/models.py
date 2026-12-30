from django.conf import settings
from django.db import models

from apps.common.models import TimeStampedModel
from apps.common.storage import private_storage


class ApplicationStatus(models.TextChoices):
    PENDING = "PENDING"
    UNDER_REVIEW = "UNDER_REVIEW"
    DOCUMENTS_REQUIRED = "DOCUMENTS_REQUIRED"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    SUSPENDED = "SUSPENDED"


class VehicleType(models.TextChoices):
    MOTORCYCLE = "MOTORCYCLE"
    BICYCLE = "BICYCLE"
    CAR = "CAR"


class RiderProfile(TimeStampedModel):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="rider_profile")
    is_public_applicant = models.BooleanField(default=False)
    is_approved = models.BooleanField(default=False, db_index=True)
    is_online = models.BooleanField(default=False, db_index=True)
    vehicle_type = models.CharField(max_length=12, choices=VehicleType.choices, default=VehicleType.MOTORCYCLE)
    vehicle_number = models.CharField(max_length=20, blank=True)


class RiderApplication(TimeStampedModel):
    rider = models.OneToOneField(RiderProfile, on_delete=models.PROTECT, related_name="application")
    full_name = models.CharField(max_length=120)
    phone = models.CharField(max_length=16)
    email = models.EmailField()
    address = models.CharField(max_length=300)
    status = models.CharField(
        max_length=20, choices=ApplicationStatus.choices, default=ApplicationStatus.PENDING, db_index=True)
    rejection_reason = models.CharField(max_length=500, blank=True)
    requested_documents = models.CharField(max_length=500, blank=True)
    submitted_at = models.DateTimeField()

    class Meta:
        ordering = ["-submitted_at"]


class DocumentType(models.TextChoices):
    CNIC_FRONT = "CNIC_FRONT"
    CNIC_BACK = "CNIC_BACK"
    DRIVING_LICENCE = "DRIVING_LICENCE"
    PHOTO = "PHOTO"
    VEHICLE_REGISTRATION = "VEHICLE_REGISTRATION"
    OTHER = "OTHER"


REQUIRED_DOCUMENTS = {DocumentType.CNIC_FRONT, DocumentType.CNIC_BACK, DocumentType.PHOTO}


class ApplicationDocument(TimeStampedModel):
    application = models.ForeignKey(RiderApplication, on_delete=models.PROTECT, related_name="documents")
    doc_type = models.CharField(max_length=24, choices=DocumentType.choices)
    file = models.FileField(storage=private_storage, upload_to="identity/%Y/%m/")
    content_type = models.CharField(max_length=40)
    is_current = models.BooleanField(default=True)

    class Meta:
        ordering = ["-created_at"]


class ApplicationStatusHistory(models.Model):
    application = models.ForeignKey(RiderApplication, on_delete=models.PROTECT, related_name="history")
    previous_status = models.CharField(max_length=20, blank=True)
    new_status = models.CharField(max_length=20, choices=ApplicationStatus.choices)
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    reason = models.CharField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]


class VerificationStatus(models.TextChoices):
    PENDING = "PENDING"
    VERIFIED = "VERIFIED"
    REJECTED = "REJECTED"


class IdentityVerification(TimeStampedModel):
    """CNIC number is encrypted; a keyed hash supports duplicate detection."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT,
                             related_name="identity_verifications")
    number_encrypted = models.TextField()
    number_hash = models.CharField(max_length=64, db_index=True)
    last_four = models.CharField(max_length=4)
    status = models.CharField(max_length=10, choices=VerificationStatus.choices, default=VerificationStatus.PENDING)
    rejection_reason = models.CharField(max_length=500, blank=True)
    reviewed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT,
                                    related_name="+")
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(fields=["number_hash"], condition=models.Q(status="VERIFIED"),
                                    name="unique_verified_identity"),
        ]


class RiderEarning(models.Model):
    rider = models.ForeignKey(RiderProfile, on_delete=models.PROTECT, related_name="earnings")
    delivery = models.OneToOneField("deliveries.Delivery", on_delete=models.PROTECT, related_name="earning")
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
