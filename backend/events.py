import sqlite3
from datetime import date, timezone
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, AwareDatetime, Field, StringConstraints
from .auth import current_user, require_admin
from .db import database

router = APIRouter(prefix="/api/events", dependencies=[Depends(current_user)])
admin = [Depends(require_admin)]
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=180)]
Positive = Annotated[int, Field(strict=True, ge=1, le=1000000)]


class EventDetails(BaseModel):
    code: Text
    name: Text
    venue: Text
    category: Text
    starts_at: AwareDatetime
    price_cents: int = Field(strict=True, ge=0, le=100000000)

    def parameters(self):
        return {**self.model_dump(), "starts_at": self.starts_at.astimezone(timezone.utc).isoformat()}


class NewEvent(EventDetails):
    seats: int = Field(strict=True, ge=0, le=1000000)


class Seats(BaseModel):
    seats: Positive


def required(row):
    if row is None:
        raise HTTPException(404, "Event not found")
    return dict(row)


@router.post("", status_code=201, dependencies=admin)
def create(event: NewEvent):
    with database() as db:
        row = db.execute("""INSERT INTO events(code,name,venue,category,starts_at,price_cents,seats)
            VALUES(:code,:name,:venue,:category,:starts_at,:price_cents,:seats)
            ON CONFLICT(code) DO NOTHING RETURNING *""", event.parameters()).fetchone()
        if row is None:
            raise HTTPException(409, "Event code already exists")
        return dict(row)


@router.get("")
@router.get("/search")
def catalog(name: str = "", venue: str = "", category: str = "", date_from: date | None = None,
            date_to: date | None = None, min_price: Decimal | None = None, max_price: Decimal | None = None):
    conditions = ["julianday(starts_at)>julianday('now')"]
    args = []
    for column, value in [("name", name), ("venue", venue), ("category", category)]:
        conditions.append(f"instr(lower({column}),lower(?))>0")
        args.append(value)
    for clause, value in [("date(starts_at)>=?", date_from), ("date(starts_at)<=?", date_to),
                          ("price_cents>=?", min_price * 100 if min_price is not None else None),
                          ("price_cents<=?", max_price * 100 if max_price is not None else None)]:
        if value is not None:
            conditions.append(clause)
            args.append(str(value))
    with database() as db:
        sql = "SELECT * FROM events WHERE " + " AND ".join(conditions) + " ORDER BY starts_at,id"
        return [dict(row) for row in db.execute(sql, args)]


@router.put("/{event_id}", dependencies=admin)
def update(event_id: int, event: EventDetails):
    with database() as db:
        try:
            return required(db.execute("""UPDATE events SET code=:code,name=:name,venue=:venue,
                category=:category,starts_at=:starts_at,price_cents=:price_cents WHERE id=:id RETURNING *""",
                {**event.parameters(), "id": event_id}).fetchone())
        except sqlite3.IntegrityError:
            raise HTTPException(409, "Event code already exists")


@router.post("/{event_id}/add-seats", dependencies=admin)
def add_seats(event_id: int, change: Seats):
    with database() as db:
        return required(db.execute("UPDATE events SET seats=seats+? WHERE id=? RETURNING *",
                                   (change.seats, event_id)).fetchone())


@router.delete("/{event_id}", status_code=204, dependencies=admin)
def delete(event_id: int):
    with database() as db:
        try:
            required(db.execute("DELETE FROM events WHERE id=? RETURNING id", (event_id,)).fetchone())
        except sqlite3.IntegrityError:
            raise HTTPException(409, "This event has booking history")
