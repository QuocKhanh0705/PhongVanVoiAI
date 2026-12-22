import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  timeout: 30_000,
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // N-02: chạy thêm trên Firefox và WebKit (nhân Safari) bằng `npm run e2e:browsers`.
    // Bỏ các test cần cấp quyền clipboard (Playwright không cấp được trên Firefox, WebKit) và test đo tốc độ trên máy chủ dev
    // (đo trên bản build ở cả ba trình duyệt: xem PROGRESS.md, nghiệm thu N-01).
    ...(['firefox', 'webkit'] as const).map((b) => ({
      name: b,
      use: { ...devices[b === 'firefox' ? 'Desktop Firefox' : 'Desktop Safari'] },
      testMatch: /(smoke|shell|notes|sessions|dashboard|review|stories|interview|storage|question-bank)\.spec\.ts$/,
      grepInvert: /100 phiên vẽ dưới 1 giây|không gọi được Claude thì chuyển sang chế độ khung chat/,
    })),
  ],
  webServer: [
    { command: 'npx vite --port 5173 --strictPort', url: 'http://localhost:5173', reuseExistingServer: !process.env.CI, timeout: 60_000 },
    { command: 'npx vite --config vite.interview.config.ts --port 5174 --strictPort', url: 'http://localhost:5174', reuseExistingServer: !process.env.CI, timeout: 60_000 },
  ],
});
