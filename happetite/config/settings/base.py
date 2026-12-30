from urllib.parse import quote

from config.env import BASE_DIR, env, env_bool, env_int, env_list, load_dotenv

load_dotenv()

SECRET_KEY = env("DJANGO_SECRET_KEY", "insecure-development-only-key-change-me")
DEBUG = False
ALLOWED_HOSTS = env_list("ALLOWED_HOSTS", "localhost,127.0.0.1")

INSTALLED_APPS = [
    "daphne",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.staticfiles",
    "corsheaders",
    "rest_framework",
    "django_filters",
    "drf_spectacular",
    "channels",
    "apps.accounts",
    "apps.customers",
    "apps.managers",
    "apps.riders",
    "apps.restaurant",
    "apps.products",
    "apps.inventory",
    "apps.carts",
    "apps.orders",
    "apps.deliveries",
    "apps.payments",
    "apps.complaints",
    "apps.notifications",
    "apps.announcements",
    "apps.reviews",
    "apps.audit",
    "apps.reports",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "apps.accounts.middleware.AbsoluteSessionLifetimeMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

# Only used by Swagger UI; this project ships no frontend templates of its own.
TEMPLATES = [{
    "BACKEND": "django.template.backends.django.DjangoTemplates",
    "APP_DIRS": True,
    "OPTIONS": {"context_processors": ["django.template.context_processors.request"]},
}]

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": env("POSTGRES_DB", "happetite"),
        "USER": env("POSTGRES_USER", "happetite"),
        "PASSWORD": env("POSTGRES_PASSWORD", "happetite"),
        "HOST": env("POSTGRES_HOST", "127.0.0.1"),
        "PORT": env("POSTGRES_PORT", "5432"),
        "CONN_MAX_AGE": env_int("POSTGRES_CONN_MAX_AGE", 0),
    }
}

_redis_password = env("REDIS_PASSWORD", "")
_redis_auth = f":{quote(_redis_password, safe='')}@" if _redis_password else ""
_redis_port = env_int("REDIS_PORT", 6379)
REDIS_URL = env("REDIS_URL") or f"redis://{_redis_auth}127.0.0.1:{_redis_port}/0"
CACHES = {"default": {"BACKEND": "django.core.cache.backends.redis.RedisCache", "LOCATION": REDIS_URL}}
CHANNEL_LAYERS = {
    "default": {"BACKEND": "channels_redis.core.RedisChannelLayer", "CONFIG": {"hosts": [REDIS_URL]}}
}

AUTH_USER_MODEL = "accounts.User"
PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.Argon2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
]
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 10}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = env("TIME_ZONE", "Asia/Karachi")
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "/media/"
MEDIA_ROOT = env("MEDIA_ROOT", str(BASE_DIR / "media"))
# Identity documents and complaint attachments. NEVER serve this directory from a web server.
PRIVATE_MEDIA_ROOT = env("PRIVATE_MEDIA_ROOT", str(BASE_DIR / "private_media"))

# --- Cookies and sessions -------------------------------------------------
SESSION_ENGINE = "django.contrib.sessions.backends.db"
SESSION_COOKIE_NAME = "happetite_session"
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = env("COOKIE_SAMESITE", "Lax")
SESSION_COOKIE_DOMAIN = env("COOKIE_DOMAIN") or None
SESSION_COOKIE_PATH = "/"
SESSION_COOKIE_AGE = env_int("SESSION_IDLE_SECONDS", 60 * 60 * 8)
SESSION_SAVE_EVERY_REQUEST = True  # sliding idle timeout
SESSION_ABSOLUTE_SECONDS = env_int("SESSION_ABSOLUTE_SECONDS", 60 * 60 * 24 * 7)
CSRF_COOKIE_NAME = "happetite_csrftoken"
CSRF_COOKIE_SAMESITE = SESSION_COOKIE_SAMESITE
CSRF_COOKIE_DOMAIN = SESSION_COOKIE_DOMAIN
CSRF_COOKIE_HTTPONLY = False  # the frontend must echo it in the X-CSRFToken header
CSRF_TRUSTED_ORIGINS = env_list("FRONTEND_ORIGINS", "http://localhost:3000")
CORS_ALLOWED_ORIGINS = env_list("FRONTEND_ORIGINS", "http://localhost:3000")
CORS_ALLOW_CREDENTIALS = True
CORS_ALLOW_HEADERS = ["accept", "content-type", "x-csrftoken", "idempotency-key"]

SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"
SECURE_REFERRER_POLICY = "same-origin"

DATA_UPLOAD_MAX_MEMORY_SIZE = 2 * 1024 * 1024
FILE_UPLOAD_MAX_MEMORY_SIZE = 5 * 1024 * 1024
MAX_UPLOAD_BYTES = 5 * 1024 * 1024

# --- DRF ------------------------------------------------------------------
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["apps.common.authentication.CookieSessionAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_RENDERER_CLASSES": ["apps.common.renderers.EnvelopeJSONRenderer"],
    "DEFAULT_PARSER_CLASSES": [
        "rest_framework.parsers.JSONParser",  # multipart is enabled only on upload endpoints
    ],
    "DEFAULT_PAGINATION_CLASS": "apps.common.pagination.DefaultPagination",
    "DEFAULT_FILTER_BACKENDS": [
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.SearchFilter",
        "rest_framework.filters.OrderingFilter",
    ],
    "EXCEPTION_HANDLER": "apps.common.exceptions.exception_handler",
    "DEFAULT_SCHEMA_CLASS": "apps.common.schema.RoleAwareAutoSchema",
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "anon": env("THROTTLE_ANON", "120/min"),
        "user": env("THROTTLE_USER", "600/min"),
        "auth": env("THROTTLE_AUTH", "20/min"),
        "otp": env("THROTTLE_OTP", "5/min"),
        "order": env("THROTTLE_ORDER", "10/min"),
        "location": env("THROTTLE_LOCATION", "60/min"),
    },
    "NUM_PROXIES": env_int("NUM_PROXIES", 0),
}

SPECTACULAR_SETTINGS = {
    "TITLE": "Happetite API",
    "DESCRIPTION": "Single-restaurant food ordering and delivery backend. "
                   "Authentication uses the HttpOnly session cookie; send X-CSRFToken on unsafe methods.",
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "SCHEMA_PATH_PREFIX": r"/api/v1",
    "COMPONENT_SPLIT_REQUEST": True,
    "POSTPROCESSING_HOOKS": [
        "drf_spectacular.hooks.postprocess_schema_enums",
        "apps.common.schema.wrap_envelope",
    ],
    "ENUM_NAME_OVERRIDES": {
        "OrderStatusEnum": "apps.orders.models.OrderStatus",
        "PaymentStatusEnum": "apps.payments.models.PaymentStatus",
        "DeliveryStatusEnum": "apps.deliveries.models.DeliveryStatus",
        "ComplaintStatusEnum": "apps.complaints.models.ComplaintStatus",
        "ApplicationStatusEnum": "apps.riders.models.ApplicationStatus",
        "UserRoleEnum": "apps.accounts.models.Role",
        "ContactMethodEnum": "apps.deliveries.models.ContactMethod",
        "PaymentMethodEnum": "apps.payments.models.PaymentMethod",
    },
}

# --- Application settings -------------------------------------------------
FIELD_ENCRYPTION_KEY = env("FIELD_ENCRYPTION_KEY", "")
IDENTITY_HASH_KEY = env("IDENTITY_HASH_KEY", "")
REQUIRE_VERIFIED_EMAIL_TO_ORDER = env_bool("REQUIRE_VERIFIED_EMAIL_TO_ORDER", True)
REQUIRE_VERIFIED_PHONE_TO_ORDER = env_bool("REQUIRE_VERIFIED_PHONE_TO_ORDER", True)
FRONTEND_BASE_URL = env("FRONTEND_BASE_URL", "http://localhost:3000")

LOGIN_MAX_FAILURES = env_int("LOGIN_MAX_FAILURES", 5)
LOGIN_LOCKOUT_SECONDS = env_int("LOGIN_LOCKOUT_SECONDS", 900)

EMAIL_BACKEND = env("EMAIL_BACKEND", "django.core.mail.backends.console.EmailBackend")
EMAIL_HOST = env("EMAIL_HOST", "")
EMAIL_PORT = env_int("EMAIL_PORT", 587)
EMAIL_HOST_USER = env("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = env("EMAIL_HOST_PASSWORD", "")
EMAIL_USE_TLS = env_bool("EMAIL_USE_TLS", True)
EMAIL_TIMEOUT = 10
DEFAULT_FROM_EMAIL = env("DEFAULT_FROM_EMAIL", "Happetite <no-reply@happetite.local>")

SMS_BACKEND = env("SMS_BACKEND", "apps.accounts.sms.ConsoleSMSBackend")
TWILIO_ACCOUNT_SID = env("TWILIO_ACCOUNT_SID", "")
TWILIO_AUTH_TOKEN = env("TWILIO_AUTH_TOKEN", "")
TWILIO_FROM_NUMBER = env("TWILIO_FROM_NUMBER", "")

# Live tracking
LOCATION_MIN_INTERVAL_SECONDS = env_int("LOCATION_MIN_INTERVAL_SECONDS", 3)
LOCATION_MAX_AGE_SECONDS = env_int("LOCATION_MAX_AGE_SECONDS", 120)
LOCATION_STALE_AFTER_SECONDS = env_int("LOCATION_STALE_AFTER_SECONDS", 60)
LOCATION_HISTORY_LIMIT = env_int("LOCATION_HISTORY_LIMIT", 300)
LOCATION_RETENTION_DAYS = env_int("LOCATION_RETENTION_DAYS", 30)
# Optional OSRM-compatible routing service, e.g. https://router.example.com
ROUTING_SERVICE_URL = env("ROUTING_SERVICE_URL", "")
ROUTING_TIMEOUT_SECONDS = 2

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": env("LOG_LEVEL", "INFO")},
}
