from .base import *  # noqa: F401,F403
from config.env import env, env_bool, env_int, env_list

DEBUG = False
SECRET_KEY = env("DJANGO_SECRET_KEY", required=True)
FIELD_ENCRYPTION_KEY = env("FIELD_ENCRYPTION_KEY", required=True)
IDENTITY_HASH_KEY = env("IDENTITY_HASH_KEY", required=True)
ALLOWED_HOSTS = env_list("ALLOWED_HOSTS") or [env("ALLOWED_HOSTS", required=True)]
CSRF_TRUSTED_ORIGINS = env_list("FRONTEND_ORIGINS") or [env("FRONTEND_ORIGINS", required=True)]
CORS_ALLOWED_ORIGINS = CSRF_TRUSTED_ORIGINS

SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_SSL_REDIRECT = env_bool("SECURE_SSL_REDIRECT", True)
SECURE_HSTS_SECONDS = env_int("SECURE_HSTS_SECONDS", 31536000)
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True
# Only valid when the reverse proxy strips and re-sets this header (see deploy/nginx.conf).
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

EMAIL_BACKEND = env("EMAIL_BACKEND", "django.core.mail.backends.smtp.EmailBackend")
SMS_BACKEND = env("SMS_BACKEND", "apps.accounts.sms.TwilioSMSBackend")
