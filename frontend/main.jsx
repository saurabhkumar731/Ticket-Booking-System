import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { api } from "./client";
import { Catalog, Bookings } from "./Catalog";
import { Manage } from "./Manage";
import "@fontsource-variable/dm-sans";
import { Account, Header } from "./Account";
import "./style.css";

function App() {
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState("Explore"),
    [notice, setNotice] = useState("");
  const [events, setEvents] = useState([]),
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
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  function refresh() {
    setRevision((value) => value + 1);
  }
  useEffect(() => {
    if (sessionStorage.getItem("token"))
      run(async () => setUser(await api("/me")));
  }, []);
  useEffect(() => {
    let active = true;
    if (user) {
      setLoading(true);
      const personal = tab === "My bookings";
      api(
        personal
          ? "/bookings/me"
          : tab === "Explore"
            ? "/events/search?" + query
            : "/events",
      )
        .then((rows) => {
          if (active) (personal ? setBookings : setEvents)(rows);
        })
        .catch((error) => {
          if (active) setNotice(error.message);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }
    return () => {
      active = false;
    };
  }, [user, tab, query, revision]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (!user)
    return (
      <Account
        onLogin={setUser}
        run={run}
        notice={notice}
        clear={() => setNotice("")}
      />
    );
  function logout() {
    sessionStorage.removeItem("token");
    setUser(null);
    setTab("Explore");
    setQuery("");
    setEvents([]);
    setBookings([]);
    setNotice("");
  }
  return (
    <>
      <Header
        user={user}
        tab={tab}
        select={(name) => {
          setTab(name);
          setNotice("");
        }}
        logout={logout}
      />
      <main>
        {notice && (
          <div role="status" className="notice">
            {notice}
          </div>
        )}
        {tab === "Explore" ? (
          <Catalog
            {...{ events, query, run, refresh, now, loading }}
            search={setQuery}
          />
        ) : tab === "My bookings" ? (
          <Bookings items={bookings} {...{ run, refresh, now, loading }} />
        ) : (
          <Manage {...{ events, run, refresh }} />
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
