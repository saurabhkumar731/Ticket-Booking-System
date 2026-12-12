import { defineConfig } from "@playwright/test";
import { randomUUID } from "node:crypto";

if (!process.env.TEST_WORKER_INDEX) {
  process.env.TICKET_E2E_DB = "e2e_" + randomUUID().replaceAll("-", "");
}
export default defineConfig({
  globalTeardown: "./teardown.js", testDir: "./spec", workers: 1, use: { baseURL: "http://127.0.0.1:5178",
    channel: process.env.BROWSER_CHANNEL || undefined, viewport: {width:1280,height:850} },
  webServer: [
    {command: process.platform === "win32" ? "..\\.venv\\Scripts\\python -m uvicorn backend.app:app --app-dir .. --port 8018" : "../.venv/bin/python -m uvicorn backend.app:app --app-dir .. --port 8018",
     url:"http://127.0.0.1:8018/docs",env:{TICKET_CLOUD_DATABASE:process.env.TICKET_E2E_DB}},
    {command:"npm run dev -- --port 5178 --strictPort",url:"http://127.0.0.1:5178", env:{API_ORIGIN:"http://127.0.0.1:8018"}}
  ]
});
