import { expect, test, type Page } from '@playwright/test';
import { expectNoAxe } from './helpers';

async function addNote(page: Page, kws: string[], question: string, answer: string) {
  await page.getByRole('button', { name: 'Thêm ghi chú' }).first().click();
  const d = page.locator('dialog[open]');
  for (const k of kws) {
    await d.getByLabel('Keyword (1-8)').fill(k);
    await d.getByLabel('Keyword (1-8)').press('Enter');
  }
  await d.getByLabel('Câu hỏi').fill(question);
  await d.getByLabel('Đáp án').fill(answer);
  await d.getByRole('button', { name: 'Lưu ghi chú' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
}

test('thêm, sửa, tìm không dấu, xóa rồi hoàn tác', async ({ page }) => {
  await page.goto('/#/notes');
  await expect(page.getByText('Lưu câu hỏi đầu tiên bạn muốn nhớ.')).toBeVisible();

  // Lỗi hiện tại trường
  await page.getByRole('button', { name: 'Thêm ghi chú' }).first().click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Lưu ghi chú' }).click();
  await expect(page.getByText('Cần ít nhất 1 keyword.')).toBeVisible();
  await expect(page.getByText('Câu hỏi cần ít nhất 10 ký tự.')).toBeVisible();
  await expect(page.getByText('Đáp án cần ít nhất 20 ký tự.')).toBeVisible();
  await expectNoAxe(page);
  // Đóng khi chưa lưu thì hỏi lại
  await page.locator('dialog[open]').getByLabel('Câu hỏi').fill('Một câu hỏi đang gõ dở');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Đóng mà không lưu?' })).toBeVisible();
  await page.getByRole('button', { name: 'Đóng, không lưu' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);

  await addNote(page, ['Regression Testing'], 'Regression testing là gì?', 'Chạy lại các ca kiểm thử đã đạt để chắc thay đổi không làm hỏng chức năng cũ.');
  await addNote(page, ['SQL'], 'INNER JOIN khác LEFT JOIN thế nào?', 'INNER JOIN chỉ lấy dòng khớp ở cả hai bảng, LEFT JOIN giữ mọi dòng bảng trái.');
  await expect(page.getByText('2 / 2 ghi chú')).toBeVisible();

  // Gợi ý keyword đã dùng, chuẩn hóa: "api  testing" và "API Testing" là một
  await addNote(page, ['regression   testing'], 'Khi nào nên chạy regression?', 'Sau mỗi lần sửa lỗi hoặc thêm chức năng, trước khi phát hành.');
  await page.goto('/#/settings');
  await expect(page.locator('#keywords').getByText('2 ghi chú')).toBeVisible();
  await page.goto('/#/notes');

  // Tìm không dấu
  await page.getByLabel('Tìm ghi chú').fill('kiem thu da dat');
  await expect(page.getByText('1 / 3 ghi chú')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Regression testing là gì?' })).toBeVisible();
  await page.getByLabel('Tìm ghi chú').fill('');

  // Sửa
  const card = page.getByRole('article', { name: 'Ghi chú: INNER JOIN khác LEFT JOIN thế nào?' });
  await card.getByRole('button', { name: 'Sửa' }).click();
  await page.locator('dialog[open]').getByText('Đã nắm').click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Lưu ghi chú' }).click();
  await expect(card.getByText('Đã nắm')).toBeVisible();

  // Lọc theo mức độ thuộc
  await page.getByLabel('Mức độ thuộc').selectOption('mastered');
  await expect(page.getByText('1 / 3 ghi chú')).toBeVisible();
  await page.getByLabel('Mức độ thuộc').selectOption('');

  // Xóa rồi hoàn tác
  await card.getByRole('button', { name: 'Xóa' }).click();
  await expect(page.getByText('2 / 2 ghi chú')).toBeVisible();
  await page.getByRole('button', { name: 'Hoàn tác' }).click();
  await expect(page.getByText('3 / 3 ghi chú')).toBeVisible();
  await expect(card.getByText('Đã nắm')).toBeVisible();
});

test('gộp keyword trong Cài đặt chuyển ghi chú theo', async ({ page }) => {
  await page.goto('/#/notes');
  await addNote(page, ['Kiểm thử hồi quy'], 'Kiểm thử hồi quy là gì vậy?', 'Chạy lại các ca kiểm thử cũ sau khi có thay đổi trong mã.');
  await addNote(page, ['regression testing'], 'Regression testing là gì?', 'Chạy lại các ca kiểm thử đã đạt để chắc thay đổi không làm hỏng.');
  await page.goto('/#/settings');
  await page.getByRole('button', { name: 'Gộp keyword Kiểm thử hồi quy' }).click();
  await page.locator('dialog[open]').getByLabel('Gộp vào keyword').selectOption({ label: 'regression testing' });
  await page.locator('dialog[open]').getByRole('button', { name: 'Gộp', exact: true }).click();
  await expect(page.locator('#keywords').getByText('2 ghi chú')).toBeVisible();
  await expect(page.locator('#keywords').getByText('Đồng nghĩa: Kiểm thử hồi quy')).toBeVisible();
  await page.goto('/#/notes');
  await page.getByLabel('Tìm ghi chú').fill('kiem thu hoi quy');
  await expect(page.getByText('2 / 2 ghi chú')).toBeVisible();
});
