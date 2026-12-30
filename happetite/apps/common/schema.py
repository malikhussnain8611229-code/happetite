from drf_spectacular.extensions import OpenApiAuthenticationExtension
from drf_spectacular.openapi import AutoSchema
from rest_framework.permissions import AllowAny, IsAuthenticated

ERROR_TEXT = {
    "400": "Validation error or business-rule violation",
    "401": "Not authenticated",
    "403": "Wrong role, missing permission or bad CSRF token",
    "404": "Not found (also returned for other users' records)",
    "409": "Conflicts with the current state",
    "429": "Rate limit exceeded",
}


class CookieSessionScheme(OpenApiAuthenticationExtension):
    target_class = "apps.common.authentication.CookieSessionAuthentication"
    name = "cookieAuth"

    def get_security_definition(self, auto_schema):
        return {"type": "apiKey", "in": "cookie", "name": "happetite_session"}


class RoleAwareAutoSchema(AutoSchema):
    def _roles(self):
        names = []
        for permission in self.view.get_permissions():
            if isinstance(permission, AllowAny):
                names.append("Public")
            elif isinstance(permission, IsAuthenticated):
                names.append("Any authenticated user")
            else:
                names.append(getattr(permission, "role_description", type(permission).__name__))
        return "; ".join(names)

    def get_description(self):
        base = super().get_description()
        return f"{base}\n\n**Required role:** {self._roles()}".strip()

    def get_tags(self):
        return [self.view.__module__.split(".")[1]]

    def _get_response_bodies(self, *args, **kwargs):
        bodies = super()._get_response_bodies(*args, **kwargs)
        codes = ["400", "403", "429"]
        if self._roles() != "Public":
            codes.append("401")
        if "{" in self.path:
            codes.append("404")
        if self.method != "GET":
            codes.append("409")
        for code in sorted(codes):
            bodies.setdefault(code, {
                "description": ERROR_TEXT[code],
                "content": {"application/json": {"schema": {"$ref": "#/components/schemas/ErrorEnvelope"}}},
            })
        return bodies


def wrap_envelope(result, **kwargs):
    """Make the documented success bodies match the runtime envelope."""
    result.setdefault("components", {}).setdefault("schemas", {})["ErrorEnvelope"] = {
        "type": "object",
        "properties": {
            "success": {"type": "boolean", "example": False},
            "error": {
                "type": "object",
                "properties": {
                    "code": {"type": "string"},
                    "message": {"type": "string"},
                    "details": {"type": "object", "nullable": True, "additionalProperties": True},
                },
            },
        },
    }
    for operations in result.get("paths", {}).values():
        for operation in operations.values():
            for code, response in operation.get("responses", {}).items():
                content = response.get("content", {}).get("application/json")
                if code.startswith("2") and content:
                    content["schema"] = {
                        "type": "object",
                        "properties": {"success": {"type": "boolean", "example": True}, "data": content["schema"]},
                    }
    return result
