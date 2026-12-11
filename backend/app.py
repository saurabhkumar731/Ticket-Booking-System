import hashlib
import os
import sqlite3
from contextlib import closing

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

app = FastAPI()


class Registration(BaseModel):
    email: str = Field(pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$", max_length=254)
    password: str = Field(min_length=8, max_length=256)


@app.post("/api/auth/register", status_code=201)
def register(details: Registration):
    salt = os.urandom(16)
    digest = hashlib.scrypt(details.password.encode(), salt=salt, n=16384, r=8, p=1)
    password_hash = f"scrypt$16384$8$1${salt.hex()}${digest.hex()}"
    email = details.email.lower()
    with closing(sqlite3.connect(os.getenv("TICKET_DATABASE", "tickets.sqlite3"))) as db, db:
        db.execute("""CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL
        )""")
        cursor = db.execute(
            "INSERT INTO users (email, password_hash) VALUES (?, ?) ON CONFLICT(email) DO NOTHING",
            (email, password_hash),
        )
        if cursor.rowcount == 0:
            raise HTTPException(409, "Email already registered")
        return {"id": cursor.lastrowid, "email": email}
