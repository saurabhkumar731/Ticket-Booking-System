import React, { useState } from "react";
import Ticket from "lucide-react/icons/ticket";
import ArrowRight from "lucide-react/icons/arrow-right";
import Mail from "lucide-react/icons/mail";
import LockKeyhole from "lucide-react/icons/lock-keyhole";
import Eye from "lucide-react/icons/eye";
import EyeOff from "lucide-react/icons/eye-off";
import UserRound from "lucide-react/icons/user-round";
import Search from "lucide-react/icons/search";
import X from "lucide-react/icons/x";
import Tickets from "lucide-react/icons/tickets";
import Compass from "lucide-react/icons/compass";
import CalendarDays from "lucide-react/icons/calendar-days";
import LogOut from "lucide-react/icons/log-out";
import { api } from "./client";

function Brand() {
  return (
    <div className="brand">
      <Ticket strokeWidth={2.6} size={32} />
      Ticket Book
    </div>
  );
}

export function Account({ onLogin, notice, run, clear, close }) {
  const dialog = React.useRef(null);
  React.useEffect(() => {
    dialog.current.showModal();
  }, []);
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
    <dialog
      ref={dialog}
      aria-label="Ticket Book account"
      className="login-dialog"
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <section className="credentials">
        <button className="close-login icon" onClick={close} aria-label="Close">
          <X />
        </button>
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
    </dialog>
  );
}

export function Header({ user, tab, select, logout, login, term, setTerm }) {
  const pages = [
    ["Explore", Compass],
    ["My bookings", Tickets],
  ];
  if (user?.admin) pages.push(["Manage events", CalendarDays]);
  return (
    <header>
      <div className="bar">
        <button
          className="home"
          aria-label="Ticket Book home"
          onClick={() => {
            setTerm("");
            select("Explore");
            window.scrollTo(0, 0);
          }}
        >
          <Brand />
        </button>
        <form
          className="lookup"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            select("Explore");
            requestAnimationFrame(() =>
              document.getElementById("listing")?.scrollIntoView(),
            );
          }}
        >
          <Search />
          <input
            type="search"
            aria-label="Search events and venues"
            placeholder="Search events, venues and categories"
            value={term}
            onChange={(e) => {
              setTerm(e.target.value);
              if (tab !== "Explore") select("Explore");
            }}
          />
        </form>
        {user ? (
          <button className="logout" onClick={logout}>
            <LogOut />
            Sign out
          </button>
        ) : (
          <button className="login" onClick={login}>
            <UserRound />
            Login
          </button>
        )}
      </div>
      <nav className="navigation">
        {pages.map(([name, Icon]) => (
          <button
            key={name}
            aria-current={tab === name ? "page" : undefined}
            onClick={() =>
              name === "My bookings" && !user ? login() : select(name)
            }
          >
            <Icon />
            {name}
          </button>
        ))}
      </nav>
    </header>
  );
}
