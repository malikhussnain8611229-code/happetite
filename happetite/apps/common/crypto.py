"""Field/file encryption and keyed hashing for identity data."""
import base64
import hashlib
import hmac

from cryptography.fernet import Fernet
from django.conf import settings


def _derived(label):
    return hashlib.sha256(f"{label}:{settings.SECRET_KEY}".encode()).digest()


def _fernet():
    key = settings.FIELD_ENCRYPTION_KEY
    return Fernet(key.encode() if key else base64.urlsafe_b64encode(_derived("field")))


def encrypt_bytes(data: bytes) -> bytes:
    return _fernet().encrypt(data)


def decrypt_bytes(data: bytes) -> bytes:
    return _fernet().decrypt(data)


def encrypt_text(text: str) -> str:
    return encrypt_bytes(text.encode()).decode()


def decrypt_text(token: str) -> str:
    return decrypt_bytes(token.encode()).decode()


def keyed_hash(value: str) -> str:
    key = settings.IDENTITY_HASH_KEY.encode() if settings.IDENTITY_HASH_KEY else _derived("identity")
    return hmac.new(key, value.encode(), hashlib.sha256).hexdigest()
