import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const BACKEND_PORT = Number(process.env.E2E_BACKEND_PORT || 8001);
const FRONTEND_PORT = Number(process.env.E2E_FRONTEND_PORT || 3001);
const BACKEND_URL = `http://127.0.0.1:${BACKEND_PORT}`;
const FRONTEND_URL = `http://127.0.0.1:${FRONTEND_PORT}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: FRONTEND_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command: "uv run python scripts/run_e2e_backend.py",
      cwd: path.resolve(__dirname, "../backend"),
      url: `${BACKEND_URL}/api/v1/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        ...process.env,
        E2E_BACKEND_PORT: String(BACKEND_PORT),
        E2E_FRONTEND_PORT: String(FRONTEND_PORT),
      },
    },
    {
      command: `node ./node_modules/next/dist/bin/next dev -p ${FRONTEND_PORT} -H 127.0.0.1`,
      cwd: __dirname,
      url: `${FRONTEND_URL}/login`,
      reuseExistingServer: false,
      timeout: 90_000,
      env: {
        ...process.env,
        BACKEND_URL,
      },
    },
  ],
});
