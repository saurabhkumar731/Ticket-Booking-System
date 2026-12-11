from fastapi import FastAPI
from . import auth

app = FastAPI(title="Ticket Book")
app.include_router(auth.router)
from . import events
app.include_router(events.router)
