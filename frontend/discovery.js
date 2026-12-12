import { api } from "./client";

const key = "ticket-book:discover:" + (import.meta.env.VITE_API_ORIGIN || "local");

export function cachedEvents() {
  try {
    const snapshot = JSON.parse(sessionStorage.getItem(key));
    if (snapshot && Date.now() - snapshot.time < 300000 && Array.isArray(snapshot.rows)) {
      return snapshot.rows;
    }
  } catch {
    // Storage can be disabled by the browser.
  }
  return [];
}

async function loadEvents() {
  const rows = await api("/discover");
  try {
    sessionStorage.setItem(key, JSON.stringify({ time: Date.now(), rows }));
  } catch {
    // A full browser cache should never prevent live results from rendering.
  }
  return rows;
}

// Start the first request while the browser loads React and the page components.
let initial = loadEvents();
initial.catch(() => {}); // The component handles any rejection once mounted.

export function discover() {
  const request = initial || loadEvents();
  initial = null;
  return request;
}
