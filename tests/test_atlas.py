from unittest.mock import MagicMock

from fastapi.testclient import TestClient
from backend.legacy_app import app


def test_atlas_stores_hash_and_existing_account_keeps_identity(tmp_path, monkeypatch):
    from backend import atlas
    from backend.db import database

    monkeypatch.setenv("TICKET_DATABASE", str(tmp_path / "tickets.sqlite3"))
    monkeypatch.delenv("MONGODB_URI", raising=False)
    client = TestClient(app)
    account = {"email": "member@example.org", "password": "example-password"}
    original = client.post("/api/auth/register", json=account).json()
    collection = MagicMock()
    docs = {}
    collection.insert_one.side_effect = lambda doc: docs.update({doc["_id"]: doc})
    collection.find_one.side_effect = lambda key: docs.get(key["_id"])
    monkeypatch.setenv("MONGODB_URI", "test-uri")
    monkeypatch.setattr(atlas, "collection", lambda: collection)
    for email in [account["email"], "new@example.org"]:
        credentials = {**account, "email": email}
        if email != account["email"]:
            assert client.post("/api/auth/register", json=credentials).status_code == 201
        assert client.post("/api/auth/login", json=credentials).status_code == 200
        assert client.post("/api/auth/login", json={**credentials, "password": "wrong-password"}).status_code == 401
        with database() as db:
            row = db.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
        assert row["password_hash"].startswith("atlas:")
        document = docs[row["password_hash"].split(":")[1]]
        assert document["email"] == email and document["password_hash"].startswith("scrypt$")
        if email == account["email"]:
            assert row["id"] == original["id"]
