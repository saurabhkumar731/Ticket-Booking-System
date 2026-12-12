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


def test_public_preview_is_limited_to_upcoming_event_details(accounts, event, app):
    from fastapi.testclient import TestClient

    admin = accounts[0]
    admin.post("/api/events", json=event)
    admin.post("/api/events", json={**event, "code":"OLD", "starts_at":"2000-01-01T00:00:00Z"})
    visitor = TestClient(app)
    assert visitor.get("/api/events").status_code == 401
    preview, = visitor.get("/api/discover").json()
    assert set(preview) == {"id", "name", "category", "venue", "starts_at", "price_cents", "seats"}
    assert visitor.post(f"/api/events/{preview['id']}/book", json={"tickets":1}).status_code == 401
