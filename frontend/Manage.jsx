import React, { useState } from "react";
import { api, when } from "./client";

const fields = [
  ["code", "Event code"],
  ["name", "Event name"],
  ["venue", "Venue"],
  ["category", "Category"],
];
function localInput(time) {
  const date = new Date(time);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

export function Manage({ events, run, refresh, now }) {
  const [editing, edit] = useState(null);
  const [open, show] = useState(false);
  const upcoming = events.filter((e) => Date.parse(e.starts_at) > now);
  const sum = (key) => upcoming.reduce((total, e) => total + e[key], 0);
  return (
    <>
      <div className="spread">
        <h1>Manage events</h1>
        <button
          onClick={() => {
            edit(null);
            show(true);
          }}
        >
          Create event
        </button>
      </div>
      <div className="metrics">
        <div>
          Upcoming<strong>{upcoming.length}</strong>
        </div>
        <div>
          Upcoming reservations<strong>{sum("reserved")}</strong>
        </div>
        <div>
          Upcoming seats left<strong>{sum("seats")}</strong>
        </div>
      </div>
      {open && (
        <form
          key={editing?.id ?? "new"}
          className="panel grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget,
              data = Object.fromEntries(new FormData(form));
            const body = {
              ...data,
              starts_at: new Date(data.starts_at).toISOString(),
              price_cents: Math.round(Number(data.price) * 100),
            };
            delete body.price;
            if (!editing) body.seats = Number(data.seats);
            run(async () => {
              await api(
                editing ? "/events/" + editing.id : "/events",
                editing ? "PUT" : "POST",
                body,
              );
              form.reset();
              show(false);
              edit(null);
              await refresh();
            }, "Event saved");
          }}
        >
          <h2 className="sm:col-span-2">
            {editing ? "Edit event" : "New event"}
          </h2>
          {fields.map(([key, label]) => (
            <label key={key}>
              {label}
              <input required name={key} defaultValue={editing?.[key]} />
            </label>
          ))}
          <label>
            Starts at
            <input
              required
              name="starts_at"
              type="datetime-local"
              defaultValue={editing && localInput(editing.starts_at)}
            />
          </label>
          <label>
            Ticket price (₹)
            <input
              required
              name="price"
              type="number"
              min="0"
              step=".01"
              defaultValue={editing && editing.price_cents / 100}
            />
          </label>
          <label>
            Poster URL
            <input
              type="url"
              name="poster_url"
              placeholder="https://…"
              defaultValue={editing?.poster_url}
            />
          </label>
          <label className="sm:col-span-2">
            Description
            <textarea
              name="description"
              maxLength={1500}
              rows={3}
              defaultValue={editing?.description}
            />
          </label>
          {!editing && (
            <label>
              Available seats
              <input required name="seats" min="0" type="number" />
            </label>
          )}
          <div className="flex items-end gap-2">
            <button>Save event</button>
            <button
              type="button"
              onClick={() => {
                edit(null);
                show(false);
              }}
            >
              Close
            </button>
          </div>
        </form>
      )}
      {upcoming.map((item) => (
        <article className="panel management" key={item.id}>
          <div>
            <h2>{item.name}</h2>
            <p>
              {when(item.starts_at)} · {item.seats} available · {item.reserved}{" "}
              reserved
            </p>
          </div>
          <button
            onClick={() => {
              edit(item);
              show(true);
              window.scrollTo(0, 0);
            }}
          >
            Edit
          </button>
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const seats = Number(new FormData(e.target).get("seats"));
              run(async () => {
                await api("/events/" + item.id + "/add-seats", "POST", {
                  seats,
                });
                await refresh();
              }, "Seats added");
            }}
          >
            <label>
              Seats to add
              <input
                required
                type="number"
                name="seats"
                defaultValue="1"
                min="1"
              />
            </label>
            <button>Add seats</button>
          </form>
          <button
            className="quiet"
            onClick={() => {
              if (window.confirm("Delete " + item.name + "?"))
                run(async () => {
                  await api("/events/" + item.id, "DELETE");
                  await refresh();
                }, "Event deleted");
            }}
          >
            Delete
          </button>
        </article>
      ))}
    </>
  );
}
