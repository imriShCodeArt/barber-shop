import { defineConfig, devices } from '@playwright/test';

const port = 3211;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: Boolean(process.env.CI),
  workers: 1,
  timeout: 60_000,
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    actionTimeout: 15_000,
  },
  webServer: [
    {
      command: `npm run dev -- --hostname 127.0.0.1 --port ${port}`,
      url: `${baseURL}/sign-in`,
      timeout: 120_000,
      reuseExistingServer: false,
    },
    {
      command:
        'npm exec --no -- vite tests/fixtures/ui --host 127.0.0.1 --port 3212 --strictPort',
      url: 'http://127.0.0.1:3212',
      reuseExistingServer: false,
    },
  ],
});
