import { expect, test } from '@playwright/test';
import { expectNoAxe, fixture, fixturePath } from './helpers';

async function importFixtures(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByTestId('session-file-input').setInputFiles([fixturePath('interview_tester_2026-12-22_2030.md'), fixturePath('interview_chat_mode.md')]);
  await page.locator('dialog[open]').getByLabel('Ngày phỏng vấn').fill('2026-12-15');
  await page.locator('dialog[open]').getByRole('button', { name: 'Nạp' }).click();
  await expect(page.getByTestId('stat-count')).toHaveText('2');
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-20T10:00:00+07:00'));
});

test('số trên màn hình khớp số tính tay từ fixtures; lọc đổi mọi khu vực', async ({ page }) => {
  await importFixtures(page);
  await expect(page.getByTestId('stat-latest')).toHaveText('65');
  await expect(page.getByTestId('stat-delta')).toHaveText('+34 so với phiên trước');
  await expect(page.getByTestId('stat-weak')).toHaveText('2');
  const weak = page.locator('#weak');
  await expect(weak.getByRole('heading', { name: 'Kiến thức cần nắm lại (2)' })).toBeVisible();
  await expect(weak.getByRole('article', { name: 'Cần nắm lại: SQL' })).toContainText('Ôn gấp');
  await expect(weak.getByRole('article', { name: 'Cần nắm lại: SQL' })).toContainText('0 điểm');
  await expect(weak.getByRole('article', { name: 'Cần nắm lại: boundary value analysis' })).toContainText('Cần ôn');
  await expect(weak.getByRole('article', { name: 'Cần nắm lại: boundary value analysis' })).toContainText('50 điểm');
  const radarRows = page.locator('#radar tbody tr');
  await expect(radarRows.nth(0)).toHaveText(/Kiến thức\s*3\.0\s*3\.0/);
  await expect(radarRows.nth(1)).toHaveText(/Chiều sâu\s*2\.5\s*2\.0/);
  await expect(radarRows.nth(4)).toHaveText(/Tự tin \(đo qua cách viết\)\s*3\.0\s*4\.0/);
  await expect(page.locator('#trend canvas')).toBeVisible();
  await expect(page.locator('#keywords-chart li').first()).toContainText('SQL');
  await expect(page.getByTestId('style-words')).toHaveText('50');
  await expect(page.getByTestId('style-seconds')).toHaveText('96 giây');
  await expect(page.getByTestId('style-hedges')).toHaveText('2');
  await expectNoAxe(page);

  // Lọc 30 ngày: chỉ còn phiên 22/12
  await page.getByLabel('Thời gian').selectOption('30');
  await expect(page.getByTestId('stat-count')).toHaveText('1');
  await expect(page.getByTestId('stat-delta')).toHaveText('Chưa có phiên trước');
  await expect(page.getByTestId('stat-weak')).toHaveText('1');
  await expect(page.locator('#trend')).toHaveCount(0);
  await expect(page.locator('#keywords-chart li', { hasText: 'SQL' })).toHaveCount(0);
  await expect(page.locator('#radar tbody tr').nth(0)).toHaveText(/Kiến thức\s*3\.0\s*-/);
  await expect(page.getByRole('heading', { name: 'Lịch sử phiên (1)' })).toBeVisible();
  // Lọc cấp độ không có phiên
  await page.getByLabel('Thời gian').selectOption('all');
  await page.getByLabel('Cấp độ').selectOption('Senior');
  await expect(page.getByTestId('stat-count')).toHaveText('0');
  await expect(page.getByTestId('stat-latest')).toHaveText('-');
  await expect(page.getByTestId('style-words')).toHaveText('-');
});

test('đổi sáng tối thì biểu đồ đổi màu', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ic-theme', 'light'));
  await importFixtures(page);
  await expect(page.locator('#trend canvas')).toHaveAttribute('data-series-color', '#b8481f');
  await page.getByRole('button', { name: 'Đổi sang chế độ tối' }).click();
  await expect(page.locator('#trend canvas')).toHaveAttribute('data-series-color', '#f2a477');
  await expect(page.locator('#radar canvas')).toHaveAttribute('data-series-color', '#f2a477');
  await expectNoAxe(page);
});

test('nút Tạo ghi chú điền sẵn keyword và câu hỏi', async ({ page }) => {
  await importFixtures(page);
  await page.getByRole('article', { name: 'Cần nắm lại: SQL' }).getByRole('link', { name: 'Tạo ghi chú' }).click();
  const d = page.locator('dialog[open]');
  await expect(d.getByRole('button', { name: 'Bỏ keyword SQL' })).toBeVisible();
  await expect(d.getByLabel('Câu hỏi')).toHaveValue('INNER JOIN khác LEFT JOIN thế nào?');
  await d.getByLabel('Đáp án').fill('INNER JOIN chỉ lấy dòng khớp, LEFT JOIN giữ mọi dòng bảng trái.');
  await d.getByRole('button', { name: 'Lưu ghi chú' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0); // chờ lưu xong rồi mới rời trang
  await page.goto('/');
  await expect(page.getByRole('article', { name: 'Cần nắm lại: SQL' }).getByRole('link', { name: 'Mở ghi chú' })).toBeVisible();
});

test('100 phiên vẽ dưới 1 giây', async ({ page }) => {
  const md = fixture('interview_tester_2026-12-22_2030.md');
  const data = JSON.parse(md.split('```json\n')[1]!.split('\n```')[0]!);
  const sessions = Array.from({ length: 100 }, (_, i) => {
    const d = new Date(Date.UTC(2026, 0, 1) + i * 86_400_000).toISOString();
    const qs = data.questions.map((q: { keywords: string[] }, j: number) => ({ ...q, keywords: [`kw ${(i + j) % 30}`, ...q.keywords.slice(1)] }));
    return { sessionId: `s-${i}`, date: d, data: { ...data, sessionId: `s-${i}`, startedAt: d.replace('Z', '+00:00'), endedAt: null, questions: qs }, rawMarkdown: md, importedAt: d, isSample: false };
  });
  const backup = { app: 'interview-coach', backupVersion: 1, exportedAt: new Date().toISOString(), keywords: [], notes: [], jobs: [], sessions, stories: [], settings: {} };
  await page.goto('/#/settings');
  await page.getByTestId('backup-file-input').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await expect(page.getByText('Đã nhập xong.')).toBeVisible();
  const t0 = Date.now();
  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.getByTestId('stat-count')).toHaveText('100');
  await expect(page.locator('#radar canvas')).toBeVisible();
  await expect(page.locator('#trend canvas')).toBeVisible();
  const ms = Date.now() - t0;
  console.log(`Dashboard 100 phiên: ${ms} ms`);
  expect(ms).toBeLessThan(1000);
});
