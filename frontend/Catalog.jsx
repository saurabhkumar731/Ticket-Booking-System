import React, {useState} from "react";
import { api, money, when } from "./client";

export function Catalog({events, search, run, refresh, now}) {
  return <><h1>Upcoming events</h1><form className="filters" onSubmit={e => {
    e.preventDefault(); search(new URLSearchParams([...new FormData(e.target)].filter(([,v]) => v)).toString());
  }}>
    <label>Event name<input name="name" placeholder="Search events" /></label>
    <label>Venue<input name="venue" placeholder="Any venue" /></label>
    <label>Category<input name="category" placeholder="All categories" /></label>
    <details><summary>Dates &amp; prices</summary><div className="grid gap-3 sm:grid-cols-2">
      <label>From<input name="date_from" type="date"/></label><label>Through<input name="date_to" type="date"/></label>
      <label>Minimum price<input name="min_price" type="number" min="0" step=".01"/></label>
      <label>Maximum price<input name="max_price" type="number" min="0" step=".01"/></label>
    </div></details><button>Search</button></form>
    <div className="cards">{events.map(event => <article className="ticket" key={event.id}>
      <div className="dateblock"><span>{new Date(event.starts_at).toLocaleString("en",{month:"short"})}</span>
      <strong>{new Date(event.starts_at).getDate()}</strong></div>
      <div className="ticketbody"><small>{event.category} · {event.code}</small><h2>{event.name}</h2>
      <p>{event.venue} · {when(event.starts_at)}</p></div>
      <form className="order" onSubmit={e => {
        e.preventDefault(); const tickets = Number(new FormData(e.target).get("tickets"));
        run(async () => {await api("/events/"+event.id+"/book","POST",{tickets}); await refresh();}, "Tickets booked");
      }}><strong>{money(event.price_cents)}</strong><span>{event.seats} seats left</span>
      <label>Tickets<input name="tickets" type="number" min="1" max={event.seats} defaultValue="1" required/></label>
      <button disabled={!event.seats || Date.parse(event.starts_at)<=now}>Book tickets</button></form>
    </article>)}</div>{!events.length && <p className="empty">No upcoming events match your search.</p>}</>;
}

export function Bookings({items, run, refresh, now}) {
  return <><h1>My bookings</h1>{!items.length && <p className="empty">Your booked tickets will appear here.</p>}
    {items.map(b => <article className="ticket booking" key={b.id}>
      <div className="ticketbody"><small>Booking #{b.id}</small><h2>{b.name}</h2><p>{b.venue} · {when(b.starts_at)}</p>
      <p>{b.tickets} ticket(s) · {money(b.total_cents)} total</p></div><div className="order"><strong>{b.status}</strong>
      {b.status==="confirmed" && Date.parse(b.starts_at)>now && <button onClick={() => run(async () => {
        await api("/bookings/"+b.id+"/cancel","POST"); await refresh();
      },"Booking cancelled")}>Cancel booking</button>}</div></article>)}</>;
}

