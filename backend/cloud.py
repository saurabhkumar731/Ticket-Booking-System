"""Keep the original backend.cloud:app startup command working."""
from .app import app as app, db as db
