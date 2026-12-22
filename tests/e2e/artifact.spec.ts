// Kiểm bản artifact/interview.html đã build (npm run build:interview), không dùng máy chủ dev.
import { expect, test } from '@playwright/test';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { expectNoAxe } from './helpers';

const file = fileURLToPath(new URL('../../artifact/interview.html', import.meta.url));
const html = readFileSync(file, 'utf8');

test('một file dưới 150 KB, không minify, không tải gì từ mạng, không có AI giả', () => {
  expect(statSync(file).size).toBeLessThan(150 * 1024);
  expect(html).not.toMatch(/(?:src|href)\s*=\s*["']?\s*https?:/i);
  expect(html).not.toMatch(/<script[^>]+src=/i);
  expect(html).not.toMatch(/<link[^>]+rel=["']?stylesheet/i);
  expect(html).not.toContain('MockAI');
  expect(html).not.toContain('createMockAI(');
  // Không minify: mã còn xuống dòng và thụt lề như bản gốc.
  expect(html.split('\n').length).toBeGreaterThan(1000);
  expect(html).toContain('function startSession()');
});

test('mở ngoài Claude thì vào chế độ sao chép prompt', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const outside: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) outside.push(r.url());
  });
  await page.goto(pathToFileURL(file).href);
  await expect(page.getByText('Trang này không chạy bên trong Claude nên không gọi được AI.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Bắt đầu' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Sao chép prompt phỏng vấn' }).click();
  await expect(page.getByText('Hãy điền đủ thông tin', { exact: false })).toBeVisible();
  await page.getByLabel('Cấp độ').selectOption('Junior');
  await page.getByRole('button', { name: 'Sao chép prompt phỏng vấn' }).click();
  const shown = page.getByLabel('Nội dung vừa sao chép');
  await expect(shown).toContainText('Junior');
  expect(await shown.textContent()).not.toContain('{{');
  await expectNoAxe(page);
  expect(outside).toEqual([]);
});
