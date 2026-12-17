import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
const port = 4189;

export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  reporter: "line",
  use: {
    baseURL: "http://127.0.0.1:" + port,
    channel: existsSync("C:/Program Files/Google/Chrome/Application/chrome.exe")
      ? "chrome"
      : undefined,
    screenshot: "only-on-failure",
    viewport: { width: 1360, height: 820 },
  },
  globalSetup: "./tests/serve.ts",
});
