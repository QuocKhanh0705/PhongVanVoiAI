// Kho chuyện STAR (R-03): thêm, sửa, xóa, tìm trong Ghi chú, có trong sao lưu.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { expectNoAxe, expectNoHorizontalScroll, setTheme } from './helpers';

async function openStories(page: Page) {
  await page.goto('/#/notes');
  await page.getByRole('tab', { name: 'Kho chuyện STAR' }).click();
  await expect(page.getByRole('tab', { name: 'Kho chuyện STAR' })).toHaveAttribute('aria-selected', 'true');
}

async function addStory(page: Page, title: string, kw: string) {
  await page.getByRole('button', { name: 'Thêm chuyện' }).first().click();
  const d = page.locator('dialog[open]');
  await d.getByLabel('Tiêu đề').fill(title);
  await d.getByLabel('Keyword (không bắt buộc, tối đa 8)').fill(kw);
  await d.getByLabel('Keyword (không bắt buộc, tối đa 8)').press('Enter');
  await d.getByLabel('Bối cảnh (Situation)').fill('Còn hai ngày là phát hành bản mới, luồng thanh toán vừa đổi.');
  await d.getByLabel('Nhiệm vụ (Task)').fill('Tôi phụ trách kiểm thử luồng thanh toán.');
  await d.getByLabel('Hành động (Action)').fill('Tôi viết lại bộ ca kiểm thử hồi quy và chạy trên ba trình duyệt.');
  await d.getByLabel('Kết quả (Result)').fill('Bắt được ba lỗi nghiêm trọng trước khi phát hành.');
  await d.getByRole('button', { name: 'Lưu chuyện' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
}

test('thêm, kiểm lỗi, tìm không dấu, sửa, xóa rồi hoàn tác', async ({ page }) => {
  await openStories(page);
  await expect(page.getByText('Chưa có chuyện nào.', { exact: false })).toBeVisible();
  await expectNoAxe(page);

  // Lưu form trống: báo lỗi tại trường, focus vào trường lỗi đầu tiên
  await page.getByRole('button', { name: 'Thêm chuyện' }).first().click();
  const d = page.locator('dialog[open]');
  await d.getByRole('button', { name: 'Lưu chuyện' }).click();
  await expect(d.getByText('Tiêu đề cần ít nhất 3 ký tự.')).toBeVisible();
  await expect(d.getByText('Hãy kể bạn đã làm gì.')).toBeVisible();
  await expect(d.getByLabel('Tiêu đề')).toBeFocused();
  await expectNoAxe(page);
  await d.getByRole('button', { name: 'Hủy' }).click();

  await addStory(page, 'Tìm ra lỗi thanh toán trước ngày phát hành', 'regression testing');
  const card = page.getByRole('article', { name: 'Chuyện: Tìm ra lỗi thanh toán trước ngày phát hành' });
  await expect(card).toContainText('regression testing');
  await card.getByRole('button', { name: 'Xem đủ' }).click();
  await expect(card).toContainText('Hành động (Action)');
  await expect(card).toContainText('chạy trên ba trình duyệt');

  await page.getByLabel('Tìm chuyện').fill('thanh toan');
  await expect(page.getByText('1 / 1 chuyện')).toBeVisible();
  await page.getByLabel('Tìm chuyện').fill('khong co gi');
  await expect(page.getByText('Không có chuyện nào khớp.')).toBeVisible();
  await page.getByLabel('Tìm chuyện').fill('');

  await card.getByRole('button', { name: 'Sửa' }).click();
  await page.locator('dialog[open]').getByLabel('Tiêu đề').fill('Lỗi thanh toán phút chót');
  await page.locator('dialog[open]').getByRole('button', { name: 'Lưu chuyện' }).click();
  const renamed = page.getByRole('article', { name: 'Chuyện: Lỗi thanh toán phút chót' });
  await expect(renamed).toBeVisible();

  await renamed.getByRole('button', { name: 'Xóa' }).click();
  await expect(renamed).toHaveCount(0);
  await page.getByRole('button', { name: 'Hoàn tác' }).click();
  await expect(renamed).toBeVisible();
});

test('tìm trong Ghi chú cũng thấy chuyện STAR', async ({ page }) => {
  await page.goto('/#/notes');
  await page.getByRole('button', { name: 'Thêm ghi chú' }).first().click();
  const d = page.locator('dialog[open]');
  await d.getByLabel('Keyword (1-8)').fill('regression testing');
  await d.getByLabel('Keyword (1-8)').press('Enter');
  await d.getByLabel('Câu hỏi').fill('Regression testing khác retest ở điểm nào?');
  await d.getByLabel('Đáp án').fill('Retest chạy lại đúng ca lỗi, regression chạy lại các ca liên quan.');
  await d.getByRole('button', { name: 'Lưu ghi chú' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.getByRole('tab', { name: 'Kho chuyện STAR' }).click();
  await addStory(page, 'Tìm ra lỗi thanh toán trước ngày phát hành', 'regression testing');

  await page.getByRole('tab', { name: 'Câu hỏi và đáp án' }).click();
  await page.getByLabel('Tìm ghi chú').fill('regression');
  await page.getByRole('button', { name: 'Có 1 chuyện STAR khớp' }).click();
  await expect(page.getByLabel('Tìm chuyện')).toHaveValue('regression');
  await expect(page.getByRole('article', { name: 'Chuyện: Tìm ra lỗi thanh toán trước ngày phát hành' })).toBeVisible();
});

test('chuyện STAR có trong file sao lưu', async ({ page }) => {
  await openStories(page);
  await addStory(page, 'Chuyện để sao lưu', 'SQL');
  await page.goto('/#/settings');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Xuất file sao lưu' }).click()]);
  const backup = JSON.parse(readFileSync((await dl.path())!, 'utf8')) as { stories: { title: string; keywordIds: string[] }[]; keywords: { id: string; name: string }[] };
  expect(backup.stories.map((s) => s.title)).toEqual(['Chuyện để sao lưu']);
  expect(backup.keywords.find((k) => k.id === backup.stories[0]!.keywordIds[0])?.name).toBe('SQL');
});

for (const theme of ['light', 'dark'] as const) {
  test(`kho chuyện ${theme}, 360 px không cuộn ngang`, async ({ page }) => {
    await setTheme(page, theme);
    await page.setViewportSize({ width: 360, height: 740 });
    await openStories(page);
    await addStory(page, 'Tìm ra lỗi thanh toán trước ngày phát hành', 'regression testing');
    await page.getByRole('button', { name: 'Xem đủ' }).click();
    await expectNoHorizontalScroll(page);
    await expectNoAxe(page);
  });
}
