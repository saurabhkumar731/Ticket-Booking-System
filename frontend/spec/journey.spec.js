import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";

test("register, manage an event, book tickets and cancel", async ({ page }) => {
  const email = "organizer@example.org";
  page.on("pageerror", (error) => console.error(error.message));
  await page.goto("/");
  await page.screenshot({ path: "../docs/sign-in.png" });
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
  await page.getByLabel("Event code").fill("LIVE-01");
  await page.getByLabel("Event name").fill("Midnight Jazz Quartet");
  await page.getByLabel("Venue", { exact: true }).fill("The Blue Room");
  await page.getByLabel("Category", { exact: true }).fill("Concert");
  await page.getByLabel("Starts at").fill("2099-04-23T19:30");
  await page.getByLabel("Ticket price").fill("24.50");
  await page.getByLabel("Available seats").fill("18");
  await page.screenshot({ path: "../docs/manage.png", fullPage: true });
  await page.getByRole("button", { name: "Save event" }).click();
  await page.getByRole("button", { name: "Explore" }).click();
  await expect(page.getByText("Midnight Jazz Quartet")).toBeVisible();
  await page.screenshot({ path: "../docs/events.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390);
  await page.screenshot({ path: "../docs/mobile.png", fullPage: true });
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.getByLabel("Tickets").fill("2");
  await page.getByRole("button", { name: "Book tickets" }).click();
  await page.getByRole("button", { name: "My bookings" }).click();
  await expect(page.getByText("confirmed", { exact: true })).toBeVisible();
  await page.screenshot({ path: "../docs/bookings.png" });
  await page.getByRole("button", { name: "Cancel booking" }).click();
  await expect(page.getByText("cancelled", { exact: true })).toBeVisible();
});
