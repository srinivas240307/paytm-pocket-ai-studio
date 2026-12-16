import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/*.spec.ts",
  workers: 2,
  timeout: 30000,
  expect: { timeout: 3000 },
  use: {
    channel: "chrome",
    baseURL: process.env.POCKET_URL || "http://127.0.0.1:3100",
    viewport: { width: 390, height: 844 },
    actionTimeout: 3000,
  },
});
