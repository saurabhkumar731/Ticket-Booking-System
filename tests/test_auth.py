from fastapi.testclient import TestClient
from backend.legacy_app import app


def test_login_and_protected_identity(tmp_path, monkeypatch):
    monkeypatch.setenv("TICKET_DATABASE", str(tmp_path / "auth.sqlite3"))
    client = TestClient(app)
    account = {"email": "ada@example.org", "password": "example-pass"}
    assert client.post("/api/auth/register", json=account).status_code == 201
    assert client.post("/api/auth/register", json=account).status_code == 409
    assert client.post("/api/auth/login", json={**account, "password": "incorrect"}).status_code == 401
    token = client.post("/api/auth/login", json=account).json()["access_token"]
    assert client.get("/api/me").status_code == 401
    assert client.get("/api/me", headers={"Authorization": f"Bearer {token}"}).json() == {
        "id": 1, "email": account["email"], "admin": False
    }
