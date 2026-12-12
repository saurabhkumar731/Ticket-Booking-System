import React, { useState } from "react";
import { api, money, when } from "./client";
import {
  CalendarDays,
  MapPin,
  Search,
  SlidersHorizontal,
  Ticket,
  Tags,
} from "lucide-react";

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

function EventCard({ event, run, refresh, now }) {
  const [count, setCount] = useState("1");
  const [busy, setBusy] = useState(false);
  const started = Date.parse(event.starts_at) <= now;
  const date = new Date(event.starts_at);
  async function book(e) {
    e.preventDefault();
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
    <article className="card">
      <div className="poster">
        <img src={poster(event)} alt="" />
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

export function Catalog({ events, search, run, refresh, now, query, loading }) {
  const filters = new URLSearchParams(query);
  const [more, setMore] = useState(
    filters.has("date_from") ||
      filters.has("date_to") ||
      filters.has("min_price") ||
      filters.has("max_price"),
  );
  return (
    <>
      <section className="hero">
        <h1>Upcoming events</h1>
        <p>Find your next concert, game or workshop.</p>
      </section>
      <form
        className="filters"
        onSubmit={(e) => {
          e.preventDefault();
          search(
            new URLSearchParams(
              [...new FormData(e.currentTarget)].filter(([, v]) => v),
            ).toString(),
          );
          refresh();
        }}
      >
        <div className="basic">
          {[
            ["name", "Event name", Search, "Search events"],
            ["venue", "Venue", MapPin, "Any venue"],
            ["category", "Category", Tags, "All categories"],
          ].map(([key, label, Icon, placeholder]) => (
            <label key={key}>
              <span className="sr-only">{label}</span>
              <div className="field">
                <Icon />
                <input
                  name={key}
                  defaultValue={filters.get(key) || ""}
                  placeholder={placeholder}
                />
              </div>
            </label>
          ))}
          <button
            type="button"
            className="secondary"
            aria-expanded={more}
            onClick={() => setMore(!more)}
          >
            <SlidersHorizontal />
            Dates &amp; prices
          </button>
          <button>Search</button>
        </div>
        <div hidden={!more}>
          <div className="extra">
            {[
              ["date_from", "From"],
              ["date_to", "Through"],
              ["min_price", "Minimum price ($)"],
              ["max_price", "Maximum price ($)"],
            ].map(([key, label]) => (
              <label key={key}>
                {label}
                <input
                  name={key}
                  type={key.startsWith("date") ? "date" : "number"}
                  min="0"
                  step={key.startsWith("date") ? 1 : 0.01}
                  defaultValue={filters.get(key) || ""}
                />
              </label>
            ))}
          </div>
        </div>
        {query && (
          <button
            type="button"
            className="link"
            onClick={(e) => {
              for (const input of e.currentTarget.form.querySelectorAll(
                "input",
              ))
                input.value = "";
              search("");
            }}
          >
            Clear filters
          </button>
        )}
      </form>
      <div className="cards">
        {events.map((event) => (
          <EventCard key={event.id} {...{ event, run, refresh, now }} />
        ))}
      </div>
      {!events.length && (
        <p className="empty">
          {loading
            ? "Loading events…"
            : query
              ? "No matches. Try a different search."
              : "No upcoming events yet."}
        </p>
      )}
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
