from fastapi import FastAPI
from . import auth, bookings, events

app = FastAPI(title="Ticket Book")
app.include_router(auth.router)
app.include_router(events.router)
app.include_router(bookings.router)
