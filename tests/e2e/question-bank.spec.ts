// Bộ câu hỏi mẫu (R-04): xem trước, chọn câu, nhập thành ghi chú; câu đã có thì không nhập lại.
import { expect, test } from '@playwright/test';
import { expectNoAxe, expectNoHorizontalScroll, setTheme } from './helpers';

test('xem trước, chọn hai câu, nhập; mở lại thì hai câu đó là Đã có; nhập phần còn lại', async ({ page }) => {
  await page.goto('/#/notes');
  await page.getByRole('button', { name: 'Xem bộ câu hỏi mẫu' }).click();
  const d = page.locator('dialog[open]');
  await expect(d.getByRole('heading', { name: 'Bộ câu hỏi mẫu IT Tester' })).toBeVisible();
  await expect(d.getByRole('note')).toContainText('Đọc lại và sửa đáp án theo kinh nghiệm thật của bạn');
  const total = await d.getByRole('checkbox').count();
  expect(total).toBeGreaterThanOrEqual(28);
  await expect(d.getByRole('button', { name: 'Nhập 0 câu' })).toBeDisabled();

  // Xem trước đáp án
  const item = d.locator('li').filter({ hasText: 'Regression testing khác retest ở điểm nào?' });
  await item.getByText('Xem đáp án').click();
  await expect(item).toContainText('Retest là chạy lại đúng ca đã làm lộ lỗi');
  await expectNoAxe(page);

  await d.getByLabel('Regression testing khác retest ở điểm nào?').check();
  await d.getByLabel('INNER JOIN khác LEFT JOIN thế nào?').check();
  await d.getByRole('button', { name: 'Nhập 2 câu' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.getByText('2 / 2 ghi chú')).toBeVisible();
  const note = page.getByRole('article', { name: 'Ghi chú: INNER JOIN khác LEFT JOIN thế nào?' });
  await expect(note).toContainText('SQL');
  await expect(note).toContainText('Chưa nhớ');

  await page.getByRole('button', { name: 'Bộ câu hỏi mẫu' }).click();
  const d2 = page.locator('dialog[open]');
  await expect(d2.getByLabel('Regression testing khác retest ở điểm nào?')).toBeDisabled();
  await expect(d2.locator('li').filter({ hasText: 'INNER JOIN khác LEFT JOIN thế nào?' })).toContainText('Đã có');
  await d2.getByRole('button', { name: `Chọn tất cả (${total - 2})` }).click();
  await d2.getByRole('button', { name: `Nhập ${total - 2} câu` }).click();
  await expect(page.getByText(`${total} / ${total} ghi chú`)).toBeVisible();

  // Câu mới nhập đến hạn ôn hôm nay
  await page.getByRole('link', { name: 'Ôn tập' }).click();
  await expect(page.getByText(`${total} thẻ đến hạn hôm nay.`)).toBeVisible();
});

for (const theme of ['light', 'dark'] as const) {
  test(`bộ câu hỏi mẫu ${theme}, 360 px không cuộn ngang`, async ({ page }) => {
    await setTheme(page, theme);
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/#/notes');
    await page.getByRole('button', { name: 'Xem bộ câu hỏi mẫu' }).click();
    await page.locator('dialog[open]').getByText('Xem đáp án').first().click();
    await expectNoHorizontalScroll(page);
    await expectNoAxe(page);
  });
}
