# Ticket Book

Ticket Book lets people discover events, reserve tickets and cancel upcoming bookings. Organizers manage events and track seat availability. Prices are in Indian rupees. The app records reservations without collecting payments.

**React + Vite** serve the website. **FastAPI** handles permissions and booking rules. **MongoDB Atlas** is the only database for local development and Vercel.

[Run locally](#run-locally) · [Tests](#tests) · [Deploy on Vercel](#deploy-on-vercel)

## How it works

### Attendees

1. Open **Explore** without signing in. Drag the featured events carousel, search by event or venue, or choose a category. Quick filters include **Today**, **Tomorrow**, **This weekend** and **Under ₹500**.
2. Select a poster or **View tickets** to see the event details, price and remaining seats. Register or sign in before booking.
3. Choose a quantity, check the total in rupees and select **Confirm booking**.
4. Open **My bookings** to see **Upcoming**, **Completed** and **Cancelled** tickets. To release all seats for an upcoming booking, select **Cancel booking → Confirm cancellation**. Only the person who booked can cancel.

### Organizers

1. [Create an admin account](#4-create-the-first-admin) and open **Manage events → Create event**.
2. Enter a unique code, name, venue, category, future start time, price and seat count. Add an optional description and HTTPS poster link. Without a poster, the app selects a local photo or generates a graphic to avoid repeating a photo.
3. Select **Save event**. The event appears in **Explore**. The dashboard shows upcoming events, reserved tickets and remaining seats.
4. Manage events shows only upcoming events. Past events remain in Atlas for booking history. Edit event details or add seats as needed. Events with booking history cannot be deleted.

### What happens when someone books?

The [React website](frontend/Catalog.jsx) sends the event ID and ticket quantity to [FastAPI](backend/mongo_app.py). The API checks the signed-in user and calculates the total from the stored price. MongoDB saves the booking and subtracts the seats in one transaction. If either step fails, neither change is saved.

| Example | Booking status | Seats available |
| --- | --- | ---: |
| Admin publishes an event with 10 seats | — | 10 |
| Attendee books 2 tickets at ₹24.50 each | Confirmed for ₹49.00 | 8 |
| Attendee cancels | Cancelled | 10 |
| Attendee tries to cancel again | Rejected | 10 |

- **The price changes during checkout.** The website sends the displayed unit price in paise as `expected_price_cents`. MongoDB checks it when reserving seats. A mismatch returns `409` without taking seats. The user can review the updated price and confirm again. API clients sending only `tickets` use the current stored price.
- **The event starts during checkout.** The dialog disables confirmation and the API independently checks the start time. Admin create and edit requests require a future date with a time zone. The website filters dates in the browser’s local time. The API search endpoint uses UTC date boundaries.
- **Two people want the last seat.** MongoDB checks availability as it subtracts seats. One booking succeeds. The other request receives `409 Conflict` because zero seats remain.
- **Two requests cancel the same booking.** The status change and seat return succeed or fail together. The second request sees a cancelled booking and receives `409 Conflict`. Seats return exactly once.

### What Atlas stores

| Collection | Purpose |
| --- | --- |
| `users` | Email, salted password hash and admin access |
| `sessions` | Token hashes and expiry times for eight-hour sessions |
| `events` | Event details, price in paise and available seats |
| `bookings` | User and event IDs, quantity, original total, booking time and status |
| `counters` | Numeric IDs for new records |

## Screenshots

![Explore with four upcoming events](docs/explore.png)

| Screen | Desktop | Mobile |
| --- | --- | --- |
| Explore | [Current events](docs/explore.png) | [Current events](docs/explore-mobile.png) |
| Sign in | [Login](docs/sign-in.png) | [Login](docs/sign-in-mobile.png) |
| Featured event | [Homepage](docs/homepage.png) | [Homepage](docs/homepage-mobile.png) |
| Ticket selection | [Event card](docs/events.png) | [Event card](docs/mobile.png) |

[Create an event](docs/manage.png) · [Confirm tickets](docs/confirm-booking.png) · [My bookings](docs/bookings.png) · [Cancel tickets](docs/confirm-cancellation.png)

The Explore screenshots show the local catalogue. The other screens use a temporary test database.

## Run locally

Use Python 3.14, Node.js 22, npm 10 and MongoDB Atlas. Run the PowerShell commands from the folder containing `requirements.txt`.

### 1. Connect Atlas

Allow your IP in Atlas and create a database user with read and write access. Save your connection string in the Git-ignored file `atlas-credentials.env` beside `requirements.txt`. [Atlas setup guide](https://www.mongodb.com/docs/atlas/driver-connection/)

```dotenv
MONGODB_URI=mongodb+srv://USERNAME:PASSWORD@YOUR-CLUSTER.mongodb.net/
TICKET_CLOUD_DATABASE=ticket_book_render
```

[The backend](backend/atlas.py) loads this file automatically. Keep it out of Git and the React frontend. Local and deployed apps share records when they use the same cluster and database name. For separate development data, set the local database name to `ticket_book_dev` before starting the API.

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

### Optional demo events

Run `.\.venv\Scripts\python.exe -m backend.seed` from the project root to add six example events to the configured Atlas database. Use a development database. Running it again skips existing demo codes.

## Tests

The saved reports cover 23 passing tests. The Vercel entry point was tested separately using a temporary Atlas database.

| Suite | Passed | Report |
| --- | ---: | --- |
| FastAPI and MongoDB | 17 | [Backend](docs/test-report.xml) |
| Playwright in Edge | 4 | [Browser](docs/browser-test-report.xml) |
| Vercel API entry point (local) | 1 | [Entry point](docs/vercel-test-report.xml) |
| Poster selection | 1 | [Posters](docs/poster-test-report.xml) |

The [Atlas restart test](docs/atlas-test-report.xml) is also included in the 17 backend tests. The [concurrency tests](tests/test_bookings.py) check the last seat and repeat cancellation.

The backend and browser suites create and remove temporary MongoDB databases. Use a test connection with those permissions. The browser tests use Microsoft Edge and cover the booking flow, carousel navigation and returning to Explore without another fetch.

```powershell
.\.venv\Scripts\python.exe -m pytest -q --ignore=tests/test_vercel.py --junitxml=docs/test-report.xml
.\.venv\Scripts\python.exe -m pytest tests/test_vercel.py -q --junitxml=docs/vercel-test-report.xml
.\.venv\Scripts\python.exe -m pytest tests/test_atlas.py -q --junitxml=docs/atlas-test-report.xml
cd frontend
node --test --test-reporter=junit --test-reporter-destination=../docs/poster-test-report.xml posters.test.js
npm.cmd run build
$env:BROWSER_CHANNEL = 'msedge'
$env:PLAYWRIGHT_JUNIT_OUTPUT_NAME = '../docs/browser-test-report.xml'
npm.cmd test -- --timeout=60000 --reporter=list,junit
```

## Deploy on Vercel

1. Import the GitHub repository into Vercel. Keep the **Root Directory** at the repository root and choose **Other** as the framework preset. Use the settings in [vercel.json](vercel.json).
2. In **Settings → Environment Variables**, add `MONGODB_URI` as a server-side secret and set `TICKET_CLOUD_DATABASE` to the database name in your local Atlas settings. The existing default `ticket_book_render` is just a database name. Changing it selects a different database. Use separate data for preview deployments.
3. Configure Atlas network access for the deployment. Check [Vercel outbound connectivity](https://vercel.com/guides/how-to-allowlist-deployment-ip-address) before choosing a plan. Your local IP entry only covers your local connection.
4. Deploy and open `/api/health` on the deployed domain. Expect `{"status":"ok"}`. Check Explore and sign in to verify your events.

The build publishes `frontend/dist`. Requests under `/api/` go to [FastAPI](api/index.py) on the same domain. Leave `VITE_API_ORIGIN` unset. Keep Atlas credentials out of the frontend, repository and build logs. Local development still uses the Vite proxy and Uvicorn.

Additional photos from Unsplash include [football](https://images.unsplash.com/photo-1574629810360-7efbbe195018) and [cricket](https://images.unsplash.com/photo-1531415074968-036ba1b575da).

## My AI Usage

I used OpenAI Codex to help write tests, implement the FastAPI routes and React screens, move storage to MongoDB Atlas, troubleshoot local setup and prepare this README.

The first registration test expected HTTP 201 and received 404 because the route was missing. After registration passed, password hashing moved into its own function. The Git history preserves those steps. Run `git log --oneline --reverse` to follow the changes.

AI helped me turn edge cases into repeatable tests. One example was a timing issue in the browser. A booking could succeed while **My bookings** still looked empty. The browser test exposed the problem, and refreshing the active view after each write fixed it. That experience showed why I need to check what the user actually sees as well as what the API returns.

Codex also helped reproduce and fix three issues with regression tests. A past event could disappear immediately after saving, a price could change during checkout, and early morning events could be excluded by a local date filter. The tests failed before the fixes and passed afterward.

The [readable transcript](prompts/conversation.md) and [message export with screenshots](prompts/codex-messages.jsonl) include this Codex conversation through the December 12 correctness review. The JSONL contains user and assistant messages extracted from the session, with database credentials masked. The Markdown file is a reading copy.

**Attribution note.** Codex assisted with the application, UI and testing changes in `f8e0fdb`, `4da92f0` and `e718f97`. Those commits lack the required co-author trailer. This disclosure does not change their Git metadata.
