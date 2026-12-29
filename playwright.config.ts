import { defineConfig, devices } from "@playwright/test";

const port = 3210;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  // La demo tiene temporizadores propios: ejecutamos en serie para mantener
  // lecturas y recuentos estables entre pruebas.
  workers: 1,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
    locale: "es-ES",
    timezoneId: "UTC",
    permissions: ["clipboard-read", "clipboard-write"],
  },
  projects: [
    {
      name: "escritorio",
      use: { ...devices["Desktop Chrome"], colorScheme: "light" },
    },
    {
      name: "móvil",
      use: { ...devices["Pixel 7"], colorScheme: "light" },
    },
  ],
  webServer: {
    command: `npm run build && npm run start -- --hostname 127.0.0.1 --port ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
