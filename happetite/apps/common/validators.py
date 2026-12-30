"""Upload and input validation. Images are re-encoded to strip metadata and hidden payloads."""
import io
import re
import uuid

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.validators import RegexValidator
from PIL import Image, UnidentifiedImageError
from rest_framework import serializers

phone_validator = RegexValidator(r"^\+[1-9]\d{7,14}$", "Use international format, e.g. +923001234567.")

_FORMATS = {"JPEG": ("jpg", "image/jpeg"), "PNG": ("png", "image/png"), "WEBP": ("webp", "image/webp")}


def normalise_cnic(value: str) -> str:
    if not re.fullmatch(r"\d{5}-?\d{7}-?\d", value or ""):
        raise serializers.ValidationError("CNIC must be 13 digits, e.g. 35202-1234567-1.")
    return value.replace("-", "")


def clean_image(upload):
    """Return (ContentFile with a random name, content_type) or raise ValidationError."""
    if upload.size > settings.MAX_UPLOAD_BYTES:
        raise serializers.ValidationError("File exceeds the 5 MB limit.")
    try:
        upload.seek(0)
        with Image.open(upload) as img:
            fmt = img.format
            if fmt not in _FORMATS:
                raise serializers.ValidationError("Only JPEG, PNG or WEBP images are allowed.")
            if img.width * img.height > 40_000_000:
                raise serializers.ValidationError("Image dimensions are too large.")
            img.load()
            out = io.BytesIO()
            clean = img.convert("RGB") if fmt == "JPEG" else img
            clean.save(out, format=fmt)
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise serializers.ValidationError("The file is not a valid image.")
    ext, content_type = _FORMATS[fmt]
    return ContentFile(out.getvalue(), name=f"{uuid.uuid4().hex}.{ext}"), content_type


def clean_document(upload):
    """Identity documents may be images or PDFs."""
    if upload.size > settings.MAX_UPLOAD_BYTES:
        raise serializers.ValidationError("File exceeds the 5 MB limit.")
    upload.seek(0)
    head = upload.read(5)
    upload.seek(0)
    if head == b"%PDF-":
        return ContentFile(upload.read(), name=f"{uuid.uuid4().hex}.pdf"), "application/pdf"
    return clean_image(upload)
