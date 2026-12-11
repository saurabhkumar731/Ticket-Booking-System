"""Copy a consistent local snapshot into a dedicated Atlas database, preserving IDs."""
import argparse
import hashlib
import os
import sqlite3
from contextlib import closing
from datetime import UTC, datetime
from pathlib import Path

from bson import json_util
from dotenv import load_dotenv

from . import atlas
from .mongo_app import prepare


def read_snapshot(sql):
    admins = {r[0] for r in sql.execute("SELECT user_id FROM admins")}
    tables = {}
    for name in ("users", "events", "bookings", "sessions"):
        rows = []
        for row in sql.execute(f"SELECT * FROM {name} ORDER BY 1"):
            doc = dict(row)
            if name == "sessions":
                doc["_id"] = doc.pop("digest")
                doc["expires"] = datetime.fromtimestamp(doc["expires"], UTC)
            else:
                doc["_id"] = doc.pop("id")
            if name == "users":
                doc["admin"] = doc["_id"] in admins
                doc["password_hash"] = atlas.resolve(doc["password_hash"])
            if name == "events":
                doc["code_key"] = doc["code"].casefold()
                doc["starts_at"] = datetime.fromisoformat(doc["starts_at"])
            if name == "bookings":
                doc["booked_at"] = datetime.fromisoformat(doc["booked_at"])
            rows.append(doc)
        tables[name] = rows
    return tables


def migrate():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    load_dotenv(Path(__file__).resolve().parents[1] / "atlas-credentials.env", encoding="utf-8-sig")
    source = Path(os.getenv("TICKET_DATABASE", "tickets.sqlite3")).resolve(strict=True)
    db = atlas.client(os.environ["MONGODB_URI"])[os.getenv("TICKET_CLOUD_DATABASE", "ticket_book_render")]
    with closing(sqlite3.connect(source.as_uri() + "?mode=rw", uri=True)) as sql:
        sql.row_factory = sqlite3.Row
        sql.execute("BEGIN IMMEDIATE")
        tables = read_snapshot(sql)
        digest = hashlib.sha256(json_util.dumps(tables, sort_keys=True).encode()).hexdigest()
        print("Source records:", {name: len(rows) for name, rows in tables.items()})
        if not args.apply:
            return
        prepare(db)
        # Pre-create collections before the transaction (required on some cluster tiers).
        names = db.list_collection_names()
        if "imports" not in names:
            db.create_collection("imports")

        def copy(session):
            previous = db.imports.find_one({"_id": "sqlite"}, session=session)
            if previous:
                if previous["digest"] != digest:
                    raise RuntimeError("Source changed since import. Reconcile before importing again.")
                return
            for name, rows in tables.items():
                if db[name].find_one({}, {"_id": 1}, session=session):
                    raise RuntimeError(f"Destination {name} already contains data. Import stopped.")
                if rows:
                    db[name].insert_many([dict(row) for row in rows], session=session)
                if name != "sessions":
                    maximum = max((row["_id"] for row in rows), default=0)
                    db.counters.update_one({"_id": name}, {"$max": {"value": maximum}}, upsert=True, session=session)
                if db[name].count_documents({}, session=session) != len(rows):
                    raise RuntimeError(f"Count mismatch in {name}")
            db.imports.insert_one({"_id": "sqlite", "digest": digest}, session=session)

        with db.client.start_session() as session:
            session.with_transaction(copy)
        print("Verified import marker:", db.imports.find_one({"_id": "sqlite"})["digest"] == digest)


if __name__ == "__main__":
    migrate()
