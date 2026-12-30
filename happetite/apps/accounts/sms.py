"""Pluggable SMS delivery for phone OTPs."""
import logging

import requests
from django.conf import settings
from django.utils.module_loading import import_string

logger = logging.getLogger(__name__)
outbox = []  # used by MemorySMSBackend in tests


class ConsoleSMSBackend:
    """Development only: prints the message to the log."""

    def send(self, to, body):
        logger.info("SMS to %s: %s", to, body)


class MemorySMSBackend:
    def send(self, to, body):
        outbox.append((to, body))


class TwilioSMSBackend:
    def send(self, to, body):
        sid = settings.TWILIO_ACCOUNT_SID
        response = requests.post(
            f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json",
            data={"From": settings.TWILIO_FROM_NUMBER, "To": to, "Body": body},
            auth=(sid, settings.TWILIO_AUTH_TOKEN), timeout=10)
        response.raise_for_status()


def send_sms(to, body):
    try:
        import_string(settings.SMS_BACKEND)().send(to, body)
    except Exception:  # noqa: BLE001 - the user can ask for a new code
        logger.error("SMS delivery failed", exc_info=True)
