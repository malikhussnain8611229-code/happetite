from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.audit.services import audit
from apps.common.crypto import encrypt_text, keyed_hash
from apps.common.exceptions import Conflict, DomainError
from apps.common.validators import clean_document
from apps.deliveries.models import ACTIVE_STATUSES
from apps.notifications.models import NotificationType
from apps.notifications.services import notify, notify_staff
from apps.restaurant.models import Restaurant

from .models import (REQUIRED_DOCUMENTS, ApplicationDocument, ApplicationStatus as S, ApplicationStatusHistory,
                     DocumentType, IdentityVerification, RiderApplication, RiderProfile, VerificationStatus)

DOCUMENT_FIELDS = {t.lower(): t for t in DocumentType.values}


def _open_hiring():
    Restaurant.load()
    restaurant = Restaurant.objects.select_for_update().get(pk=1)
    if not restaurant.rider_openings:
        raise Conflict("Rider applications are currently closed.", code="rider_hiring_closed")
    return restaurant


def _change(application, new_status, actor, reason=""):
    previous = application.status if application.history.exists() else ""
    application.status = new_status
    application.save()
    ApplicationStatusHistory.objects.create(application=application, previous_status=previous,
                                            new_status=new_status, changed_by=actor, reason=reason)
    if actor.pk != application.rider.user_id:
        notify(application.rider.user, "Rider application", f"Status: {S(new_status).label}. {reason}".strip(),
               NotificationType.APPLICATION, {"status": new_status})


def _identity_taken(number_hash, user):
    return IdentityVerification.objects.filter(
        number_hash=number_hash, status=VerificationStatus.VERIFIED).exclude(user=user).exists()


def _add_document(application, doc_type, upload):
    content, content_type = clean_document(upload)
    application.documents.filter(doc_type=doc_type, is_current=True).update(is_current=False)
    ApplicationDocument.objects.create(application=application, doc_type=doc_type, file=content,
                                       content_type=content_type)


@transaction.atomic
def submit_application(user, data, files, request=None):
    """First submission, or resubmission after DOCUMENTS_REQUIRED / REJECTED."""
    rider = RiderProfile.objects.select_for_update().get(user=user)
    application = RiderApplication.objects.filter(rider=rider).first()
    if application and application.status not in (S.DOCUMENTS_REQUIRED, S.REJECTED):
        raise Conflict("Your application is already being processed.")

    if rider.is_public_applicant and (application is None or application.status == S.REJECTED):
        _open_hiring()

    number_hash = keyed_hash(data["cnic"])
    if _identity_taken(number_hash, user):
        audit(user, "identity.duplicate_blocked", user, request)
        raise DomainError("This identity cannot be registered. Contact support.", code="duplicate_identity")

    current = set(application.documents.filter(is_current=True).values_list("doc_type", flat=True)) \
        if application else set()
    missing = REQUIRED_DOCUMENTS - current - {DOCUMENT_FIELDS[k] for k in files}
    if missing:
        raise DomainError(f"Missing documents: {', '.join(sorted(m.lower() for m in missing))}.",
                          code="documents_missing")

    fields = {k: data[k] for k in ("full_name", "phone", "email", "address")}
    if application is None:
        application = RiderApplication.objects.create(rider=rider, submitted_at=timezone.now(), **fields)
    else:
        for key, value in fields.items():
            setattr(application, key, value)
        application.submitted_at = timezone.now()
        application.rejection_reason = application.requested_documents = ""
    for field, upload in files.items():
        _add_document(application, DOCUMENT_FIELDS[field], upload)
    for key in ("vehicle_type", "vehicle_number"):
        if key in data:
            setattr(rider, key, data[key])
    rider.save()

    user.identity_verifications.filter(status=VerificationStatus.PENDING).update(
        status=VerificationStatus.REJECTED, rejection_reason="Superseded by resubmission")
    IdentityVerification.objects.create(user=user, number_hash=number_hash,
                                        number_encrypted=encrypt_text(data["cnic"]), last_four=data["cnic"][-4:])
    _change(application, S.PENDING, user)
    notify(user, "Rider application received",
           "You can follow your application and any document requests from your rider dashboard.",
           NotificationType.APPLICATION, {"application_id": application.id, "status": S.PENDING})
    notify_staff("assign_riders", "Rider application", f"{application.full_name} submitted an application.",
                 NotificationType.APPLICATION, {"application_id": application.id})
    audit(user, "application.submitted", application, request)
    return application


def _lock(application_id):
    return RiderApplication.objects.select_for_update().get(pk=application_id)


def _require(application, *statuses):
    if application.status not in statuses:
        raise Conflict(f"Not possible while the application is {application.status}.", code="invalid_state")


@transaction.atomic
def start_review(application_id, admin, request=None):
    application = _lock(application_id)
    _require(application, S.PENDING)
    _change(application, S.UNDER_REVIEW, admin)
    audit(admin, "application.review_started", application, request)
    return application


@transaction.atomic
def request_documents(application_id, admin, message, request=None):
    application = _lock(application_id)
    _require(application, S.PENDING, S.UNDER_REVIEW)
    application.requested_documents = message
    _change(application, S.DOCUMENTS_REQUIRED, admin, message)
    audit(admin, "application.documents_requested", application, request)
    return application


@transaction.atomic
def review_identity(application_id, admin, approve, reason="", request=None):
    application = _lock(application_id)
    _require(application, S.PENDING, S.UNDER_REVIEW)
    record = application.rider.user.identity_verifications.select_for_update().first()
    if record is None or record.status != VerificationStatus.PENDING:
        raise Conflict("There is no identity awaiting review.")
    if approve:
        if _identity_taken(record.number_hash, record.user):
            raise Conflict("This identity is verified on another account.", code="duplicate_identity")
        record.status = VerificationStatus.VERIFIED
    else:
        if not reason.strip():
            raise DomainError("Give a rejection reason.")
        record.status, record.rejection_reason = VerificationStatus.REJECTED, reason
    record.reviewed_by, record.reviewed_at = admin, timezone.now()
    try:
        record.save()
    except IntegrityError:
        raise Conflict("This identity is verified on another account.", code="duplicate_identity")
    audit(admin, "identity.verified" if approve else "identity.rejected", record, request)
    return record


@transaction.atomic
def approve(application_id, admin, request=None):
    application = _lock(application_id)
    _require(application, S.UNDER_REVIEW, S.PENDING)
    identity = application.rider.user.identity_verifications.first()
    if identity is None or identity.status != VerificationStatus.VERIFIED:
        raise Conflict("Verify the rider's identity first.", code="identity_not_verified")
    current = set(application.documents.filter(is_current=True).values_list("doc_type", flat=True))
    if REQUIRED_DOCUMENTS - current:
        raise Conflict("Required documents are missing.")
    if application.rider.is_public_applicant:
        hiring = _open_hiring()
        hiring.rider_openings -= 1
        hiring.save(update_fields=["rider_openings", "updated_at"])
    RiderProfile.objects.filter(pk=application.rider_id).update(is_approved=True)
    _change(application, S.APPROVED, admin)
    audit(admin, "application.approved", application, request)
    return application


@transaction.atomic
def reject(application_id, admin, reason, request=None):
    application = _lock(application_id)
    _require(application, S.PENDING, S.UNDER_REVIEW, S.DOCUMENTS_REQUIRED)
    application.rejection_reason = reason
    _change(application, S.REJECTED, admin, reason)
    audit(admin, "application.rejected", application, request, reason=reason)
    return application


@transaction.atomic
def suspend(application_id, admin, reason, request=None):
    from apps.deliveries.services import release_rider

    application = _lock(application_id)
    _require(application, S.APPROVED)
    release_rider(application.rider, admin, "Rider suspended")
    RiderProfile.objects.filter(pk=application.rider_id).update(is_approved=False, is_online=False)
    _change(application, S.SUSPENDED, admin, reason)
    audit(admin, "application.suspended", application, request, reason=reason)
    return application


@transaction.atomic
def reinstate(application_id, admin, request=None):
    application = _lock(application_id)
    _require(application, S.SUSPENDED)
    RiderProfile.objects.filter(pk=application.rider_id).update(is_approved=True)
    _change(application, S.APPROVED, admin, "Reinstated")
    audit(admin, "application.reinstated", application, request)
    return application


@transaction.atomic
def set_availability(user, online, request=None):
    rider = RiderProfile.objects.select_for_update().get(user=user)
    if online and not rider.is_approved:
        raise Conflict("Only approved riders can go online.", code="rider_not_approved")
    if not online and rider.deliveries.filter(status__in=ACTIVE_STATUSES).exists():
        raise Conflict("Finish your active delivery first.")
    rider.is_online = online
    rider.save(update_fields=["is_online", "updated_at"])
    audit(user, "rider.online" if online else "rider.offline", rider, request)
    return rider
