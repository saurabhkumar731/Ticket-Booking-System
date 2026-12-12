import json
from pathlib import Path

from fastapi.testclient import TestClient


def test_vercel_entrypoint(monkeypatch, db):
    from backend import atlas

    monkeypatch.setattr(atlas, "database", lambda: db)
    from api.index import app

    config = json.loads(Path("vercel.json").read_text())
    assert config["outputDirectory"] == "frontend/dist"
    assert {"source": "/api/(.*)", "destination": "/api/index"} in config["rewrites"]
    client = TestClient(app)
    assert client.get("/api/health").json() == {"status": "ok"}
    assert client.get("/api/discover").json() == []
    assert client.get("/api/events").status_code == 401
