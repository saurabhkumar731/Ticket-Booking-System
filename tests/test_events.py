from datetime import UTC, datetime
def test_catalog(accounts, event):
    admin, member, _ = accounts
    url = "/api/events"
    assert member.post(url, json=event).status_code == 403
    created = admin.post(url, json=event)
    assert created.status_code == 201
    item = created.json()
    assert admin.post(url, json=event).status_code == 409
    assert member.get(url).json() == [item]
    for filters in [{"name": "sunday"}, {"venue": "studio"}, {"category": "Concert"},
                    {"date_from": "2099-03-01", "date_to": "2099-03-01"},
                    {"min_price": 12.50, "max_price": 12.50}]:
        assert member.get(url + "/search", params=filters).json() == [item]
    assert member.get(url + "/search", params={"max_price": 12}).json() == []
    other = admin.post(url, json={**event, "code": "OTHER"}).json()
    path = f"{url}/{other['id']}"
    assert admin.put(path, json=event).status_code == 409
    assert admin.put(path, json={**event, "code": "NEW"}).json()["code"] == "NEW"
    assert admin.post(path + "/add-seats", json={"seats": 2}).json()["seats"] == 3
    assert admin.delete(path).status_code == 204
    assert member.get(url).json() == [item]


def test_public_preview_is_limited_to_upcoming_event_details(accounts, event, app, db):
    from fastapi.testclient import TestClient

    admin = accounts[0]
    admin.post("/api/events", json=event)
    db.events.insert_one({"code": "OLD", "starts_at": datetime(2000, 1, 1, tzinfo=UTC)})
    assert {e["code"] for e in admin.get("/api/admin/overview").json()} == {event["code"]}
    visitor = TestClient(app)
    assert visitor.get("/api/events").status_code == 401
    preview, = visitor.get("/api/discover").json()
    assert set(preview) == {"id", "name", "category", "venue", "starts_at", "price_cents", "seats"}
    assert visitor.post(f"/api/events/{preview['id']}/book", json={"tickets":1}).status_code == 401


def test_admin_summary_and_poster(accounts, event):
    admin, member, _ = accounts
    path = "/api/admin/overview"
    assert member.get(path).status_code == 403
    assert admin.post("/api/events", json=dict(event, poster_url="invalid")).status_code == 422
    data = dict(event, description="Live jazz", poster_url="https://example.org/a.jpg")
    item = admin.post("/api/events", json=data).json()
    assert member.get("/api/discover").json()[0]["description"] == "Live jazz"
    booking = member.post(f"/api/events/{item['id']}/book", json={"tickets": 1}).json()
    assert admin.get(path).json()[0]["reserved"] == 1
    member.post(f"/api/bookings/{booking['id']}/cancel")
    assert admin.get(path).json()[0]["reserved"] == 0


def test_sample_events_do_not_overwrite_existing_inventory(db, app):
    from backend.seed import seed
    assert seed(db) == 6
    db.events.update_one({}, {"$set": {"seats": 0}})
    assert seed(db) == 0
    assert db.events.count_documents({"seats": 0}) == 1


def test_past_date_rejected_on_create_and_edit(accounts, event):
    admin = accounts[0]
    past = dict(event, starts_at="2000-01-01T00:00:00Z")
    assert admin.post("/api/events", json=past).status_code == 422
    item = admin.post("/api/events", json=event).json()
    assert admin.put(f"/api/events/{item['id']}", json=past).status_code == 422
    assert admin.get("/api/events").json() == [item]
