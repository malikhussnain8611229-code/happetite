from rest_framework.renderers import JSONRenderer


class EnvelopeJSONRenderer(JSONRenderer):
    """Success: {"success": true, "data": ...}. Errors are shaped by the exception handler."""

    def render(self, data, accepted_media_type=None, renderer_context=None):
        response = (renderer_context or {}).get("response")
        if response is not None and response.status_code < 400 and data is not None:
            data = {"success": True, "data": data}
        return super().render(data, accepted_media_type, renderer_context)
