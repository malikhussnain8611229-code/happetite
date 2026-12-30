"""Build the frontend's workflow form metadata from the checked-in API schema."""
import json
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
schema = yaml.safe_load((ROOT / "docs/openapi.yaml").read_text())
components = schema["components"]["schemas"]


def resolve(value):
    if "$ref" in value:
        return resolve(components[value["$ref"].rsplit("/", 1)[1]])
    variants = value.get("allOf") or value.get("oneOf") or []
    if variants:
        return {**resolve(variants[0]), **value}
    return value


def field(name, value, required=False, source="body"):
    spec = resolve(value)
    content = resolve(spec.get("items", {}))
    return {
        "name": name,
        "source": source,
        "required": required,
        "type": spec.get("format", spec.get("type", "string")),
        **({"choices": [v for v in spec["enum"] if v is not None]} if "enum" in spec else {}),
        **({"itemType": content.get("format", content.get("type", "string"))} if content else {}),
        **({"description": spec["description"]} if spec.get("description") else {}),
    }


actions = []
for path, methods in schema["paths"].items():
    for method, operation in methods.items():
        description, _, role = operation.get("description", "").partition("**Required role:**")
        media = operation.get("requestBody", {}).get("content", {})
        upload = "multipart/form-data" in media and (
            "application/json" not in media or path.endswith(("/application/", "/documents/", "/images/"))
        )
        payload = resolve(media.get("multipart/form-data" if upload else "application/json", {}).get("schema", {}))
        fields = [field(p["name"], p.get("schema", {}), p.get("required", False), p["in"])
                  for p in operation.get("parameters", []) if p["in"] in {"path", "query", "header"}]
        fields.extend(field(name, item, name in payload.get("required", []))
                      for name, item in payload.get("properties", {}).items() if not item.get("readOnly"))
        actions.append({
            "method": method.upper(),
            "path": path.removeprefix("/api/v1"),
            "area": operation["tags"][0],
            "description": description.strip(),
            "role": role.strip(),
            "upload": upload,
            "fields": fields,
            "download": ("/attachments/" in path or path.startswith("/api/v1/rider/documents/")) and method == "get",
        })

destination = ROOT.parent / "frontend" / "src" / "api" / "actions.json"
destination.write_text(json.dumps(actions, indent=2, ensure_ascii=False) + "\n")
