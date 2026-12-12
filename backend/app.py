"""Start the Ticket Book API for local development and Render."""
import os

from fastapi.middleware.cors import CORSMiddleware

from .atlas import database
from .mongo_app import make_app


db = database()
app = make_app(db)

# Render hosts the frontend and API on separate origins.
frontend_origin = os.getenv("FRONTEND_ORIGIN")
if frontend_origin:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[frontend_origin.rstrip("/")],
        allow_methods=["GET", "POST", "PUT", "DELETE"],
        allow_headers=["Authorization", "Content-Type"],
    )
