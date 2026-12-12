import React, { useState } from "react";
import { api, money, when } from "./client";
import CalendarDays from "lucide-react/icons/calendar-days";
import MapPin from "lucide-react/icons/map-pin";
import ChevronLeft from "lucide-react/icons/chevron-left";
import ChevronRight from "lucide-react/icons/chevron-right";
import ArrowRight from "lucide-react/icons/arrow-right";
import SlidersHorizontal from "lucide-react/icons/sliders-horizontal";
import Ticket from "lucide-react/icons/ticket";

function poster(event) {
  const title = (event.category + " " + event.name).toLowerCase();
  const category = [
    ["jazz", /jazz|blues/],
    ["sports", /sport|marathon|football|cricket|run\b/],
    ["talk", /conference|workshop|seminar|tech/],
    ["theatre", /theat|drama|comedy|play\b/],
    ["music", /music|concert|fest/],
  ].find(([, pattern]) => pattern.test(title));
  return "/images/" + (category?.[0] || "concert") + ".jpg";
}

function Details({ item }) {
  return (
    <div className="details">
      <h2>{item.name}</h2>
      <p>
        <CalendarDays />
        {when(item.starts_at)}
      </p>
      <p>
        <MapPin />
        {item.venue}
      </p>
    </div>
  );
}

function EventCard({ event, run, refresh, now, user, login }) {
  const [count, setCount] = useState("1");
  const [busy, setBusy] = useState(false);
  const started = Date.parse(event.starts_at) <= now;
  const date = new Date(event.starts_at);
  async function book(e) {
    e.preventDefault();
    if (!user) return login();
    if (busy) return;
    setBusy(true);
    await run(async () => {
      await api("/events/" + event.id + "/book", "POST", {
        tickets: Number(count),
      });
      setCount("1");
      refresh();
    }, "Tickets booked. View them in My bookings.");
    setBusy(false);
  }
  return (
    <article className="card" id={"event-" + event.id}>
      <div className="poster">
        <img src={poster(event)} alt="" loading="lazy" decoding="async" />
        <div className="date">
          <small>{date.toLocaleString("en", { month: "short" })}</small>
          {date.getDate()}
        </div>
      </div>
      <div className="body">
        <div className="spread">
          <span className="tag">{event.category}</span>
          <span className="seats">
            {started
              ? "Started"
              : event.seats
                ? event.seats + " seats left"
                : "Sold out"}
          </span>
        </div>
        <Details item={event} />
        <form onSubmit={book}>
          <div className="spread">
            <div>
              <strong>{money(event.price_cents)}</strong> / ticket
            </div>
            <label>
              Tickets{" "}
              <input
                type="number"
                min="1"
                max={event.seats}
                value={count}
                required
                disabled={!event.seats || started}
                onChange={(e) => setCount(e.target.value)}
              />
            </label>
          </div>
          <button disabled={busy || !event.seats || started}>
            <Ticket />
            {busy
              ? "Booking…"
              : started
                ? "Event started"
                : event.seats
                  ? "Book tickets"
                  : "Sold out"}
            {event.seats > 0 && !started && Number(count) > 1
              ? " · " + money(event.price_cents * Number(count))
              : ""}
          </button>
        </form>
      </div>
    </article>
  );
}

const collections = [
  ["Music", "music", /music|concert|fest|jazz|band|dj|singer/i],
  ["Sports", "sports", /sport|cricket|marathon|football|race/i],
  ["Theatre", "theatre", /theat|drama|play|comedy/i],
  ["Workshops", "talk", /workshop|conference|tech|seminar/i],
  ["Nightlife", "concert", /night|club|party|dj/i],
  ["Jazz", "jazz", /jazz|blues/i],
];

function Feature({ events, user, login, choose }) {
  const [index, setIndex] = useState(0);
  const slides = events.slice(0, 6);
  const length = slides.length || collections.length;
  const current = index % length;
  const event = slides[current];
  const [category, image] = collections[current];
  const photo = event ? poster(event) : "/images/" + image + ".jpg";
  function action() {
    if (!event) {
      choose(category);
      return;
    }
    if (!user) {
      login();
      return;
    }
    const card = document.getElementById("event-" + event.id);
    card?.scrollIntoView({ block: "center", behavior: "smooth" });
    card?.querySelector("input")?.focus({ preventScroll: true });
  }
  return (
    <section
      className="feature"
      aria-label="Featured events"
      style={{ "--photo": "url(" + photo + ")" }}
    >
      <div className="showcase">
        <div className="story">
          <small>{event ? event.category : "Explore " + category}</small>
          <h2>
            {event?.name ||
              [
                "Live music",
                "Game day",
                "On stage",
                "Learn something new",
                "After dark",
                "Live jazz",
              ][current]}
          </h2>
          {event && (
            <>
              <p>
                <CalendarDays />
                {when(event.starts_at)}
              </p>
              <p>
                <MapPin />
                {event.venue}
              </p>
              <strong>{money(event.price_cents)}</strong>
            </>
          )}
          <button onClick={action} disabled={event?.seats === 0}>
            {event
              ? event.seats
                ? "View tickets"
                : "Sold out"
              : "Browse " + category.toLowerCase()}
            <ArrowRight />
          </button>
        </div>
        <div className="cover">
          <img src={photo} alt="" fetchPriority="high" />
          <div>
            {event
              ? new Date(event.starts_at).toLocaleDateString("en-GB", {
                  month: "short",
                  day: "numeric",
                })
              : category}
          </div>
        </div>
      </div>
      {length > 1 && (
        <div className="slide-controls">
          <button
            aria-label="Previous slide"
            onClick={() => setIndex((current + length - 1) % length)}
          >
            <ChevronLeft />
          </button>
          {Array.from({ length }, (_, i) => (
            <button
              key={i}
              aria-label={"Slide " + (i + 1)}
              aria-pressed={i === current}
              onClick={() => setIndex(i)}
            />
          ))}
          <button
            aria-label="Next slide"
            onClick={() => setIndex((current + 1) % length)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </section>
  );
}

export function Catalog({
  events,
  search,
  run,
  refresh,
  now,
  query,
  loading,
  user,
  login,
  term,
  setTerm,
}) {
  const [collection, pick] = useState("");
  const [more, setMore] = useState(false);
  const filters = new URLSearchParams(query);
  const pattern = collections.find(([name]) => name === collection)?.[2];
  const match = term.trim().toLowerCase();
  const results = events.filter((item) => {
    if (Date.parse(item.starts_at) <= now) return false;
    const text = item.name + " " + item.category;
    if (pattern && !pattern.test(text)) return false;
    if (!(text + " " + item.venue).toLowerCase().includes(match)) return false;
    const day = item.starts_at.slice(0, 10);
    return (
      (!filters.get("date_from") || day >= filters.get("date_from")) &&
      (!filters.get("date_to") || day <= filters.get("date_to")) &&
      (!filters.get("min_price") ||
        item.price_cents / 100 >= Number(filters.get("min_price"))) &&
      (!filters.get("max_price") ||
        item.price_cents / 100 <= Number(filters.get("max_price"))) &&
      ["venue", "category"].every((key) =>
        item[key]
          .toLowerCase()
          .includes((filters.get(key) || "").toLowerCase()),
      )
    );
  });
  const filtered = match || collection || query;
  function choose(name) {
    pick(name === collection ? "" : name);
    requestAnimationFrame(() =>
      document
        .getElementById("listing")
        ?.scrollIntoView({ behavior: "smooth" }),
    );
  }
  return (
    <>
      {!filtered && (
        <Feature events={results} user={user} login={login} choose={choose} />
      )}
      <section className="browse">
        <h2>Explore by category</h2>
        <div className="genres">
          {collections.map(([name, image]) => (
            <button
              key={name}
              aria-pressed={collection === name}
              onClick={() => choose(name)}
            >
              <img src={"/images/" + image + ".jpg"} alt="" loading="lazy" decoding="async" />
              {name}
            </button>
          ))}
        </div>
      </section>
      <section id="listing">
        <div className="spread">
          <h1>Upcoming events</h1>
          <div className="actions">
            {filtered && (
              <button
                className="link"
                onClick={() => {
                  pick("");
                  search("");
                  setTerm("");
                  setMore(false);
                }}
              >
                Clear filters
              </button>
            )}
            <button
              className="secondary"
              aria-expanded={more}
              onClick={() => setMore(!more)}
            >
              <SlidersHorizontal />
              Filters
            </button>
          </div>
        </div>
        {more && (
          <form
            className="filter-panel"
            onSubmit={(e) => {
              e.preventDefault();
              search(
                new URLSearchParams(
                  [...new FormData(e.currentTarget)].filter(([, v]) => v),
                ).toString(),
              );
              setMore(false);
            }}
          >
            {[
              ["venue", "Venue", "text"],
              ["category", "Category", "text"],
              ["date_from", "From", "date"],
              ["date_to", "Through", "date"],
              ["min_price", "Min price ($)", "number"],
              ["max_price", "Max price ($)", "number"],
            ].map(([key, label, type]) => (
              <label key={key}>
                {label}
                <input
                  name={key}
                  type={type}
                  min={type === "number" ? 0 : undefined}
                  step={type === "number" ? 0.01 : undefined}
                  defaultValue={filters.get(key) || ""}
                />
              </label>
            ))}
            <button>Apply filters</button>
          </form>
        )}
        <div className="cards">
          {results.map((event) => (
            <EventCard
              key={event.id}
              {...{ event, run, refresh, now, user, login }}
            />
          ))}
        </div>
        {!results.length && (
          <p className="empty">
            {loading
              ? "Loading events�"
              : filtered
                ? "No events match your filters."
                : "No upcoming events yet."}
          </p>
        )}
      </section>
    </>
  );
}

export function Bookings({ items, run, refresh, now, loading }) {
  return (
    <>
      <h1>My bookings</h1>
      {!items.length && (
        <p className="empty">
          {loading
            ? "Loading bookings…"
            : "Your booked tickets will appear here."}
        </p>
      )}
      {items.map((b) => (
        <article key={b.id} className="booking">
          <div>
            <small>Booking #{b.id}</small>
            <Details item={b} />
          </div>
          <div className="stub">
            <span className={"tag " + b.status}>{b.status}</span>
            <strong>
              {b.tickets} {b.tickets === 1 ? "ticket" : "tickets"} ·{" "}
              {money(b.total_cents)}
            </strong>
            {b.status === "confirmed" && Date.parse(b.starts_at) > now && (
              <button
                className="secondary"
                onClick={() =>
                  run(async () => {
                    await api("/bookings/" + b.id + "/cancel", "POST");
                    refresh();
                  }, "Booking cancelled")
                }
              >
                Cancel booking
              </button>
            )}
          </div>
        </article>
      ))}
    </>
  );
}
