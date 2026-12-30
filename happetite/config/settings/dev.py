from .base import *  # noqa: F401,F403
from config.env import env_bool

DEBUG = env_bool("DJANGO_DEBUG", True)

# Local checkout can proceed while email delivery or verification is being set up.
REQUIRE_VERIFIED_EMAIL_TO_ORDER = env_bool("REQUIRE_VERIFIED_EMAIL_TO_ORDER", False)
