import json
from pathlib import Path

import pytest

from apps.audit.models import AuditLog
from apps.restaurant.designs import DESIGN_IDS

from .flows import data, error

PATH = "/api/v1/restaurant/appearance/"
pytestmark = pytest.mark.django_db


def test_appearance_permissions_and_independent_storage(anon, client_for, admin, manager, customer, rider):
    storefront, manager_area, admin_area = [
        f"{PATH}{area}/" for area in ("storefront", "manager", "admin")
    ]
    assert data(anon.get(storefront)) == {"design": "classic"}
    error(anon.put(storefront, {"design": "blue-tile"}), 401)
    for account in (customer, rider):
        error(client_for(account).put(storefront, {"design": "blue-tile"}), 403)
    manager_client = client_for(manager)
    admin_client = client_for(admin)
    error(manager_client.put(admin_area, {"design": "blue-tile"}), 403)
    error(manager_client.get(admin_area), 403)
    error(manager_client.put(storefront, {"design": "invalid"}), 400)
    data(manager_client.put(storefront, {"design": "blue-tile"}))
    data(manager_client.put(manager_area, {"design": "cobalt-market"}))
    data(admin_client.put(admin_area, {"design": "riverstone"}))
    assert data(anon.get(storefront))["design"] == "blue-tile"
    assert data(admin_client.get(manager_area))["design"] == "cobalt-market"
    assert data(admin_client.get(admin_area))["design"] == "riverstone"
    assert "no-store" in anon.get(storefront)["Cache-Control"]
    data(admin_client.put(storefront, {"design": "classic"}))
    assert data(anon.get(storefront))["design"] == "classic"
    assert AuditLog.objects.filter(action="appearance.published").count() == 4


def test_frontend_and_backend_design_ids_match():
    registry = Path(__file__).resolve().parents[2] / "frontend/src/design/presets.json"
    if not registry.exists():
        pytest.skip("Frontend sources are outside this backend checkout.")
    presets = json.loads(registry.read_text(encoding="utf-8"))
    assert len(presets) == len({p[0] for p in presets}) == 29
    assert DESIGN_IDS == ("classic", *(p[0] for p in presets))
