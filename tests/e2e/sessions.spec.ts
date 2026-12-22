import { expect, test } from '@playwright/test';
import { expectNoAxe, fixture, fixturePath } from './helpers';

const FILES = ['interview_tester_2026-12-22_2030.md', 'interview_chat_mode.md', 'interview_invalid_score.md'];

test('nạp cùng lúc ba file: hai vào, một báo lỗi đúng chỗ; nạp lại thì hỏi trùng', async ({ page }) => {
  // Ngày mặc định của file khung chat là hôm nay: cố định đồng hồ để thứ tự lịch sử không đổi theo ngày chạy test.
  await page.clock.setFixedTime(new Date('2026-12-22T21:00:00+07:00'));
  await page.goto('/');
  await expect(page.getByText('Chưa có buổi phỏng vấn nào. Hãy thử một buổi 5 câu, rồi nạp file kết quả vào đây.')).toBeVisible();
  await page.getByTestId('session-file-input').setInputFiles(FILES.map(fixturePath));

  // File từ khung chat không có giờ: hỏi ngày, mặc định hôm nay
  const d = page.locator('dialog[open]');
  await expect(d.getByRole('heading', { name: 'Ngày phỏng vấn' })).toBeVisible();
  await expect(d.getByText('"interview_chat_mode.md"')).toBeVisible();
  await d.getByLabel('Ngày phỏng vấn').fill('2026-12-15');
  await d.getByRole('button', { name: 'Nạp' }).click();

  const result = page.getByRole('status', { name: 'Kết quả nạp' });
  await expect(result.locator('li')).toHaveCount(3);
  await expect(result.locator('li[data-status="added"]')).toHaveCount(2);
  const err = result.locator('li[data-status="error"]');
  await expect(err).toContainText('interview_invalid_score.md');
  await expect(err).toContainText('Dữ liệu chưa đúng: Câu 1: điểm knowledge phải là số nguyên 1-5. Hãy nhờ AI xuất lại file.');
  await expect(page.getByRole('heading', { name: 'Lịch sử phiên (2)' })).toBeVisible();
  await expectNoAxe(page);

  // Nạp lại: hỏi Thay thế hay Bỏ qua
  await page.getByTestId('session-file-input').setInputFiles([fixturePath(FILES[0]!)]);
  await expect(page.getByRole('heading', { name: 'Phiên này đã được nạp' })).toBeVisible();
  await page.getByRole('button', { name: 'Bỏ qua' }).click();
  await expect(result.locator('li[data-status="skipped"]')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Lịch sử phiên (2)' })).toBeVisible();

  // Dán lại nội dung file khung chat: cùng id nên vẫn hỏi trùng
  await page.getByRole('button', { name: 'Dán nội dung' }).click();
  await page.locator('dialog[open]').getByLabel('Nội dung').fill(fixture(FILES[1]!));
  await page.locator('dialog[open]').getByRole('button', { name: 'Nạp' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Nạp' }).click(); // ngày
  await expect(page.getByRole('heading', { name: 'Phiên này đã được nạp' })).toBeVisible();
  await page.getByRole('button', { name: 'Thay thế' }).click();
  await expect(result.locator('li[data-status="replaced"]')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Lịch sử phiên (2)' })).toBeVisible();

  // Mở chi tiết phiên khung chat: điểm đã tính lại
  await page.getByRole('link', { name: 'Tester Junior' }).filter({ hasText: 'Tester Junior' }).last().click();
  await expect(page.getByText('Điểm đã được tính lại.')).toBeVisible();
  await expect(page.getByText('31/100')).toBeVisible();

  // Xóa có Hoàn tác
  await page.getByRole('button', { name: 'Xóa phiên' }).click();
  await expect(page.getByRole('heading', { name: 'Lịch sử phiên (1)' })).toBeVisible();
  await page.getByRole('button', { name: 'Hoàn tác' }).click();
  await expect(page.getByRole('heading', { name: 'Lịch sử phiên (2)' })).toBeVisible();
});

test('file chứa <img src=x onerror=...> trong hội thoại không chạy mã, không request ra ngoài', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  const evil = fixture('interview_tester_2026-12-22_2030.md')
    .replace('> Retest là chạy lại', '> <img src=x onerror="window.__xss=1"><script>window.__xss=2</script>![a](https://example.com/track.png) <a href="javascript:window.__xss=3">bấm</a> Retest là chạy lại');
  await page.goto('/');
  await page.getByRole('button', { name: 'Dán nội dung' }).click();
  await page.locator('dialog[open]').getByLabel('Nội dung').fill(evil);
  await page.locator('dialog[open]').getByRole('button', { name: 'Nạp' }).click();
  await page.getByRole('link', { name: 'Tester Junior' }).click();
  await expect(page.getByRole('article', { name: 'Nội dung phiên' })).toContainText('Retest là chạy lại');
  await page.getByRole('article', { name: 'Nội dung phiên' }).getByText('bấm').click().catch(() => undefined);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  expect(await page.locator('article img, article script').count()).toBe(0);
  expect(requests.filter((u) => !u.startsWith('http://localhost:'))).toEqual([]);
});

test('dữ liệu mẫu có nhãn riêng và xóa bằng một nút', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Xem dữ liệu mẫu' }).click();
  await expect(page.getByText('dữ liệu mẫu', { exact: true })).toBeVisible();
  await expect(page.getByText('Mẫu', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Xóa dữ liệu mẫu' }).click();
  await expect(page.getByRole('button', { name: 'Xem dữ liệu mẫu' })).toBeVisible();
});
