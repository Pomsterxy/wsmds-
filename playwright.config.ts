import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/e2e', fullyParallel: true, workers: 4, timeout: 60_000, expect: { timeout: 6000 }, reporter: 'list',
  use: { baseURL: 'http://localhost:4173', locale: 'de-DE', actionTimeout: 6000, viewport: { width: 1280, height: 800 } },
  webServer: { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: true },
});
