import { expect, test } from '@playwright/test';
import { expectNoAxe, expectNoHorizontalScroll, setTheme } from './helpers';

const PAGES = ['/#/', '/#/notes', '/#/jobs', '/#/settings'];

for (const theme of ['light', 'dark'] as const) {
  test(`axe không báo lỗi ở chế độ ${theme}`, async ({ page }) => {
    await setTheme(page, theme);
    for (const p of PAGES) {
      await page.goto(p);
      await expect(page.locator('h1')).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expectNoAxe(page);
    }
  });
}

test('360 px không cuộn ngang, có thanh điều hướng dưới', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const p of PAGES) {
    await page.goto(p);
    await expect(page.locator('h1')).toBeVisible();
    await expectNoHorizontalScroll(page);
  }
  const nav = await page.locator('nav.nav').boundingBox();
  expect(nav!.y + nav!.height).toBeGreaterThan(700);
});

test('tải lại ở chế độ tối không nháy trắng: theme được đặt trước khi JS của app chạy', async ({ page }) => {
  await setTheme(page, 'dark');
  // Chặn mã của app: nếu nền vẫn tối thì theme được áp từ script trong <head>.
  await page.route(/\/src\/main\.tsx/, (r) => r.abort());
  await page.goto('/');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe('rgb(31, 26, 23)');
  await page.unroute(/\/src\/main\.tsx/);
  await page.goto('/');
  await expect(page.locator('h1')).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(31, 26, 23)');
});

test('lần đầu theo hệ điều hành, nút đổi ghi nhớ lựa chọn', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Đổi sang chế độ sáng' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('điều hướng bằng bàn phím', async ({ page, browserName }) => {
  // WebKit (như Safari mặc định) không đưa Tab tới link, Alt+Tab cũng không trên Playwright Windows.
  // Đây là hành vi trình duyệt, không phải lỗi app; Chromium và Firefox vẫn chạy test này.
  test.skip(browserName === 'webkit', 'WebKit không Tab tới link theo mặc định');
  const TAB = 'Tab';
  await page.goto('/');
  await page.keyboard.press(TAB);
  await expect(page.getByText('Bỏ qua điều hướng')).toBeFocused();
  await page.keyboard.press(TAB);
  await page.keyboard.press(TAB);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/notes$/);
});
