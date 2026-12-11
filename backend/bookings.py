from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from .auth import current_user
from .db import database
from .events import Positive, required

router = APIRouter()


class Order(BaseModel):
    tickets: Positive


@router.post("/api/events/{event_id}/book", status_code=201)
def book(event_id: int, order: Order, user=Depends(current_user)):
    with database() as db:
        # Take the write lock before reading inventory or the event clock.
        db.execute("BEGIN IMMEDIATE")
        event = required(db.execute("""SELECT *, julianday(starts_at)>julianday('now') AS upcoming
            FROM events WHERE id=?""", (event_id,)).fetchone())
        if not event["upcoming"]:
            raise HTTPException(409, "Event has already started")
        if order.tickets > event["seats"]:
            raise HTTPException(409, "Too few seats available")
        db.execute("UPDATE events SET seats=seats-? WHERE id=?", (order.tickets, event_id))
        row = db.execute("""INSERT INTO bookings(user_id,event_id,tickets,total_cents)
            VALUES(?,?,?,?) RETURNING *""",
            (user["id"], event_id, order.tickets, event["price_cents"] * order.tickets)).fetchone()
        return dict(row)


@router.get("/api/bookings/me")
def mine(user=Depends(current_user)):
    with database() as db:
        return [dict(row) for row in db.execute("""SELECT b.*, e.name, e.starts_at, e.venue
            FROM bookings b JOIN events e ON e.id=b.event_id WHERE b.user_id=? ORDER BY b.id DESC""",
            (user["id"],))]


@router.post("/api/bookings/{booking_id}/cancel")
def cancel(booking_id: int, user=Depends(current_user)):
    with database() as db:
        db.execute("BEGIN IMMEDIATE")
        booking = db.execute("""SELECT b.*, julianday(e.starts_at)>julianday('now') AS upcoming
            FROM bookings b JOIN events e ON e.id=b.event_id WHERE b.id=?""", (booking_id,)).fetchone()
        if booking is None:
            raise HTTPException(404, "Booking not found")
        if booking["user_id"] != user["id"]:
            raise HTTPException(403, "This booking belongs to another user")
        if booking["status"] == "cancelled":
            raise HTTPException(409, "Booking already cancelled")
        if not booking["upcoming"]:
            raise HTTPException(409, "Event has already started")
        db.execute("UPDATE events SET seats=seats+? WHERE id=?", (booking["tickets"], booking["event_id"]))
        return dict(db.execute("UPDATE bookings SET status='cancelled' WHERE id=? RETURNING *",
                               (booking_id,)).fetchone())
