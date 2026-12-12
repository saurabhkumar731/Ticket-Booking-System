from fastapi.testclient import TestClient


def test_register_creates_a_persistent_user(app, db):
    response = TestClient(app).post("/api/auth/register", json={
        "email": "dev@example.com", "password": "ticket-example-123"
    })

    assert response.status_code == 201
    user = response.json()
    assert user == {"id": 1, "email": "dev@example.com"}
    record = db.users.find_one({"_id": user["id"]})
    assert record["email"] == user["email"]
    assert record["password_hash"].startswith("scrypt$")
    assert "ticket-example-123" not in record["password_hash"]
