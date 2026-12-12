import React, { useState } from "react";
import { api, localInput, money, when } from "./client";
import CalendarDays from "lucide-react/icons/calendar-days";
import MapPin from "lucide-react/icons/map-pin";
import ChevronLeft from "lucide-react/icons/chevron-left";
import ChevronRight from "lucide-react/icons/chevron-right";
import ArrowRight from "lucide-react/icons/arrow-right";
import SlidersHorizontal from "lucide-react/icons/sliders-horizontal";
import Ticket from "lucide-react/icons/ticket";

import { withPosters } from "./posters";

function fallback(e) {
  const img = e.currentTarget;
  if (img.dataset.backup && img.src !== img.dataset.backup)
    img.src = img.dataset.backup;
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

function EventCard({ inspect, event, now, user, login }) {
  const [count, setCount] = useState("1");
  const started = Date.parse(event.starts_at) <= now;
  const date = new Date(event.starts_at);
  function book(e) {
    e.preventDefault();
    if (!user) return login();
    inspect(event, Number(count));
  }
  return (
    <article className="card" id={"event-" + event.id}>
      <div className="poster">
        <button
          className="inspect"
          aria-label={"Details for " + event.name}
          onClick={() => inspect(event, Number(count) || 1)}
        />
        <img
          src={event.poster_url}
          data-backup={event.backup}
          onError={fallback}
          alt=""
          loading="lazy"
          decoding="async"
        />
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
            <div className="ticket-picker">
              Tickets
              <span className="quantity">
                <button
                  type="button"
                  aria-label="Remove one ticket"
                  disabled={Number(count) <= 1 || started || !event.seats}
                  onClick={() =>
                    setCount(String(Math.max(1, Number(count) - 1)))
                  }
                >
                  -
                </button>
                <input
                  aria-label="Tickets"
                  type="number"
                  min="1"
                  max={event.seats}
                  value={count}
                  required
                  disabled={!event.seats || started}
                  onChange={(e) => setCount(e.target.value)}
                />
                <button
                  type="button"
                  aria-label="Add one ticket"
                  disabled={
                    Number(count) >= event.seats || started || !event.seats
                  }
                  onClick={() =>
                    setCount(String(Math.min(event.seats, Number(count) + 1)))
                  }
                >
                  +
                </button>
              </span>
            </div>
          </div>
          <button disabled={!event.seats || started}>
            <Ticket />
            {started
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

function Feature({ inspect, events, choose }) {
  const [index, setIndex] = useState(0);
  const drag = React.useRef(null);
  const [paused, setPaused] = useState(false);
  const slides = events;
  React.useEffect(() => {
    if (paused || events.length < 2) return;
    const timer = window.setInterval(() => {
      if (!drag.current && !document.querySelector("dialog[open]")) {
        setIndex((i) => (i + 1) % events.length);
      }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [paused, events.length]);

  const [offset, setOffset] = useState(0);
  const length = slides.length || collections.length;
  const current = index % length;
  const event = slides[current];
  const [category, image] = collections[current % collections.length];
  const photo = event ? event.poster_url : "/images/" + image + ".jpg";
  function move(step) {
    setIndex((current + step + length) % length);
  }

  function startDrag(e) {
    if (
      length < 2 ||
      !e.isPrimary ||
      e.button !== 0 ||
      e.target.closest("button")
    )
      return;
    drag.current = { id: e.pointerId, x: e.clientX };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function trackDrag(e) {
    if (drag.current?.id !== e.pointerId) return;
    const distance = e.clientX - drag.current.x;
    setOffset(Math.min(160, Math.max(-160, distance * 0.65)));
  }

  function endDrag(e) {
    if (drag.current?.id !== e.pointerId) return;
    const distance = e.clientX - drag.current.x;
    drag.current = null;
    setOffset(0);
    if (e.type === "pointerup" && Math.abs(distance) > 45)
      move(distance < 0 ? 1 : -1);
  }

  function action() {
    if (!event) {
      choose(category);
      return;
    }
    inspect(event, 1);
  }
  return (
    <section
      className="feature"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      aria-label="Featured events"
      aria-roledescription="carousel"
      tabIndex={length > 1 ? 0 : undefined}
      onKeyDown={(e) => {
        if (length > 1 && ["ArrowLeft", "ArrowRight"].includes(e.key)) {
          e.preventDefault();
          move(e.key === "ArrowLeft" ? -1 : 1);
        }
      }}
      style={{ "--photo": "url(" + photo + ")" }}
    >
      <div
        className={length > 1 ? "drag-area" : ""}
        onPointerDown={startDrag}
        onPointerMove={trackDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
      >
        <div
          key={event?.id ?? category}
          className="showcase"
          aria-live="polite"
          style={{
            transform: "translateX(" + offset + "px)",
            transition: offset ? "none" : undefined,
          }}
        >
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
            <img
              draggable={false}
              src={photo}
              data-backup={event?.backup}
              onError={fallback}
              alt=""
              fetchPriority="high"
            />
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
      </div>
      {length > 1 && (
        <div className="slide-controls">
          <button aria-label="Previous slide" onClick={() => move(-1)}>
            <ChevronLeft />
          </button>
          {length > 8 ? (
            <span>
              {current + 1} / {length}
            </span>
          ) : (
            Array.from({ length }, (_, i) => (
              <button
                key={i}
                aria-label={"Slide " + (i + 1)}
                aria-pressed={i === current}
                onClick={() => setIndex(i)}
              />
            ))
          )}
          <button aria-label="Next slide" onClick={() => move(1)}>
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
  notify,
  refresh,
  now,
  query,
  loading,
  user,
  login,
  term,
  setTerm,
}) {
  const [quick, setQuick] = useState("");
  const [selection, select] = useState(null);
  function inspect(event, count) {
    select({ event, count });
  }
  const [collection, pick] = useState("");
  const [more, setMore] = useState(false);
  const filters = new URLSearchParams(query);
  const pattern = collections.find(([name]) => name === collection)?.[2];
  const match = term.trim().toLowerCase();
  const catalogue = React.useMemo(() => withPosters(events), [events]);
  const results = catalogue.filter((item) => {
    if (Date.parse(item.starts_at) <= now) return false;
    const start = new Date(item.starts_at);
    const today = new Date(now);
    const target = new Date(now);
    if (quick === "Tomorrow") target.setDate(today.getDate() + 1);
    if (
      ["Today", "Tomorrow"].includes(quick) &&
      start.toDateString() !== target.toDateString()
    )
      return false;
    if (quick === "This weekend") {
      target.setDate(today.getDate() + 7 - today.getDay());
      target.setHours(0, 0, 0, 0);
      if (![0, 6].includes(start.getDay()) || start >= target) return false;
    }
    if (quick === "Under ₹500" && item.price_cents >= 50000) return false;
    const text = item.name + " " + item.category;
    if (pattern && !pattern.test(text)) return false;
    if (!(text + " " + item.venue).toLowerCase().includes(match)) return false;
    const day = localInput(start).slice(0, 10);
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
  const filtered = quick || match || collection || query;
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
      {selection && (
        <Review
          item={
            catalogue.find((e) => e.id === selection.event.id) ??
            selection.event
          }
          initial={selection.count}
          close={() => select(null)}
          {...{ user, login, notify, refresh, now }}
        />
      )}
      {!filtered && (
        <Feature inspect={inspect} events={results} choose={choose} />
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
              <img
                src={"/images/" + image + ".jpg"}
                alt=""
                loading="lazy"
                decoding="async"
              />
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
                  setQuick("");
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
        <div className="chips">
          {["Today", "Tomorrow", "This weekend", "Under ₹500"].map((q) => (
            <button
              key={q}
              aria-pressed={quick === q}
              onClick={() => setQuick(quick === q ? "" : q)}
            >
              {q}
            </button>
          ))}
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
              ["min_price", "Min price (₹)", "number"],
              ["max_price", "Max price (₹)", "number"],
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
              inspect={inspect}
              key={event.id}
              {...{ event, now, user, login }}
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

function Review({
  item,
  initial,
  now,
  close,
  user,
  login,
  notify,
  refresh,
  onSuccess,
  cancel = false,
}) {
  const started = Date.parse(item.starts_at) <= now;
  const [count, setCount] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialog = React.useRef(null);
  React.useEffect(() => {
    dialog.current.showModal();
  }, []);
  async function submit(e) {
    e.preventDefault();
    if (started || busy) return;
    if (!cancel && !user) {
      close();
      login();
      return;
    }
    setBusy(true);
    try {
      if (cancel) await api("/bookings/" + item.id + "/cancel", "POST");
      else
        await api("/events/" + item.id + "/book", "POST", {
          tickets: Number(count),
          expected_price_cents: item.price_cents,
        });
      close();
      onSuccess?.();
      refresh();
      notify(
        cancel
          ? "Booking cancelled"
          : "Tickets booked. View them in My bookings.",
      );
    } catch (err) {
      setError(err.message);
      refresh();
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="review"
      aria-label={cancel ? "Cancel booking" : "Event details"}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      {!cancel && (
        <img
          src={item.poster_url}
          data-backup={item.backup}
          onError={fallback}
          alt=""
        />
      )}
      <form onSubmit={submit}>
        <span className="tag">
          {cancel ? "Cancel booking #" + item.id : item.category}
        </span>
        <Details item={item} />
        {cancel ? (
          <p>Release all {item.tickets} ticket(s)? This cannot be undone.</p>
        ) : (
          <>
            {item.description && <p>{item.description}</p>}
            <p>
              {money(item.price_cents)} per ticket · {item.seats} available
            </p>
            <label>
              Quantity
              <input
                type="number"
                min="1"
                max={item.seats}
                required
                value={count}
                onChange={(e) => setCount(e.target.value)}
              />
            </label>
            <strong>Total {money(count * item.price_cents)}</strong>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="spread">
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={close}
          >
            {cancel ? "Keep tickets" : "Close"}
          </button>
          <button disabled={started || busy || (!cancel && !item.seats)}>
            {started
              ? "Event started"
              : busy
                ? "Please wait…"
                : cancel
                  ? "Confirm cancellation"
                  : user
                    ? "Confirm booking"
                    : "Login to book"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function Bookings({ items, notify, refresh, now, loading }) {
  const [tab, setTab] = useState("Upcoming");
  const [selected, select] = useState(null);
  const visible = items.filter(
    (b) =>
      tab ===
      (b.status === "cancelled"
        ? "Cancelled"
        : Date.parse(b.starts_at) > now
          ? "Upcoming"
          : "Completed"),
  );
  return (
    <>
      <h1>My bookings</h1>
      <div className="chips">
        {["Upcoming", "Completed", "Cancelled"].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      {selected && (
        <Review
          cancel
          now={now}
          item={selected}
          close={() => select(null)}
          notify={notify}
          refresh={refresh}
          onSuccess={() => setTab("Cancelled")}
        />
      )}
      {!visible.length && (
        <p className="empty">
          {loading
            ? "Loading bookings…"
            : "No " + tab.toLowerCase() + " bookings."}
        </p>
      )}
      {visible.map((b) => (
        <article key={b.id} className="booking">
          <div>
            <small>Booking #{b.id}</small>
            <Details item={b} />
          </div>
          <div className="stub">
            <span className={"tag " + b.status}>{b.status}</span>
            <strong>
              {b.tickets} {b.tickets === 1 ? "ticket" : "tickets"} ·{" "}
              {money(b.total_cents, b.currency ?? "USD")}
            </strong>
            {b.status === "confirmed" && Date.parse(b.starts_at) > now && (
              <button className="secondary" onClick={() => select(b)}>
                Cancel booking
              </button>
            )}
          </div>
        </article>
      ))}
    </>
  );
}
