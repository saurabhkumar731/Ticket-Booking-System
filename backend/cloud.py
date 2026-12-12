import os

from fastapi.middleware.cors import CORSMiddleware

from .atlas import database
from .mongo_app import make_app

db = database()
app = make_app(db)
if origin := os.getenv("FRONTEND_ORIGIN"):
    app.add_middleware(CORSMiddleware, allow_origins=[origin.rstrip("/")],
                       allow_methods=["GET", "POST", "PUT", "DELETE"],
                       allow_headers=["Authorization", "Content-Type"])
