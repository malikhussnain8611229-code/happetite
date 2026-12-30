from django.conf import settings

from .models import AuditLog

SENSITIVE = {"password", "new_password", "old_password", "code", "token", "cnic", "delivery_code"}


def client_ip(request):
    if request is None:
        return None
    proxies = settings.REST_FRAMEWORK.get("NUM_PROXIES") or 0
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR")
    if proxies and forwarded:
        parts = [p.strip() for p in forwarded.split(",")]
        return parts[-min(proxies, len(parts))]
    return request.META.get("REMOTE_ADDR")


def audit(actor, action, obj=None, request=None, **metadata):
    """Record a security- or business-relevant action. Sensitive keys are never stored."""
    return AuditLog.objects.create(
        actor=actor if actor and actor.is_authenticated else None,
        action=action,
        object_type=obj._meta.label if obj is not None else "",
        object_id=str(obj.pk) if obj is not None else "",
        metadata={k: ("***" if k in SENSITIVE else v) for k, v in metadata.items()},
        ip_address=client_ip(request),
    )
