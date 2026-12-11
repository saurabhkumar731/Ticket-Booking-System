import sqlite3

from fastapi.testclient import TestClient

from backend.legacy_app import app


def test_register_creates_a_persistent_user(tmp_path, monkeypatch):
    database = tmp_path / "tickets.sqlite3"
    monkeypatch.setenv("TICKET_DATABASE", str(database))
    response = TestClient(app).post("/api/auth/register", json={
        "email": "dev@example.com", "password": "ticket-example-123"
    })

    assert response.status_code == 201
    user = response.json()
    assert user == {"id": 1, "email": "dev@example.com"}
    with sqlite3.connect(database) as connection:
        email, password_hash = connection.execute(
            "SELECT email, password_hash FROM users WHERE id = ?", (user["id"],)
        ).fetchone()
    assert email == user["email"]
    assert password_hash and "ticket-example-123" not in password_hash
