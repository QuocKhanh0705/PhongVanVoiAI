import { expect, test } from '@playwright/test';

test('web mở được', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('Phần A mở được', async ({ page }) => {
  await page.goto('http://localhost:5174/');
  await expect(page.locator('#app')).toBeVisible();
});
