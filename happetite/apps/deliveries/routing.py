"""Optional ETA from an OSRM-compatible service. Any failure simply means 'no ETA'."""
import logging

import requests
from django.conf import settings
from django.core.cache import cache

logger = logging.getLogger(__name__)


def estimate_seconds(from_lat, from_lng, to_lat, to_lng):
    base = settings.ROUTING_SERVICE_URL.rstrip("/")
    if not base:
        return None
    key = f"eta:{float(from_lat):.4f},{float(from_lng):.4f}:{float(to_lat):.4f},{float(to_lng):.4f}"
    try:
        cached = cache.get(key)
        if cached is not None:
            return cached
        response = requests.get(
            f"{base}/route/v1/driving/{float(from_lng)},{float(from_lat)};{float(to_lng)},{float(to_lat)}",
            params={"overview": "false"}, timeout=settings.ROUTING_TIMEOUT_SECONDS)
        response.raise_for_status()
        seconds = int(response.json()["routes"][0]["duration"])
        cache.set(key, seconds, 30)
        return seconds
    except Exception:  # noqa: BLE001 - optional feature
        logger.warning("Routing service unavailable", exc_info=True)
        return None
