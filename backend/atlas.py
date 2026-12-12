import os
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv(Path(__file__).resolve().parents[1] / "atlas-credentials.env", encoding="utf-8-sig")


@lru_cache
def connection():
    return MongoClient(os.environ["MONGODB_URI"], serverSelectionTimeoutMS=5000, timeoutMS=15000)


def database():
    return connection()[os.getenv("TICKET_CLOUD_DATABASE", "ticket_book_render")]
