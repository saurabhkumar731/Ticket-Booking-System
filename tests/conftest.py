from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from backend.atlas import connection as test_connection
from backend.mongo_app import make_app


@pytest.fixture
def db():
    connection = test_connection()
    name = "test_" + uuid4().hex
    try:
        yield connection[name]
    finally:
        connection.drop_database(name)


@pytest.fixture
def app(db):
    return make_app(db)


@pytest.fixture
def accounts(app, db):
    clients = []
    for name in ["admin", "ada", "sam"]:
        client = TestClient(app)
        data = {"email": f"{name}@example.org", "password": "test-password"}
        user = client.post("/api/auth/register", json=data).json()
        if name == "admin":
            db.users.update_one({"_id": user["id"]}, {"$set": {"admin": True}})
        token = client.post("/api/auth/login", json=data).json()["access_token"]
        client.headers["Authorization"] = f"Bearer {token}"
        clients.append(client)
    return clients


@pytest.fixture
def event():
    return dict(code="JAZZ", name="Sunday Sessions", venue="Studio 4", category="Concert",
                starts_at="2099-03-01T19:00:00Z", price_cents=1250, seats=1)
