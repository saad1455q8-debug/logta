import { defineConfig, devices } from "@playwright/test";

// Needs a local Supabase (npm run db:start) and a build (npm run build).
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 45_000,
  workers: 3,
  fullyParallel: true,
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:3000", locale: "ar-KW", actionTimeout: 15_000, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, grepInvert: /@alone/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, grep: /@mobile/, grepInvert: /@alone/ },
    // Hides every demo for a moment, so it runs when nobody else is looking at them.
    { name: "alone", use: { ...devices["Desktop Chrome"] }, grep: /@alone/, dependencies: ["desktop", "mobile"] },
  ],
  webServer: { command: "npm run start", url: "http://127.0.0.1:3000/robots.txt", reuseExistingServer: true },
});
