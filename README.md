# Event Ticket Book

A full-stack event ticket booking system for the Incubyte assessment. Attendees can register, sign in, search upcoming events, reserve tickets and cancel their own bookings before the start time. Organizers can create, edit and delete events and release more seats.

## Run locally

Tested on Windows with Python 3.14, Node.js 22 and npm 10. Set MONGODB_URI in the Git-ignored atlas-credentials.env at the project root. The default Atlas database is ticket_book_render. Both local and Render writes affect the same data. From the repository root, start the API in PowerShell.

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python -m uvicorn backend.app:app
```

In a second terminal start the React and Tailwind frontend.

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Open http://127.0.0.1:5173 and choose **Create account**. To manage events, promote a registered account locally from the repository root, then reload the page.

```powershell
.\.venv\Scripts\python -m backend.admin your-email@example.com
```

Open **Manage events**, create an event with a future start time, then use **Explore** to book and **My bookings** to cancel. For a separate attendee session, open a private browser window and register a second account. The catalog starts empty. On macOS or Linux use `.venv/bin/python` and `npm` in the commands above.

## API and storage

Interactive request and response schemas are available at http://127.0.0.1:8000/docs. The Vite development server forwards API requests to port 8000. The API and admin command use MongoDB Atlas by default.

| Method | Route | Access |
| --- | --- | --- |
| POST | /api/auth/register, /api/auth/login | Public |
| GET | /api/me, /api/events, /api/events/search, /api/bookings/me | Signed-in user |
| POST | /api/events/{id}/book, /api/bookings/{id}/cancel | Signed-in user |
| POST | /api/events, /api/events/{id}/add-seats | Admin |
| PUT, DELETE | /api/events/{id} | Admin |

Login issues an eight-hour bearer token. Only the token digest is stored in Atlas. The client keeps the token in session storage. Atlas enforces case-insensitive event-code uniqueness. Prices use integer USD cents, including the booking total recorded when tickets are bought. Search price inputs use dollars. Event timestamps require an offset and are stored in UTC. Date filters use inclusive UTC calendar dates. Metadata edits preserve inventory. Deletion is restricted for events with booking history.

## Why the last seat can only sell once

MongoDB checks the start time and remaining seats as part of the decrement. The booking insert shares that transaction. If two writers conflict, PyMongo retries the transaction against current availability. The losing request receives HTTP 409. Cancellation checks ownership, status and time, then restores inventory and changes the booking status atomically.

## Tests and screenshots

```powershell
.\.venv\Scripts\python -m pytest -q --junitxml=docs/test-report.xml
cd frontend
npm.cmd run build
$env:BROWSER_CHANNEL = 'msedge'
$env:PLAYWRIGHT_JUNIT_OUTPUT_NAME = "../docs/browser-test-report.xml"
npm.cmd test -- --reporter=list,junit
```

The browser test uses installed Microsoft Edge. Alternatively, install Playwright Chromium with `npx playwright install chromium` and leave BROWSER_CHANNEL unset. The test starts its own API and frontend on ports 8018 and 5178 and uses a temporary SQLite file.

The [backend test report](docs/test-report.xml) records 12 passing cases. The [browser test report](docs/browser-test-report.xml) records one passing Edge journey covering registration, admin event creation, booking and cancellation. The journey captured the two screens below. The production frontend build also passed.

![Upcoming events and ticket selection](docs/events.png)
![Confirmed reservation in My bookings](docs/bookings.png)

## My AI Usage

OpenAI Codex assisted with the schema, FastAPI routes, React components, tests, local troubleshooting and documentation. The registration test ran against an empty route before implementation. Later commits added failing authentication, catalog, concurrent booking and browser tests before the corresponding features. Codex also added the optional Atlas credential store and tested the login migration with a simulated collection. Each assisted commit credits Codex.

The browser test caught a real integration issue that the API tests and frontend build missed. The Vite proxy intercepted a frontend module whose name began with the API prefix. Renaming the module let the browser load the app. The concurrency tests likewise use independent requests and database connections so the result depends on the transaction behavior. Review the commit history with `git log --oneline --reverse` and rerun these tests when preparing to discuss the implementation.

The [Codex conversation](prompts/codex-messages.jsonl) contains the original saved user and assistant message records from this assessment thread through the submission-preparation update, including the image attachments. Each line is one JSON record. The earlier Markdown excerpt covers only the first registration step.

## Atlas configuration

Create a database user with readWrite on ticket_book_render and allow the backend IP in Atlas. Put the completed connection string in MONGODB_URI in atlas-credentials.env locally and in Render's backend secrets. The optional TICKET_CLOUD_DATABASE setting must match across environments. Check /api/health after starting the server.

## Render Free deployment

The Render branch uses `backend.app:app` and the `ticket_book_render` Atlas database. Users, sessions, events and bookings persist in Atlas. Booking and cancellation run in retryable MongoDB transactions. The offline regression tests and browser fixture explicitly use backend.legacy_app with temporary SQLite files.

For an initial cutover, stop local writes. Run `python -m backend.migrate_atlas` from the project root to inspect counts, then append `--apply` to import. The importer resolves existing credential references, preserves IDs and admin roles, and commits the snapshot atomically. It refuses to overwrite existing records. Local and cloud data are independent after import. Use the cloud app for subsequent writes. Start the cloud API locally with `python -m uvicorn backend.app:app`. Promote a registered cloud user with `python -m backend.admin --atlas EMAIL`.

On Render choose New ? Blueprint, connect this repository and select codex/render-atlas. Enter the Atlas URI in the backend secret field. The [Blueprint](render.yaml) defines a free Python API and a React static site. Allow the API service's outbound IP ranges in Atlas. If Render assigns different hostnames, set FRONTEND_ORIGIN on the backend to the actual frontend HTTPS origin and VITE_API_ORIGIN on the site to the actual API HTTPS origin, then rebuild. Keep MONGODB_URI only on the backend.

Check /api/health on the API, then sign in on the site, book a future event and view My bookings. Redeploy the API and confirm the booking and inventory persist. The [Atlas test report](docs/atlas-test-report.xml) includes an isolated live test of event management, the last-seat race, repeat cancellation and reopening the application. To rerun it set RUN_ATLAS_TESTS=1 and ATLAS_TEST_URI to a replica-set URI with permission to create a temporary test database.
