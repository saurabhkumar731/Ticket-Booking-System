# Event Ticket Book

Organizers publish events. Attendees search for upcoming events, book tickets and manage their reservations.

## How it works

1. **Sign in.** A user registers with an email and password. FastAPI stores a salted password hash in MongoDB Atlas. On login, the browser receives an eight-hour access token.
2. **Publish an event.** An admin opens **Manage events**, enters a unique event code, name, venue, category, start time, price and seat count, then clicks **Save event**.
3. **Find an event.** Attendees open **Explore** and filter upcoming events by name, venue, category, date or price.
4. **Book tickets.** The attendee selects a quantity and clicks **Book tickets**. FastAPI checks that the event has yet to start and enough seats remain. MongoDB saves the booking and reduces availability in one transaction.
5. **View or cancel.** **My bookings** shows the confirmation and total price at the time of booking. Only the person who booked can cancel before the event starts. Cancellation returns the seats and keeps the record in the booking history.

| Example | Booking status | Seats available |
| --- | --- | ---: |
| Admin publishes an event with 10 seats | — | 10 |
| Attendee books 2 tickets at $24.50 each | Confirmed for $49.00 | 8 |
| Attendee cancels | Cancelled | 10 |
| Attendee tries to cancel again | Rejected | 10 |

### How the app prevents booking errors

The [React frontend](frontend/Catalog.jsx) sends requests to [FastAPI](backend/mongo_app.py). FastAPI checks permissions and applies the booking rules. [MongoDB Atlas](backend/atlas.py) stores users, sessions, events and bookings. React refreshes the current screen after each successful change.

- **Two people want the last seat.** MongoDB checks availability as it subtracts seats. One booking succeeds. The other request receives `409 Conflict` because zero seats remain.
- **Two requests cancel the same booking.** The status change and seat return succeed or fail together. The second request sees a cancelled booking and receives `409 Conflict`. Seats return exactly once.

![Explore with ticket selection](docs/events.png)

![Confirmed reservation in My bookings](docs/bookings.png)

## Run locally

Use Python 3.14, Node.js 22, npm 10 and MongoDB Atlas. Run the PowerShell commands from the folder containing `requirements.txt`.

### 1. Connect Atlas

Allow your IP in Atlas and create a database user with read and write access. Save your connection string in the Git-ignored file `atlas-credentials.env` beside `requirements.txt`. [Atlas setup guide](https://www.mongodb.com/docs/atlas/driver-connection/)

```dotenv
MONGODB_URI=mongodb+srv://USERNAME:PASSWORD@YOUR-CLUSTER.mongodb.net/
TICKET_CLOUD_DATABASE=ticket_book_render
```

Local and deployed apps share records when they use the same cluster and database name.

### 2. Install dependencies once

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
cd frontend
npm.cmd ci
cd ..
```

### 3. Start the app

**Terminal 1 — API.** Run from the project root and wait for `Application startup complete`.

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app:app --reload
```

**Terminal 2 — website.** Open a second terminal at the project root.

```powershell
cd frontend
npm.cmd run dev
```

Open the **Local** link printed by Vite, usually [Ticket Book on port 5173](http://127.0.0.1:5173). Keep both terminals running. Press **Ctrl+C** in each to stop them. On your next visit, repeat just step 3.

[API documentation](http://127.0.0.1:8000/docs) · [Database health check](http://127.0.0.1:8000/api/health)

### 4. Create the first admin

Register on the website. In a third terminal at the project root, enter the email you registered.

```powershell
$email = Read-Host "Registered email"
.\.venv\Scripts\python.exe -m backend.admin "$email"
```

Refresh the website and open **Manage events**. Save an event with a future start time. Open a private browser window and register a second account to try booking as an attendee.

## Tests

The saved reports show [12 passing backend tests](docs/test-report.xml) and [one passing browser test](docs/browser-test-report.xml). The [concurrency tests](tests/test_bookings.py) check the last seat and repeat cancellation.

Both suites create and remove temporary MongoDB databases. Use a test connection with those permissions. The browser test below uses Microsoft Edge.

```powershell
.\.venv\Scripts\python.exe -m pytest -q --junitxml=docs/test-report.xml
cd frontend
npm.cmd run build
$env:BROWSER_CHANNEL = 'msedge'
$env:PLAYWRIGHT_JUNIT_OUTPUT_NAME = '../docs/browser-test-report.xml'
npm.cmd test -- --reporter=list,junit
```

## Deploy on Render

The [Render Blueprint](render.yaml) defines a Python web service and a React static site. In Render, select **New → Blueprint**, connect this repository and select `main`. Enter `MONGODB_URI` as a backend secret and allow the service's outbound IP ranges in Atlas.

Check the hostnames Render assigns. Set `FRONTEND_ORIGIN` on the API to the site's HTTPS origin and `VITE_API_ORIGIN` on the static site to the API's HTTPS origin. Rebuild the frontend after changing its environment. Test a booking, restart the backend and confirm the booking and seat count persist.

## My AI Usage

I used OpenAI Codex to help write tests, implement the FastAPI routes and React screens, move storage to MongoDB Atlas, troubleshoot local setup and prepare this README.

The first registration test expected HTTP 201 and received 404 because the route was missing. After registration passed, password hashing moved into its own function. The Git history preserves those steps. Run `git log --oneline --reverse` to follow the changes.

AI helped me turn edge cases into repeatable tests. One example was a timing issue in the browser. A booking could succeed while **My bookings** still looked empty. The browser test exposed the problem, and refreshing the active view after each write fixed it. That experience showed why I need to check what the user actually sees as well as what the API returns.

The [saved Codex conversation](prompts/codex-messages.jsonl) includes the original messages and attachments through the initial assessment preparation. Later development conversations still need to be added for the final submission.
