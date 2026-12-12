import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";

test("register, manage an event, book tickets and cancel", async ({ page }) => {
  const email = "organizer@example.org";
  page.on("pageerror", (error) => console.error(error.message));
  await page.goto("/");
  await page.getByRole("button", { name: "Login" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.screenshot({ path: "../docs/sign-in.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "../docs/sign-in-mobile.png" });
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("example-pass");
  await page.getByRole("button", { name: "Register" }).click();
  await expect(
    page.getByRole("heading", { name: "Upcoming events" }),
  ).toBeVisible();
  const python =
    process.platform === "win32"
      ? "../.venv/Scripts/python.exe"
      : "../.venv/bin/python";
  execFileSync(python, ["-m", "backend.admin", email], {
    env: {
      ...process.env,
      PYTHONPATH: "..",
      TICKET_CLOUD_DATABASE: process.env.TICKET_E2E_DB,
    },
  });
  await page.reload();
  await page.getByRole("button", { name: "Manage events" }).click();
  await page.getByText("Create event").click();
  await page.getByLabel("Description").fill("An evening of live jazz.");
  await page.getByLabel("Event code").fill("LIVE-01");
  await page.getByLabel("Event name").fill("Midnight Jazz Quartet");
  await page.getByLabel("Venue", { exact: true }).fill("The Blue Room");
  await page.getByLabel("Category", { exact: true }).fill("Concert");
  await page.getByLabel("Starts at").fill("2099-04-23T19:30");
  await page.getByLabel("Ticket price").fill("24.50");
  await page.getByLabel("Available seats").fill("18");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.screenshot({ path: "../docs/manage.png", fullPage: true });
  await page.getByRole("button", { name: "Save event" }).click();
  await expect(page.getByText("Event saved")).toBeVisible();
  await page.getByRole("button", { name: "Explore" }).click();
  await expect(
    page.locator(".card").getByText("Midnight Jazz Quartet"),
  ).toBeVisible();
  const visitor = await page.context().newPage();
  await visitor.goto("/");
  await expect(visitor.locator(".feature")).toContainText(
    "Midnight Jazz Quartet",
  );
  await visitor.screenshot({ path: "../docs/homepage.png", fullPage: true });
  await visitor.getByRole("button", { name: "View tickets" }).click();
  await expect(visitor.getByRole("dialog")).toBeVisible();
  await expect(visitor.getByRole("dialog")).toContainText(
    "An evening of live jazz.",
  );
  await visitor.keyboard.press("Escape");
  await visitor.setViewportSize({ width: 390, height: 844 });
  await expect(visitor.locator("body")).toHaveJSProperty("scrollWidth", 390);
  await visitor.screenshot({
    path: "../docs/homepage-mobile.png",
    fullPage: true,
  });
  // Reloading must also display the last public results before the API replies.
  let releaseReload;
  const pendingReload = new Promise((resolve) => {
    releaseReload = resolve;
  });
  await visitor.route(
    "**/api/discover",
    async (route) => {
      await pendingReload;
      await route.continue();
    },
    { times: 1 },
  );
  await visitor.reload({ waitUntil: "domcontentloaded" });
  try {
    await expect(visitor.locator(".card")).toContainText(
      "Midnight Jazz Quartet",
    );
  } finally {
    releaseReload();
  }
  await visitor.close();
  await page.screenshot({ path: "../docs/events.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390);
  await page.screenshot({ path: "../docs/mobile.png", fullPage: true });
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.getByLabel("Tickets").fill("2");
  await page.getByRole("button", { name: "Book tickets" }).click();
  const review = page.getByRole("dialog");
  await expect(review).toContainText("₹49.00");
  await page.screenshot({ path: "../docs/confirm-booking.png" });
  await page.route(
    "**/api/events/*/book",
    (route) =>
      route.fulfill({
        status: 409,
        json: { detail: "Too few seats are available" },
      }),
    { times: 1 },
  );
  const request = page.waitForRequest("**/api/events/*/book");
  await page.getByText("Confirm booking").click();
  expect((await request).postDataJSON()).toEqual({
    tickets: 2,
    expected_price_cents: 2450,
  });
  await expect(review.getByRole("alert")).toContainText("Too few seats");
  await page.getByText("Confirm booking").click();
  await expect(page.getByText("Tickets booked.")).toBeVisible();
  await page.getByRole("button", { name: "My bookings" }).click();
  await expect(page.getByText("confirmed", { exact: true })).toBeVisible();
  await expect(page.locator(".booking")).toContainText("\u20b949.00");
  await page.screenshot({ path: "../docs/bookings.png" });
  // A slow refresh must never hide the previously loaded featured event.
  let resume;
  const paused = new Promise((resolve) => {
    resume = resolve;
  });
  await page.route(
    "**/api/discover",
    async (route) => {
      await paused;
      await route.continue();
    },
    { times: 1 },
  );
  const refreshStarted = page.waitForRequest("**/api/discover");
  await page.getByRole("button", { name: "Explore" }).click();
  await refreshStarted;
  try {
    await expect(page.locator(".feature")).toContainText(
      "Midnight Jazz Quartet",
    );
  } finally {
    resume();
  }
  await expect(page.getByText("16 seats left")).toBeVisible();
  await page.getByRole("button", { name: "My bookings" }).click();
  await page.getByRole("button", { name: "Cancel booking" }).click();
  await page.screenshot({ path: "../docs/confirm-cancellation.png" });
  await page.getByText("Confirm cancellation").click();
  await expect(page.getByText("Booking cancelled")).toBeVisible();
  await expect(
    page.locator(".booking").getByText("cancelled", { exact: true }),
  ).toBeVisible();
});

test("auto-advance, hover, drag and navigate the event carousel", async ({
  page,
}) => {
  await page.clock.install();
  await page.route("**/api/discover", (route) =>
    route.fulfill({
      json: ["Jazz Night", "Summer Festival", "City Marathon"].map(
        (name, i) => ({
          id: i + 1,
          name,
          category: ["Concert", "Music", "Sports"][i],
          venue: "Delhi",
          starts_at: "2099-05-20T18:00:00Z",
          seats: 50,
          price_cents: 125050,
        }),
      ),
    }),
  );
  await page.goto("/");
  const feature = page.locator(".feature");
  await expect(feature).toContainText("Jazz Night");
  await page.clock.fastForward(4100);
  await expect(feature).toContainText("Summer Festival", { timeout: 1000 });
  await feature.hover();
  await page.clock.fastForward(5000);
  await expect(feature).toContainText("Summer Festival");
  await page.mouse.move(1, 1);
  await page.clock.fastForward(4100);
  await expect(feature).toContainText("City Marathon");
  await page.clock.fastForward(4100);
  await expect(feature).toContainText("Jazz Night");
  const box = await feature.locator(".cover").boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 180, y, { steps: 10 });
  await page.mouse.up();
  await expect(feature).toContainText("Summer Festival");
  await expect(feature).toContainText("\u20b91,250.50");
  await feature.press("ArrowLeft");
  await expect(feature).toContainText("Jazz Night");
  await feature.getByRole("button", { name: "Previous slide" }).click();
  await expect(feature).toContainText("City Marathon");
  await page.locator(".card").first().getByLabel("Tickets").fill("2");
  await expect(page.locator(".card").first()).toContainText("\u20b92,501.00");
});

test("Explore and the logo restore the homepage without another fetch", async ({
  page,
}) => {
  let requests = 0;
  await page.route("**/api/discover", (route) => {
    requests++;
    return route.fulfill({
      json: [
        {
          id: 1,
          name: "Jazz Night",
          category: "Jazz",
          venue: "Delhi",
          starts_at: "2099-01-01T12:00:00Z",
          price_cents: 50000,
          seats: 12,
        },
      ],
    });
  });
  await page.goto("/");
  const feature = page.locator(".feature");
  await expect(feature).toContainText("Jazz Night");
  for (const name of ["Explore", "Ticket Book home"]) {
    await page.getByRole("button", { name: "Sports", exact: true }).click();
    await expect(feature).toBeHidden();
    await page.getByRole("button", { name, exact: true }).click();
    await expect(feature).toBeInViewport({ timeout: 1200 });
    await expect(feature).toContainText("Jazz Night");
    expect(requests).toBe(1);
  }
});

test("local date filters and open dialogs respect the event start", async ({
  browser,
}) => {
  const page = await browser.newPage({ timezoneId: "Asia/Kolkata" });
  const midnight = new Date("2099-05-01T18:30:00Z");
  await page.clock.install({ time: midnight });
  await page.route("**/api/discover", (route) =>
    route.fulfill({
      json: [
        {
          id: 1,
          name: "Midnight jazz",
          category: "Jazz",
          venue: "Delhi",
          starts_at: "2099-05-01T18:31:00Z",
          price_cents: 5000,
          seats: 1,
        },
      ],
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page.locator('[name="date_from"]').fill("2099-05-02");
  await page.getByText("Apply filters").click();
  await expect(page.locator(".card")).toContainText("Midnight jazz", {
    timeout: 1500,
  });
  await page.getByRole("button", { name: "Details for Midnight jazz" }).click();
  await page.clock.fastForward(62000);
  await expect(
    page.getByRole("dialog").getByRole("button", { name: "Event started" }),
  ).toBeDisabled();
  await page.close();
});
