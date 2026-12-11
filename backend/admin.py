"""Promote an existing registered account from the local machine."""
import argparse
from .db import database


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("email")
    parser.add_argument("--atlas", action="store_true", help="Promote in the cloud deployment database")
    parser.add_argument("--sqlite", action="store_true", help="Use the legacy SQLite test database")
    options = parser.parse_args()
    if options.sqlite and options.atlas:
        parser.error("Choose one storage backend")
    email = options.email.lower()
    if not options.sqlite:
        from .cloud import db
        result = db.users.update_one({"email": email}, {"$set": {"admin": True}})
        if not result.matched_count:
            parser.exit(1, "Register this account first.\n")
        print(f"Granted administrator access to {email}")
        return
    with database() as db:
        user = db.execute("SELECT id FROM users WHERE email=?", (email,)).fetchone()
        if not user:
            parser.exit(1, "Register this account first.\n")
        db.execute("INSERT OR IGNORE INTO admins VALUES (?)", (user["id"],))
    print(f"Granted administrator access to {email}")


if __name__ == "__main__":
    main()

