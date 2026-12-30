import tempfile

from .base import *  # noqa: F401,F403
from .base import REST_FRAMEWORK

SECRET_KEY = "test-secret-key-that-is-long-enough-for-tests-0123456789"
ALLOWED_HOSTS = ["testserver", "localhost"]
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]  # speed only; tests never ship
CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
CHANNEL_LAYERS = {"default": {"BACKEND": "channels.layers.InMemoryChannelLayer"}}
EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
SMS_BACKEND = "apps.accounts.sms.MemorySMSBackend"
MEDIA_ROOT = tempfile.mkdtemp(prefix="happetite-media-")
PRIVATE_MEDIA_ROOT = tempfile.mkdtemp(prefix="happetite-private-")
LOCATION_MIN_INTERVAL_SECONDS = 0
REST_FRAMEWORK = {
    **REST_FRAMEWORK,
    "TEST_REQUEST_DEFAULT_FORMAT": "json",
    "DEFAULT_THROTTLE_RATES": {k: "10000/min" for k in REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]},
}
