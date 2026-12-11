import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
export default defineConfig({
  testDir: '.',
  testMatch: /.*\.spec\.mjs/,
  outputDir: './test-results',
  timeout: 30_000,
  reporter: [['list']],
  // reducedMotion: Bildschirmfotos ohne halbfertige Animationen
  use: { baseURL: `http://127.0.0.1:${PORT}/`, locale: 'de-AT', timezoneId: 'Europe/Vienna', contextOptions: { reducedMotion: process.env.MOTION ? 'no-preference' : 'reduce' } },
  webServer: { command: 'node serve.mjs', url: `http://127.0.0.1:${PORT}/tests/serve.mjs`, reuseExistingServer: true },
  projects: [
    // Rechentests: einmal pro Engine reicht
    { name: 'calc-chromium', testMatch: /calc\.spec\.mjs/, use: { ...devices['Galaxy S9+'] } },
    { name: 'calc-webkit', testMatch: /calc\.spec\.mjs/, use: { ...devices['iPhone 13'] } },
    // Oberfläche: Samsung (Chromium) und iPhone (WebKit), hoch und quer
    { name: 'samsung-hoch', testMatch: /ui\.spec\.mjs/, use: { ...devices['Galaxy S9+'] } },
    { name: 'samsung-quer', testMatch: /ui\.spec\.mjs/, use: { ...devices['Galaxy S9+ landscape'] } },
    { name: 'iphone-hoch', testMatch: /ui\.spec\.mjs/, use: { ...devices['iPhone 13'] } },
    { name: 'iphone-quer', testMatch: /ui\.spec\.mjs/, use: { ...devices['iPhone 13 landscape'] } },
    { name: 'iphone-se', testMatch: /ui\.spec\.mjs/, use: { ...devices['iPhone SE'] } },
    // PDF der Arbeitskarte (nur Chromium kann PDF)
    { name: 'pdf', testMatch: /print\.spec\.mjs/, use: { browserName: 'chromium' } },
    { name: 'pwa', testMatch: /pwa\.spec\.mjs/, use: { browserName: 'chromium' } },
    { name: 'pwa-webkit', testMatch: /pwa\.spec\.mjs/, use: { ...devices['iPhone 13'] } },
  ],
});
