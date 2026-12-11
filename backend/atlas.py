import os
from functools import lru_cache
from uuid import uuid4

from fastapi import HTTPException
from pymongo import MongoClient
from pymongo.errors import PyMongoError


def enabled():
    return bool(os.getenv("MONGODB_URI"))


@lru_cache(maxsize=1)
def client(uri):
    return MongoClient(uri, serverSelectionTimeoutMS=5000, timeoutMS=8000)


def collection():
    uri = os.getenv("MONGODB_URI")
    if not uri:
        raise HTTPException(503, "Atlas credentials are unavailable")
    return client(uri)[os.getenv("MONGODB_DATABASE", "ticket_book")]["credentials"]


def store(email, password_hash):
    key = uuid4().hex
    try:
        collection().insert_one({"_id": key, "email": email, "password_hash": password_hash})
    except PyMongoError:
        raise HTTPException(503, "Atlas credentials are unavailable") from None
    return "atlas:" + key


def resolve(value):
    if not value.startswith("atlas:"):
        return value
    try:
        record = collection().find_one({"_id": value.removeprefix("atlas:")})
    except PyMongoError:
        raise HTTPException(503, "Atlas credentials are unavailable") from None
    if record is None:
        raise HTTPException(503, "Credential record unavailable")
    return record["password_hash"]
