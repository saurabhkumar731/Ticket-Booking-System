"""Optional demo catalogue. Run with python -m backend.seed."""
from datetime import timedelta

from pymongo.errors import DuplicateKeyError

from .atlas import database
from .events import NewEvent
from .mongo_app import next_id, now, prepare


SAMPLES = [
    ("JAZZ", "Indigo Jazz Quartet", "Blue Room, Delhi", "Jazz", 499, "An intimate set of swing and original compositions."),
    ("STAGE", "The Last Local", "Studio Nine, Mumbai", "Theatre", 350, "A Hindi comedy about three strangers on the last train home."),
    ("RUN", "Lakeside 5K", "Lake Park, Bengaluru", "Sports", 299, "A community run along the lake. Walkers are welcome."),
    ("TECH", "Design Lab", "Maker House, Pune", "Workshop", 450, "Bring a laptop and turn a sketch into a working prototype."),
    ("LIVE", "Sunset Sessions", "Palm Gardens, Goa", "Music", 899, "Acoustic indie bands play an open-air sunset set."),
    ("DJ", "Neon Nights", "The Loft, Hyderabad", "Nightlife", 749, "A late evening of house music and live visuals."),
]


def seed(db):
    prepare(db)
    created = 0
    for day, (key, name, venue, category, price, description) in enumerate(SAMPLES, 1):
        code = "DEMO-" + key
        if db.events.find_one({"code_key": code.casefold()}):
            continue
        event = NewEvent(code=code, name=name, venue=venue, category=category,
                         starts_at=now() + timedelta(days=day), price_cents=price * 100,
                         seats=80, description=description)
        try:
            db.events.insert_one({"_id": next_id(db, "events"), **event.model_dump(),
                                  "code_key": code.casefold(), "currency": "INR"})
            created += 1
        except DuplicateKeyError:
            continue
    return created


if __name__ == "__main__":
    print("Sample events created", seed(database()))
