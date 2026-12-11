# Event Ticket Booking System

The first feature registers an attendee through FastAPI and saves the account in a SQLite file. The API returns the new ID and email. Passwords are salted and hashed with scrypt. SQLite enforces uniqueness on the normalized email.

## Run locally

From this directory on Windows with Python 3.14 installed, run:

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python -m uvicorn backend.app:app
```

Open http://127.0.0.1:8000/docs and try POST /api/auth/register with `{"email":"dev@example.com","password":"ticket-example-123"}`. Expect HTTP 201 on success and 409 for an existing account. The default database is tickets.sqlite3 in the working directory. Set TICKET_DATABASE to choose another file.

## Test and discuss

Run `.\.venv\Scripts\python -m pytest -q --junitxml=docs/test-report.xml`. The registration test sends an HTTP request through FastAPI and opens a separate connection to a temporary database to verify that the account survived the request. Each run gets its own file. See [the test report](docs/test-report.xml).

The red commit got 404 where the test expected 201. The green commit introduced the route and database write. The refactor moved hashing into its own function so future login code can share the password format. The same test passes across that refactor.

## Upcoming features

Login and token authentication come next. Event management, search, bookings, the React and Tailwind interface, and final screenshots are pending.

For the last-seat test, start two independent requests for one seat. Expect one confirmed booking, one rejection, and zero seats left. Implement a conditional seat decrement and booking insert in the same database transaction.

For cancellation, test two requests against the same confirmed booking. Only the transaction that changes the owner's booking from confirmed to cancelled before the event starts may restore seats. Verify the final inventory and booking status.

## My AI Usage

OpenAI Codex read the assessment, wrote and ran the registration test before implementing its route, extracted the hashing function, and prepared the test report and documentation. Each assisted commit credits Codex. The red run exposed a missing endpoint and the green run verified persistence. That evidence covers one successful registration. Duplicate registration and invalid input still need focused tests. The candidate's own reflection can be added after reviewing and running the feature.
