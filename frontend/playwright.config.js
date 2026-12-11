import { defineConfig } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const folder = mkdtempSync(join(tmpdir(), "ticket-book-"));
process.env.TICKET_E2E_DB ||= join(folder, "test.sqlite3");
export default defineConfig({
  testDir: "./spec", workers: 1, use: { baseURL: "http://127.0.0.1:5178",
    channel: process.env.BROWSER_CHANNEL || undefined, viewport: {width:1280,height:850} },
  webServer: [
    {command: process.platform === "win32" ? "..\\.venv\\Scripts\\python -m uvicorn backend.legacy_app:app --app-dir .. --port 8018" : "../.venv/bin/python -m uvicorn backend.legacy_app:app --app-dir .. --port 8018",
     url:"http://127.0.0.1:8018/docs",env:{MONGODB_URI:"",TICKET_DATABASE:process.env.TICKET_E2E_DB}},
    {command:"npm run dev -- --port 5178 --strictPort",url:"http://127.0.0.1:5178", env:{API_ORIGIN:"http://127.0.0.1:8018"}}
  ]
});



