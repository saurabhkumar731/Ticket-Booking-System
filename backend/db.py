import os
import sqlite3
from contextlib import contextmanager, closing


@contextmanager
def database():
    with closing(sqlite3.connect(os.getenv("TICKET_DATABASE", "tickets.sqlite3"), timeout=15)) as db:
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys=ON")
        db.executescript("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS events (
                id INTEGER PRIMARY KEY, code TEXT NOT NULL COLLATE NOCASE UNIQUE,
                name TEXT NOT NULL, venue TEXT NOT NULL, category TEXT NOT NULL,
                starts_at TEXT NOT NULL, price_cents INTEGER NOT NULL, seats INTEGER NOT NULL CHECK(seats>=0)
            );
            CREATE TABLE IF NOT EXISTS bookings (
                id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users,
                event_id INTEGER NOT NULL REFERENCES events, tickets INTEGER NOT NULL CHECK(tickets>0),
                total_cents INTEGER NOT NULL, booked_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
                status TEXT NOT NULL DEFAULT 'confirmed' CHECK(status IN ('confirmed','cancelled'))
            );
            CREATE TABLE IF NOT EXISTS admins (user_id INTEGER PRIMARY KEY REFERENCES users);
            CREATE TABLE IF NOT EXISTS sessions (
                digest TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users, expires INTEGER NOT NULL
            );
        """)
        with db:
            yield db


