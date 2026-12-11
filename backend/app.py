from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from . import auth, bookings, events

load_dotenv(Path(__file__).resolve().parents[1] / "atlas-credentials.env", encoding="utf-8-sig")

app = FastAPI(title="Ticket Book")
app.include_router(auth.router)
app.include_router(events.router)
app.include_router(bookings.router)

