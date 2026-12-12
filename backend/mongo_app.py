"""FastAPI entry points for the fully persistent Atlas deployment."""
import hashlib
import hmac
import re
import secrets
from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal, ROUND_CEILING, ROUND_FLOOR

from fastapi import Depends, FastAPI, HTTPException
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from .auth import Credentials, bearer, token_digest
from .events import EventDetails, NewEvent, Order, Seats
from .passwords import hash_password


def now():
    return datetime.now(UTC)


def output(doc):
    data = {k: v for k, v in doc.items() if k not in ("_id", "code_key")}
    for key, value in data.items():
        if isinstance(value, datetime):
            data[key] = value.replace(tzinfo=UTC).isoformat()
    return {"id": doc["_id"], **data}


def next_id(db, collection, session=None):
    counter = db.counters.find_one_and_update(
        {"_id": collection}, {"$inc": {"value": 1}}, upsert=True,
        return_document=ReturnDocument.AFTER, session=session)
    return counter["value"]


def prepare(db):
    db.users.create_index("email", unique=True)
    db.events.create_index("code_key", unique=True)
    db.sessions.create_index("expires", expireAfterSeconds=0)
    db.bookings.create_index("user_id")
    db.bookings.create_index("event_id")
    db.events.create_index("starts_at")
    db.counters.update_one({"_id": "bookings"}, {"$setOnInsert": {"value": 0}}, upsert=True)


def require_event(doc):
    if doc is None:
        raise HTTPException(404, "Event not found")
    return doc


def make_app(db):
    prepare(db)
    app = FastAPI(title="Ticket Book")

    def current(credentials=Depends(bearer)):
        session = credentials and db.sessions.find_one({
            "_id": token_digest(credentials.credentials), "expires": {"$gt": now()}})
        user = session and db.users.find_one({"_id": session["user_id"]})
        if not user:
            raise HTTPException(401, "Please sign in")
        return {"id": user["_id"], "email": user["email"], "admin": user["admin"]}

    def admin(user=Depends(current)):
        if not user["admin"]:
            raise HTTPException(403, "Administrator access required")

    @app.get("/api/health")
    def health():
        db.command("ping")
        return {"status": "ok"}

    @app.get("/api/me")
    def identity(user=Depends(current)):
        return user

    @app.post("/api/auth/register", status_code=201)
    def register(details: Credentials):
        email = details.email.lower()
        user = {"_id": next_id(db, "users"), "email": email, "admin": False,
                "password_hash": hash_password(details.password)}
        try:
            db.users.insert_one(user)
        except DuplicateKeyError:
            raise HTTPException(409, "Email already registered")
        return {"id": user["_id"], "email": email}

    @app.post("/api/auth/login")
    def login(details: Credentials):
        user = db.users.find_one({"email": details.email.lower()})
        if user:
            _, n, r, p, salt, digest = user["password_hash"].split("$")
            actual = hashlib.scrypt(details.password.encode(), salt=bytes.fromhex(salt), n=int(n), r=int(r), p=int(p))
            if hmac.compare_digest(actual.hex(), digest):
                token = secrets.token_urlsafe(32)
                db.sessions.insert_one({"_id": token_digest(token), "user_id": user["_id"],
                                        "expires": now() + timedelta(hours=8)})
                return {"access_token": token, "token_type": "bearer"}
        raise HTTPException(401, "Invalid credentials")

    @app.get("/api/events", dependencies=[Depends(current)])
    @app.get("/api/events/search", dependencies=[Depends(current)])
    def catalog(name: str = "", venue: str = "", category: str = "", date_from: date | None = None,
                date_to: date | None = None, min_price: Decimal | None = None, max_price: Decimal | None = None):
        dates = {"$gt": now()}
        if date_from:
            dates["$gte"] = datetime.combine(date_from, time.min, UTC)
        if date_to:
            dates["$lte"] = datetime.combine(date_to, time.max, UTC)
        query = {"starts_at": dates}
        for key, value in (("name", name), ("venue", venue), ("category", category)):
            if value:
                query[key] = {"$regex": re.escape(value), "$options": "i"}
        prices = {}
        if min_price is not None:
            prices["$gte"] = int((min_price * 100).to_integral_value(rounding=ROUND_CEILING))
        if max_price is not None:
            prices["$lte"] = int((max_price * 100).to_integral_value(rounding=ROUND_FLOOR))
        if prices:
            query["price_cents"] = prices
        return [output(doc) for doc in db.events.find(query).sort([("starts_at", 1), ("_id", 1)])]

    @app.get("/api/admin/overview", dependencies=[Depends(admin)])
    def overview():
        events = list(db.events.find({"starts_at": {"$gt": now()}}).sort("starts_at", 1))
        totals = db.bookings.aggregate([
            {"$match": {"status": "confirmed", "event_id": {"$in": [e["_id"] for e in events]}}},
            {"$group": {"_id": "$event_id", "count": {"$sum": "$tickets"}}},
        ])
        reserved = {row["_id"]: row["count"] for row in totals}
        return [dict(output(e), reserved=reserved.get(e["_id"], 0)) for e in events]

    @app.get("/api/discover")
    def discover():
        public_fields = ["description", "poster_url", "name", "category", "venue", "starts_at", "price_cents", "seats"]
        upcoming = db.events.find({"starts_at": {"$gt": now()}}, public_fields)
        return [output(doc) for doc in upcoming.sort([("starts_at", 1), ("_id", 1)])]

    @app.post("/api/events", status_code=201, dependencies=[Depends(admin)])
    def create(event: NewEvent):
        doc = {"_id": next_id(db, "events"), **event.model_dump(exclude_unset=True), "currency": "INR", "code_key": event.code.casefold()}
        try:
            db.events.insert_one(doc)
        except DuplicateKeyError:
            raise HTTPException(409, "Event code already exists")
        return output(doc)

    @app.put("/api/events/{event_id}", dependencies=[Depends(admin)])
    def update(event_id: int, event: EventDetails):
        fields = {**event.model_dump(exclude_unset=True), "currency": "INR", "code_key": event.code.casefold()}
        try:
            doc = db.events.find_one_and_update({"_id": event_id}, {"$set": fields}, return_document=True)
        except DuplicateKeyError:
            raise HTTPException(409, "Event code already exists")
        return output(require_event(doc))

    @app.post("/api/events/{event_id}/add-seats", dependencies=[Depends(admin)])
    def add(event_id: int, change: Seats):
        doc = db.events.find_one_and_update({"_id": event_id}, {"$inc": {"seats": change.seats}}, return_document=True)
        return output(require_event(doc))

    @app.delete("/api/events/{event_id}", status_code=204, dependencies=[Depends(admin)])
    def delete(event_id: int):
        def remove(s):
            if db.bookings.find_one({"event_id": event_id}, session=s):
                raise HTTPException(409, "This event has booking history")
            require_event(db.events.find_one_and_delete({"_id": event_id}, session=s))
        with db.client.start_session() as session:
            session.with_transaction(remove)

    @app.post("/api/events/{event_id}/book", status_code=201)
    def book(event_id: int, order: Order, user=Depends(current)):
        def reserve(s):
            criteria = {"_id": event_id, "starts_at": {"$gt": now()}, "seats": {"$gte": order.tickets}}
            if order.expected_price_cents is not None:
                criteria["price_cents"] = order.expected_price_cents
            event = db.events.find_one_and_update(
                criteria,
                {"$inc": {"seats": -order.tickets}}, session=s)
            if event is None:
                current_event = require_event(db.events.find_one({"_id": event_id}, session=s))
                if order.expected_price_cents is not None and current_event["price_cents"] != order.expected_price_cents:
                    raise HTTPException(409, "Ticket price changed. Review the new total before confirming.")
                raise HTTPException(409, "Event has started or too few seats are available")
            booking = {"_id": next_id(db, "bookings", s), "user_id": user["id"], "event_id": event_id,
                       "tickets": order.tickets, "currency": "INR", "total_cents": order.tickets * event["price_cents"],
                       "booked_at": now(), "status": "confirmed"}
            db.bookings.insert_one(booking, session=s)
            return output(booking)
        with db.client.start_session() as session:
            return session.with_transaction(reserve)

    @app.get("/api/bookings/me")
    def mine(user=Depends(current)):
        bookings = list(db.bookings.find({"user_id": user["id"]}).sort("_id", -1))
        if not bookings:
            return []
        event_ids = list({booking["event_id"] for booking in bookings})
        events = db.events.find({"_id": {"$in": event_ids}}, ["name", "venue", "starts_at"])
        details = {event.pop("_id"): event for event in events}
        return [output({**booking, **details[booking["event_id"]]}) for booking in bookings]

    @app.post("/api/bookings/{booking_id}/cancel")
    def cancel(booking_id: int, user=Depends(current)):
        def release(s):
            booking = db.bookings.find_one({"_id": booking_id}, session=s)
            if not booking:
                raise HTTPException(404, "Booking not found")
            if booking["user_id"] != user["id"]:
                raise HTTPException(403, "This booking belongs to another user")
            if booking["status"] == "cancelled":
                raise HTTPException(409, "Booking already cancelled")
            restored = db.events.update_one({"_id": booking["event_id"], "starts_at": {"$gt": now()}},
                                            {"$inc": {"seats": booking["tickets"]}}, session=s)
            if not restored.modified_count:
                raise HTTPException(409, "Event has already started")
            db.bookings.update_one({"_id": booking_id}, {"$set": {"status": "cancelled"}}, session=s)
            return output({**booking, "status": "cancelled"})
        with db.client.start_session() as session:
            return session.with_transaction(release)

    return app
