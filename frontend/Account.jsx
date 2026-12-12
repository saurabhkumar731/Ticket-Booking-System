import React, { useState } from "react";
import {
  Ticket,
  ArrowRight,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  Compass,
  Tickets,
  CalendarDays,
  LogOut,
} from "lucide-react";
import { api } from "./client";

function Brand() {
  return (
    <div className="brand">
      <Ticket strokeWidth={2.6} size={32} />
      Ticket Book
    </div>
  );
}

export function Account({ onLogin, notice, run, clear }) {
  const [signup, setSignup] = useState(false);
  const [visible, show] = useState(false);
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    await run(async () => {
      if (signup) await api("/auth/register", "POST", body);
      const session = await api("/auth/login", "POST", body);
      sessionStorage.setItem("token", session.access_token);
      onLogin(await api("/me"));
    });
    setBusy(false);
  }
  return (
    <div className="account">
      <section className="credentials">
        <Brand />
        <h1>{signup ? "Create an account" : "Welcome back"}</h1>
        <p>
          {signup
            ? "Start exploring events with Ticket Book."
            : "Sign in to discover events and book tickets."}
        </p>
        {notice && (
          <div role="alert" className="notice">
            {notice}
          </div>
        )}
        <form onSubmit={submit}>
          <label>
            Email address
            <div className="field">
              <Mail />
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="you@example.com"
              />
            </div>
          </label>
          <label htmlFor="password">Password</label>
          <div className="field">
            <LockKeyhole />
            <input
              id="password"
              name="password"
              required
              minLength={8}
              autoComplete={signup ? "new-password" : "current-password"}
              type={visible ? "text" : "password"}
              placeholder={
                signup ? "At least 8 characters" : "Enter your password"
              }
            />
            <button
              type="button"
              aria-label={visible ? "Hide characters" : "Show characters"}
              className="icon"
              onClick={() => show(!visible)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </button>
          </div>
          <button disabled={busy}>
            {busy ? "Please wait…" : signup ? "Register" : "Sign in"}
            <ArrowRight />
          </button>
        </form>
        <div className="switch">
          {signup ? "Already registered?" : "New to Ticket Book?"}{" "}
          <button
            className="link"
            onClick={() => {
              setSignup(!signup);
              clear();
              show(false);
            }}
          >
            {signup ? "Back to sign in" : "Create account"}
          </button>
        </div>
      </section>
    </div>
  );
}

export function Header({ user, tab, select, logout }) {
  const pages = [
    ["Explore", Compass],
    ["My bookings", Tickets],
  ];
  if (user.admin) pages.push(["Manage events", CalendarDays]);
  return (
    <header>
      <div className="bar">
        <Brand />
        <nav>
          {pages.map(([title, Icon]) => (
            <button
              key={title}
              aria-current={tab === title ? "page" : undefined}
              onClick={() => select(title)}
            >
              <Icon />
              {title}
            </button>
          ))}
        </nav>
        <button className="logout" onClick={logout}>
          <LogOut />
          Sign out
        </button>
      </div>
    </header>
  );
}
