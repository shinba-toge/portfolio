import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PORTFOLIO_TEST_PORT ?? 3107);
if (!Number.isInteger(port) || port < 1 || port > 65534) {
  throw new Error("PORTFOLIO_TEST_PORT must be a valid port number");
}

const executablePath = process.env.PLAYWRIGHT_CHROME_PATH;
const gpuBackend =
  { darwin: "metal", win32: "d3d11" }[process.platform as string] ?? "gl";
const baseURL = `http://127.0.0.1:${port}`;
const shortsURL = `http://127.0.0.1:${port + 1}`;
const shortsSpec = /shorts\.spec\.ts/;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  workers: 2,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      grepInvert: /@gpu/,
      testIgnore: shortsSpec,
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: { executablePath, args: ["--use-angle=swiftshader"] },
      },
    },
    {
      // The crystal only moves on a GPU.
      name: "gpu",
      grep: /@gpu/,
      testIgnore: shortsSpec,
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: { executablePath, args: [`--use-angle=${gpuBackend}`] },
      },
    },
    {
      // Runs on the build from `npm run build:shorts-fixture`, which lists one sample short.
      name: "shorts",
      testMatch: shortsSpec,
      use: {
        ...devices["Desktop Chrome"],
        baseURL: shortsURL,
        launchOptions: { executablePath, args: ["--use-angle=swiftshader"] },
      },
    },
  ],
  webServer: [
    {
      command: `npm run start -- --hostname 127.0.0.1 --port ${port}`,
      url: baseURL,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `SHORTS_FIXTURE=1 npm run start -- --hostname 127.0.0.1 --port ${port + 1}`,
      url: shortsURL,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
