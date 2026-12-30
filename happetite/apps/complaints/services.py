from django.db import transaction
from django.utils import timezone

from apps.accounts.models import Role, User
from apps.audit.services import audit
from apps.common.exceptions import Conflict, DomainError
from apps.common.validators import clean_image
from apps.notifications.models import NotificationType
from apps.notifications.services import notify, notify_staff

from .models import Complaint, ComplaintAttachment, ComplaintHistory, ComplaintMessage, ComplaintStatus as S

MAX_ATTACHMENTS = 3
TRANSITIONS = {
    S.OPEN: {S.UNDER_REVIEW, S.WAITING_FOR_CUSTOMER, S.RESOLVED, S.REJECTED},
    S.UNDER_REVIEW: {S.WAITING_FOR_CUSTOMER, S.RESOLVED, S.REJECTED},
    S.WAITING_FOR_CUSTOMER: {S.UNDER_REVIEW, S.RESOLVED, S.REJECTED},
    S.RESOLVED: {S.CLOSED, S.UNDER_REVIEW},
    S.REJECTED: {S.CLOSED, S.UNDER_REVIEW},
    S.CLOSED: set(),
}


def _history(complaint, previous, new, actor, note=""):
    ComplaintHistory.objects.create(complaint=complaint, previous_status=previous, new_status=new,
                                    changed_by=actor, note=note[:500])


@transaction.atomic
def create_complaint(customer, category, description, order_number="", images=(), request=None):
    order = None
    if order_number:
        order = customer.orders.filter(order_number=order_number).first()
        if order is None:
            raise DomainError("Unknown order.")
    if len(images) > MAX_ATTACHMENTS:
        raise DomainError(f"At most {MAX_ATTACHMENTS} images are allowed.")
    complaint = Complaint.objects.create(customer=customer, order=order, category=category,
                                         description=description)
    for upload in images:
        content, content_type = clean_image(upload)
        ComplaintAttachment.objects.create(complaint=complaint, image=content, content_type=content_type)
    _history(complaint, "", S.OPEN, customer)
    notify_staff("manage_complaints", "New complaint", f"#{complaint.pk}: {complaint.get_category_display()}",
                 NotificationType.COMPLAINT, {"complaint_id": complaint.pk})
    audit(customer, "complaint.created", complaint, request)
    return complaint


def _move(complaint, new_status, actor, note=""):
    previous = complaint.status
    if new_status not in TRANSITIONS[previous]:
        raise Conflict(f"Cannot change a complaint from {previous} to {new_status}.", code="invalid_transition")
    complaint.status = new_status
    complaint.resolved_at = timezone.now() if new_status in (S.RESOLVED, S.REJECTED) else complaint.resolved_at
    complaint.save()
    _history(complaint, previous, new_status, actor, note)


def _lock(pk):
    return Complaint.objects.select_for_update().get(pk=pk)


@transaction.atomic
def add_message(complaint_id, author, body, internal=False, request=None):
    complaint = _lock(complaint_id)
    if complaint.status == S.CLOSED:
        raise Conflict("The complaint is closed.")
    is_customer = author.role == Role.CUSTOMER
    message = ComplaintMessage.objects.create(complaint=complaint, author=author, body=body,
                                              is_internal=internal and not is_customer)
    data = {"complaint_id": complaint.pk}
    if is_customer:
        if complaint.status == S.WAITING_FOR_CUSTOMER:
            _move(complaint, S.UNDER_REVIEW, author, "Customer replied")
        if complaint.assigned_manager:
            notify(complaint.assigned_manager.user, "Complaint reply", f"#{complaint.pk}",
                   NotificationType.COMPLAINT, data)
        else:
            notify_staff("manage_complaints", "Complaint reply", f"#{complaint.pk}",
                         NotificationType.COMPLAINT, data)
    else:
        if complaint.status == S.OPEN:
            _move(complaint, S.UNDER_REVIEW, author, "Staff responded")
        if not message.is_internal:
            notify(complaint.customer, "Reply to your complaint", body[:200], NotificationType.COMPLAINT, data)
    audit(author, "complaint.message", complaint, request, internal=message.is_internal)
    return message


@transaction.atomic
def change_status(complaint_id, actor, status, resolution_notes="", request=None):
    complaint = _lock(complaint_id)
    if status in (S.RESOLVED, S.REJECTED) and not resolution_notes.strip():
        raise DomainError("Resolution notes are required.")
    if resolution_notes:
        complaint.resolution_notes = resolution_notes
    _move(complaint, status, actor, resolution_notes)
    notify(complaint.customer, "Complaint update", f"#{complaint.pk} is now {S(status).label}.",
           NotificationType.COMPLAINT, {"complaint_id": complaint.pk})
    audit(actor, "complaint.status", complaint, request, status=status)
    return complaint


@transaction.atomic
def assign(complaint_id, actor, manager_id, request=None):
    """Admins assign to anyone; managers may only claim for themselves."""
    complaint = _lock(complaint_id)
    if actor.role == Role.MANAGER and manager_id != actor.pk:
        raise DomainError("Managers can only assign complaints to themselves.")
    manager = User.objects.filter(pk=manager_id, role=Role.MANAGER, is_active=True,
                                  manager_profile__grants__code="manage_complaints").first()
    if manager is None:
        raise DomainError("That user is not a manager who handles complaints.")
    complaint.assigned_manager = manager.manager_profile
    complaint.save(update_fields=["assigned_manager", "updated_at"])
    _history(complaint, complaint.status, complaint.status, actor, f"Assigned to {manager.email}")
    notify(manager, "Complaint assigned", f"#{complaint.pk}", NotificationType.COMPLAINT,
           {"complaint_id": complaint.pk})
    audit(actor, "complaint.assigned", complaint, request, manager=manager_id)
    return complaint
