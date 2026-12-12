from fastapi.testclient import TestClient

from backend.mongo_app import make_app


def test_booking_and_permissions_survive_restart(accounts, event, db):
    admin, attendee, _ = accounts
    item = admin.post("/api/events", json=event).json()
    result = attendee.post(f"/api/events/{item['id']}/book", json={"tickets": 1})
    assert result.status_code == 201
    restarted = TestClient(make_app(db))
    assert restarted.get("/api/me", headers=admin.headers).json()["admin"]
    assert restarted.get("/api/events", headers=attendee.headers).json()[0]["seats"] == 0
    bookings = restarted.get("/api/bookings/me", headers=attendee.headers).json()
    assert bookings[0]["id"] == result.json()["id"]
