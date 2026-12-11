import hashlib
import hmac
import secrets
import time

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field

from . import atlas
from .db import database
from .passwords import hash_password

router = APIRouter()
bearer = HTTPBearer(auto_error=False)


class Credentials(BaseModel):
    email: str = Field(pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$", max_length=254)
    password: str = Field(min_length=8, max_length=256)


@router.post("/api/auth/register", status_code=201)
def register(details: Credentials):
    email = details.email.lower()
    password_hash = hash_password(details.password)
    with database() as db:
        cursor = db.execute(
            "INSERT INTO users (email, password_hash) VALUES (?, ?) ON CONFLICT(email) DO NOTHING",
            (email, "pending" if atlas.enabled() else password_hash),
        )
        if cursor.rowcount == 0:
            raise HTTPException(409, "Email already registered")
        if atlas.enabled():
            reference = atlas.store(email, password_hash)
            db.execute("UPDATE users SET password_hash=? WHERE id=?", (reference, cursor.lastrowid))
        return {"id": cursor.lastrowid, "email": email}


def token_digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


@router.post("/api/auth/login")
def login(details: Credentials):
    with database() as db:
        user = db.execute("SELECT * FROM users WHERE email=?", (details.email.lower(),)).fetchone()
        if user is None:
            raise HTTPException(401, "Invalid credentials")
        _, n, r, p, salt, expected = atlas.resolve(user["password_hash"]).split("$")
        actual = hashlib.scrypt(details.password.encode(), salt=bytes.fromhex(salt), n=int(n), r=int(r), p=int(p))
        if not hmac.compare_digest(actual.hex(), expected):
            raise HTTPException(401, "Invalid credentials")
        if atlas.enabled() and not user["password_hash"].startswith("atlas:"):
            # Claim the local row before copying its hash so concurrent logins migrate it once.
            claimed = db.execute("UPDATE users SET password_hash=password_hash WHERE id=? AND password_hash=?",
                                 (user["id"], user["password_hash"]))
            if claimed.rowcount:
                reference = atlas.store(user["email"], user["password_hash"])
                db.execute("UPDATE users SET password_hash=? WHERE id=?", (reference, user["id"]))
        token = secrets.token_urlsafe(32)
        db.execute("INSERT INTO sessions VALUES (?, ?, ?)", (token_digest(token), user["id"], int(time.time()) + 28800))
        return {"access_token": token, "token_type": "bearer"}


def current_user(credentials: HTTPAuthorizationCredentials | None = Depends(bearer)):
    with database() as db:
        row = db.execute("""
            SELECT u.id, u.email, a.user_id IS NOT NULL AS admin FROM sessions s
            JOIN users u ON u.id=s.user_id LEFT JOIN admins a ON a.user_id=u.id
            WHERE s.digest=? AND s.expires>unixepoch()
        """, (token_digest(credentials.credentials) if credentials else "",)).fetchone()
    if row is None:
        raise HTTPException(401, "Please sign in")
    return {**dict(row), "admin": bool(row["admin"])}


def require_admin(user=Depends(current_user)):
    if not user["admin"]:
        raise HTTPException(403, "Administrator access required")


@router.get("/api/me")
def identity(user=Depends(current_user)):
    return user


