"""WSGI entry point (HTTP only). Use config.asgi for WebSocket support."""
import os

from config.env import load_dotenv

from django.core.wsgi import get_wsgi_application

load_dotenv()
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.prod")
application = get_wsgi_application()
