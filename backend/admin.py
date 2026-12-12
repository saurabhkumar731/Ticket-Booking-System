"""Promote a registered MongoDB user."""
import argparse

from .atlas import database


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("email")
    parser.add_argument("--atlas", action="store_true", help=argparse.SUPPRESS)
    email = parser.parse_args().email.lower()
    result = database().users.update_one({"email": email}, {"$set": {"admin": True}})
    if not result.matched_count:
        parser.exit(1, "Register this account first.\n")
    print(f"Granted administrator access to {email}")


if __name__ == "__main__":
    main()
