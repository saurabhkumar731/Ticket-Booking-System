import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { cachedEvents, discover } from "./discovery";
import { api } from "./client";
import { Catalog, Bookings } from "./Catalog";
import { Manage } from "./Manage";
import "@fontsource-variable/dm-sans";
import { Account, Header } from "./Account";
import "./style.css";

function App() {
  const [authOpen, openLogin] = useState(false);
  const [term, setTerm] = useState("");
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState("Explore"),
    [notice, setNotice] = useState("");
  const [managedEvents, setManagedEvents] = useState([]);
  const [events, setEvents] = useState(cachedEvents),
    [bookings, setBookings] = useState([]);
  const [query, setQuery] = useState(""),
    [now, setNow] = useState(Date.now());
  async function run(action, message = "") {
    setNotice("");
    try {
      await action();
      setNotice(message);
    } catch (error) {
      setNotice(error.message);
    }
  }
  useEffect(() => {
    if (!notice || authOpen) return;
    const timer = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [notice, authOpen]);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  function refresh() {
    setRevision((value) => value + 1);
  }
  useEffect(() => {
    if (sessionStorage.getItem("token"))
      run(async () => setUser(await api("/me")));
  }, []);
  // Keep the public list visible during refresh, including while login is restored.
  useEffect(() => {
    let active = true;
    const [path, update] = {
      Explore: ["/discover", setEvents],
      "My bookings": ["/bookings/me", setBookings],
      "Manage events": ["/admin/overview", setManagedEvents],
    }[tab];
    setLoading(true);
    const request = path === "/discover" ? discover() : api(path);
    request
      .then((rows) => {
        if (active) update(rows);
      })
      .catch((error) => {
        if (active) setNotice(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tab, revision]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const [homeVisit, setHomeVisit] = useState(0);
  function goHome() {
    setTab("Explore");
    setTerm("");
    setQuery("");
    setNotice("");
    // Reset local category and carousel state while keeping the loaded events.
    setHomeVisit((value) => value + 1);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function closeLogin() {
    openLogin(false);
    setNotice("");
  }
  function login() {
    setNotice("");
    openLogin(true);
  }
  function logout() {
    sessionStorage.removeItem("token");
    setUser(null);
    setTerm("");
    setTab("Explore");
    setQuery("");
    setManagedEvents([]);
    setBookings([]);
    setNotice("");
  }
  return (
    <>
      {authOpen && (
        <Account
          onLogin={(account) => {
            setUser(account);
            closeLogin();
          }}
          clear={() => setNotice("")}
          close={closeLogin}
          run={run}
          notice={notice}
        />
      )}
      <Header
        {...{ login, term, setTerm, goHome }}
        user={user}
        tab={tab}
        select={(name) => {
          setTab(name);
          setNotice("");
        }}
        logout={logout}
      />
      <main>
        {notice && !authOpen && (
          <div role="status" className="notice">
            {notice}
          </div>
        )}
        {tab === "Explore" ? (
          <Catalog
            key={homeVisit}
            {...{
              events,
              query,
              notify: setNotice,
              refresh,
              now,
              loading,
              user,
              login,
              term,
              setTerm,
            }}
            search={setQuery}
          />
        ) : tab === "My bookings" ? (
          <Bookings
            items={bookings}
            {...{ notify: setNotice, refresh, now, loading }}
          />
        ) : (
          <Manage now={now} events={managedEvents} {...{ run, refresh }} />
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
