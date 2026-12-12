"""Ticket Book API shared by local Uvicorn and Vercel."""
from .atlas import database
from .mongo_app import make_app


app = make_app(database())
