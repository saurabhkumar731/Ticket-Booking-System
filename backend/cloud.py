"""Render entry point. Importing this module requires an Atlas URI."""
import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi.middleware.cors import CORSMiddleware

from .atlas import client
from .mongo_app import make_app

load_dotenv(Path(__file__).resolve().parents[1] / "atlas-credentials.env", encoding="utf-8-sig")
db = client(os.environ["MONGODB_URI"])[os.getenv("TICKET_CLOUD_DATABASE", "ticket_book_render")]
app = make_app(db)
if origin := os.getenv("FRONTEND_ORIGIN"):
    app.add_middleware(CORSMiddleware, allow_origins=[origin.rstrip("/")],
                       allow_methods=["GET", "POST", "PUT", "DELETE"],
                       allow_headers=["Authorization", "Content-Type"])
