import test from "node:test";
import assert from "node:assert/strict";
import { withPosters } from "./posters.js";

test("related events get different posters before filtering", () => {
  const events = [
    "Spark Night",
    "Bollywood Music Night",
    "Encore",
    "Messi World",
    "Super Cricket League",
  ].map((name, id) => ({ name, id, category: id < 3 ? "Music" : "Sports" }));
  const photos = withPosters(events).map((e) => e.poster_url);
  assert.equal(new Set(photos).size, events.length);
  assert.equal(photos[0], "/images/concert.jpg");
  assert.equal(photos[3], "/images/football.jpg");
  assert.equal(photos[4], "/images/cricket.jpg");
  const custom = { ...events[0], poster_url: "https://example.org/custom.jpg" };
  assert.equal(withPosters([custom])[0].poster_url, custom.poster_url);
});
