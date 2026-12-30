import logging

from django.core.exceptions import PermissionDenied, ValidationError as DjangoValidationError
from django.db import IntegrityError
from django.db.models import ProtectedError
from django.http import Http404
from rest_framework import exceptions, status
from rest_framework.response import Response
from rest_framework.views import exception_handler as drf_exception_handler

logger = logging.getLogger(__name__)


class DomainError(exceptions.APIException):
    """A business-rule violation raised by the service layer."""

    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = "The request violates a business rule."
    default_code = "business_rule"


class Conflict(DomainError):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "The request conflicts with the current state."
    default_code = "conflict"


def exception_handler(exc, context):
    if isinstance(exc, DjangoValidationError):
        exc = exceptions.ValidationError(getattr(exc, "message_dict", None) or exc.messages)
    elif isinstance(exc, ProtectedError):
        exc = Conflict("This record is referenced by history and cannot be deleted.")
    elif isinstance(exc, IntegrityError):
        logger.warning("Integrity error: %s", exc)
        exc = Conflict("The change conflicts with existing data.")

    response = drf_exception_handler(exc, context)
    if response is None:
        logger.exception("Unhandled API error", exc_info=exc)
        return Response(
            {"success": False, "error": {"code": "server_error", "message": "Unexpected error.", "details": None}},
            status=500,
        )

    if isinstance(exc, Http404):
        code, message, details = "not_found", "Resource not found.", None
    elif isinstance(exc, PermissionDenied):
        code, message, details = "permission_denied", "Permission denied.", None
    elif isinstance(exc, exceptions.ValidationError):
        code, message, details = "validation_error", "Invalid input.", response.data
    else:
        code = getattr(exc.detail, "code", None) or exc.default_code
        message = str(exc.detail) if not isinstance(exc.detail, (list, dict)) else exc.default_detail
        details = None
    response.data = {"success": False, "error": {"code": code, "message": message, "details": details}}
    return response
