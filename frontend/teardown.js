import { execFileSync } from "node:child_process";

export default function teardown() {
  const python = process.platform === "win32" ? "../.venv/Scripts/python.exe" : "../.venv/bin/python";
  execFileSync(python, ["-c", [
    "import os, re",
    "from backend.atlas import connection",
    "name = os.environ['TICKET_E2E_DB']",
    "if not re.fullmatch('e2e_[0-9a-f]{32}', name): raise ValueError('Invalid test database')",
    "connection().drop_database(name)",
  ].join("\n")], {env: {...process.env, PYTHONPATH: ".."}});
}
