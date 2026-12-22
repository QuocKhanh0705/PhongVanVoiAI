import { expect, test } from '@playwright/test';
import { expectNoAxe, fixture } from './helpers';

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });
const clip = (page: import('@playwright/test').Page) => page.evaluate(() => navigator.clipboard.readText().then((t) => t.replace(/\r\n/g, '\n')));

test('phỏng vấn trong khung chat: prompt không còn {{, dán kết quả thì nạp được', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Bắt đầu phỏng vấn' }).click();
  const d = page.locator('dialog[open]');
  await expect(d.getByText('Chưa có link phòng phỏng vấn.')).toBeVisible();
  await d.getByRole('radio', { name: 'Trong khung chat' }).check({ force: true });
  // Thiếu cấp độ thì khóa nút
  await expect(d.getByRole('button', { name: 'Sao chép prompt phỏng vấn' })).toBeDisabled();
  await d.getByLabel('Cấp độ').selectOption('Junior');
  await d.getByLabel('Keyword ưu tiên (không bắt buộc)').fill('SQL\nAPI testing');
  await expectNoAxe(page);

  await d.getByRole('button', { name: 'Sao chép prompt phỏng vấn' }).click();
  const interview = await clip(page);
  expect(interview).not.toContain('{{');
  expect(interview).toContain('vị trí Tester, cấp độ Junior');
  expect(interview).toContain('SQL, API testing');

  await d.getByRole('button', { name: 'Sao chép prompt chấm điểm' }).click();
  const score = await clip(page);
  expect(score).not.toContain('{{');
  expect(score).toContain('"level": "Junior"');

  // Dán kết quả AI trả về (fixture khung chat)
  await d.getByRole('button', { name: 'Dán kết quả' }).click();
  const p = page.locator('dialog[open]');
  await p.getByLabel('Nội dung').fill(fixture('interview_chat_mode.md'));
  await p.getByRole('button', { name: 'Nạp' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Nạp' }).click();
  await expect(page.getByRole('status', { name: 'Kết quả nạp' }).locator('li[data-status="added"]')).toHaveCount(1);
  await expect(page.getByTestId('stat-latest')).toHaveText('31');
});

test('có link artifact thì hiện nút mở', async ({ page }) => {
  await page.goto('/#/settings');
  await page.getByLabel('Link artifact').fill('http://example.com/x');
  await page.getByRole('button', { name: 'Lưu link' }).click();
  await expect(page.getByText('Link artifact phải bắt đầu bằng https://claude.ai/')).toBeVisible();
  await page.getByLabel('Link artifact').fill('https://claude.ai/artifact/abc');
  await page.getByRole('button', { name: 'Lưu link' }).click();
  await page.getByRole('link', { name: 'Dashboard' }).click();
  await page.getByRole('button', { name: 'Bắt đầu phỏng vấn' }).click();
  await expect(page.getByRole('link', { name: 'Mở phòng phỏng vấn' })).toHaveAttribute('href', 'https://claude.ai/artifact/abc');
});
