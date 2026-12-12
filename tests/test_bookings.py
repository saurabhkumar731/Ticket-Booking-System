from datetime import UTC, datetime
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
import pytest


def together(*calls):
    gate = Barrier(len(calls))

    def run(call):
        gate.wait(timeout=5)
        return call()

    with ThreadPoolExecutor(len(calls)) as pool:
        return list(pool.map(run, calls))


def test_last_seat_and_repeat_cancel(accounts, event):
    admin, ada, sam = accounts
    item = admin.post("/api/events", json=event).json()
    path = f"/api/events/{item['id']}/book"
    results = together(*(lambda c=c: c.post(path, json={"tickets": 1}) for c in (ada, sam)))
    assert sorted(r.status_code for r in results) == [201, 409]
    assert admin.get("/api/events").json()[0]["seats"] == 0
    owner, other = (ada, sam) if results[0].status_code == 201 else (sam, ada)
    booking, = owner.get("/api/bookings/me").json()
    assert other.get("/api/bookings/me").json() == []
    assert booking["total_cents"] == 1250 and booking["status"] == "confirmed"
    cancel = f"/api/bookings/{booking['id']}/cancel"
    assert other.post(cancel).status_code == 403
    results = together(lambda: owner.post(cancel), lambda: owner.post(cancel))
    assert sorted(r.status_code for r in results) == [200, 409]
    assert admin.get("/api/events").json()[0]["seats"] == 1
    assert owner.get("/api/bookings/me").json()[0]["status"] == "cancelled"


@pytest.mark.parametrize("count", [0, -1, 1.5, True, "1", 2])
def test_invalid_quantity(accounts, event, count):
    admin, ada, _ = accounts
    item = admin.post("/api/events", json=event).json()
    assert ada.post(f"/api/events/{item['id']}/book", json={"tickets": count}).status_code in (409, 422)
    assert ada.get("/api/events").json()[0]["seats"] == 1
    assert ada.get("/api/bookings/me").json() == []


def test_started_event_and_historical_price(accounts, event, db):
    admin, ada, _ = accounts
    item = admin.post("/api/events", json={**event, "seats": 5}).json()
    path = f"/api/events/{item['id']}"
    booking = ada.post(path + "/book", json={"tickets": 2}).json()
    assert booking["currency"] == "INR"
    assert booking["total_cents"] == 2500
    assert admin.put(path, json=dict(event, price_cents=100)).status_code == 200
    # Simulate time passing after an otherwise valid reservation.
    db.events.update_one({"_id": item["id"]}, {"$set": {"starts_at": datetime(2000, 1, 1, tzinfo=UTC)}})
    assert ada.get("/api/events").json() == []
    assert ada.post(path + "/book", json={"tickets": 1}).status_code == 409
    assert ada.post(f"/api/bookings/{booking['id']}/cancel").status_code == 409
    assert ada.get("/api/bookings/me").json()[0]["total_cents"] == 2500
    assert admin.delete(path).status_code == 409


def test_price_change_requires_reconfirmation(accounts, event):
    admin, attendee, _ = accounts
    item = admin.post("/api/events", json=event).json()
    path = f"/api/events/{item['id']}"
    assert admin.put(path, json=dict(event, price_cents=2000)).status_code == 200
    order = {"tickets": 1, "expected_price_cents": event["price_cents"]}
    assert attendee.post(path + "/book", json=order).status_code == 409
    assert attendee.get("/api/bookings/me").json() == []
    assert attendee.get("/api/events").json()[0]["seats"] == 1
    order["expected_price_cents"] = 2000
    assert attendee.post(path + "/book", json=order).json()["total_cents"] == 2000
