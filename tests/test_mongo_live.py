"""Run explicitly with RUN_ATLAS_TESTS=1 against a fresh, isolated database."""
import os
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from test_bookings import test_last_seat_and_repeat_cancel as race
from test_events import test_catalog as catalog_checks


@pytest.mark.skipif(not os.getenv("RUN_ATLAS_TESTS"), reason="requires an Atlas replica set")
def test_atlas_catalog_booking_and_restart(event):
    from backend.mongo_app import make_app
    from backend.atlas import client

    connection = client(os.environ["ATLAS_TEST_URI"])
    db = connection["ticket_book_test_" + uuid4().hex]
    try:
        app = make_app(db)
        accounts = []
        for i in range(3):
            http = TestClient(app)
            credentials = {"email": f"user{i}@example.org", "password": "test-password"}
            user = http.post("/api/auth/register", json=credentials)
            assert user.status_code == 201
            if i == 0:
                db.users.update_one({"_id": user.json()["id"]}, {"$set": {"admin": True}})
            token = http.post("/api/auth/login", json=credentials).json()["access_token"]
            http.headers["Authorization"] = f"Bearer {token}"
            accounts.append(http)
        catalog_checks(accounts, event)
        race(accounts, {**event, "code": "RACE", "starts_at": "2098-03-01T19:00:00Z"})
        restarted = TestClient(make_app(db))
        restarted.headers.update(accounts[0].headers)
        assert restarted.get("/api/me").json()["admin"]
        assert len(restarted.get("/api/events").json()) == 2
    finally:
        connection.drop_database(db.name)

