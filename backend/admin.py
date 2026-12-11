"""Promote an existing registered account from the local machine."""
import argparse
from .db import database


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("email")
    email = parser.parse_args().email.lower()
    with database() as db:
        user = db.execute("SELECT id FROM users WHERE email=?", (email,)).fetchone()
        if not user:
            parser.exit(1, "Register this account first.\n")
        db.execute("INSERT OR IGNORE INTO admins VALUES (?)", (user["id"],))
    print(f"Granted administrator access to {email}")


if __name__ == "__main__":
    main()
