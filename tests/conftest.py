import sqlite3
import pytest
from fastapi.testclient import TestClient
from backend.legacy_app import app


@pytest.fixture
def accounts(tmp_path, monkeypatch):
    path = tmp_path / "tickets.sqlite3"
    monkeypatch.setenv("TICKET_DATABASE", str(path))
    clients = []
    for name in ["admin", "ada", "sam"]:
        client = TestClient(app)
        data = {"email": f"{name}@example.org", "password": "test-password"}
        user = client.post("/api/auth/register", json=data).json()
        if name == "admin":
            with sqlite3.connect(path) as db:
                db.execute("INSERT INTO admins VALUES (?)", (user["id"],))
        token = client.post("/api/auth/login", json=data).json()["access_token"]
        client.headers["Authorization"] = f"Bearer {token}"
        clients.append(client)
    return clients


@pytest.fixture
def event():
    return dict(code="JAZZ", name="Sunday Sessions", venue="Studio 4", category="Concert",
                starts_at="2099-03-01T19:00:00Z", price_cents=1250, seats=1)


@pytest.fixture(autouse=True)
def isolate_credentials(monkeypatch):
    monkeypatch.delenv("MONGODB_URI", raising=False)
