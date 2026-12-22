// Thẻ ghi nhớ (R-01) và cảnh báo câu hỏi trùng (B1-07).
import { expect, test, type Page } from '@playwright/test';
import { expectNoAxe, expectNoHorizontalScroll, setTheme } from './helpers';

async function addNote(page: Page, kw: string, question: string, answer: string, mastery?: string) {
  await page.goto('/#/notes');
  await page.getByRole('button', { name: 'Thêm ghi chú' }).first().click();
  const d = page.locator('dialog[open]');
  await d.getByLabel('Keyword (1-8)').fill(kw);
  await d.getByLabel('Keyword (1-8)').press('Enter');
  await d.getByLabel('Câu hỏi').fill(question);
  await d.getByLabel('Đáp án').fill(answer);
  if (mastery) await d.getByRole('radio', { name: mastery }).check({ force: true });
  await d.getByRole('button', { name: 'Lưu ghi chú' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
}

const day = (d: string) => new Date(`${d}T09:00:00+07:00`);

test('ôn thẻ: lật, Nhớ, hoàn tác, Quên, sang ngày mai thẻ quay lại', async ({ page }) => {
  await page.clock.setFixedTime(day('2027-03-01'));
  await addNote(page, 'regression testing', 'Regression testing khác retest ở điểm nào?', 'Retest chạy lại đúng ca lỗi. Regression chạy lại các ca liên quan.');
  await addNote(page, 'SQL', 'INNER JOIN khác LEFT JOIN thế nào?', 'INNER chỉ lấy dòng khớp cả hai bảng.', 'Đã nắm');

  await page.getByRole('link', { name: 'Ôn tập' }).click();
  await expect(page).toHaveURL(/#\/review$/);
  await expect(page.getByRole('heading', { name: 'Ôn tập', level: 1 })).toBeVisible();
  // Thẻ Đã nắm không vào lịch ôn
  await expect(page.getByText('1 thẻ đến hạn hôm nay.')).toBeVisible();
  const card = page.getByRole('article', { name: 'Thẻ ôn tập' });
  await expect(card.getByRole('heading', { name: 'Regression testing khác retest ở điểm nào?' })).toBeVisible();
  await expect(card.getByText('Retest chạy lại đúng ca lỗi.', { exact: false })).toHaveCount(0);
  await expectNoAxe(page);

  await card.getByRole('button', { name: 'Lật thẻ' }).click();
  await expect(card.getByLabel('Đáp án')).toContainText('Retest chạy lại đúng ca lỗi.');
  await expect(card.getByLabel('Đáp án')).toBeFocused();
  await expect(card.getByText('Ôn lại ngày mai.')).toHaveCount(2); // Quên và Nhớ (bước 0) đều hẹn ngày mai
  await expectNoAxe(page);

  await card.getByRole('button', { name: 'Nhớ' }).click();
  await expect(page.getByText('Xong thẻ hôm nay. Mai quay lại nhé!')).toBeVisible();
  await expect(page.getByText('Thẻ tiếp theo đến hạn ngày 02/03/2027.')).toBeVisible();
  await expect(page.getByText('Đã ôn 1 thẻ.', { exact: false })).toBeVisible();
  // Hoàn tác đưa thẻ về
  await page.getByRole('button', { name: 'Hoàn tác' }).click();
  await expect(card.getByRole('button', { name: 'Lật thẻ' })).toBeVisible();
  await expect(page.getByText('1 thẻ đến hạn hôm nay.')).toBeVisible();

  // Sang ngày mai: Nhớ lần nữa ở bước 1 → 3 ngày
  await card.getByRole('button', { name: 'Lật thẻ' }).click();
  await card.getByRole('button', { name: 'Nhớ' }).click();
  await page.clock.setFixedTime(day('2027-03-02'));
  await page.reload();
  await card.getByRole('button', { name: 'Lật thẻ' }).click();
  await expect(card.getByText('Ôn lại sau 3 ngày.')).toBeVisible();
  await card.getByRole('button', { name: 'Quên' }).click();
  await expect(page.getByText('Thẻ tiếp theo đến hạn ngày 03/03/2027.')).toBeVisible();

  // Mức độ thuộc trong Ghi chú cập nhật theo lần ôn
  await page.goto('/#/notes');
  await expect(page.getByRole('article', { name: 'Ghi chú: Regression testing khác retest ở điểm nào?' })).toContainText('Chưa nhớ');

  // Qua nửa đêm: 23:59 ngày 2 chưa có thẻ, 00:01 ngày 3 thẻ đến hạn
  await page.clock.setFixedTime(new Date('2027-03-02T23:59:00+07:00'));
  await page.goto('/#/review');
  await expect(page.getByText('Không còn thẻ đến hạn hôm nay.')).toBeVisible();
  await page.clock.setFixedTime(new Date('2027-03-03T00:01:00+07:00'));
  await page.reload();
  await expect(page.getByText('1 thẻ đến hạn hôm nay.')).toBeVisible();
});

test('chưa có ghi chú thì mời thêm ghi chú', async ({ page }) => {
  await page.goto('/#/review');
  await expect(page.getByText('Lưu câu hỏi đầu tiên bạn muốn nhớ.')).toBeVisible();
  await page.getByRole('link', { name: 'Thêm ghi chú' }).click();
  await expect(page.locator('dialog[open]')).toBeVisible();
});

for (const theme of ['light', 'dark'] as const) {
  test(`màn Ôn tập ${theme}, 360 px không cuộn ngang`, async ({ page }) => {
    await setTheme(page, theme);
    await page.setViewportSize({ width: 360, height: 740 });
    await addNote(page, 'boundary value analysis', 'Bạn áp dụng boundary value analysis thế nào?', 'Chọn giá trị tại biên, ngay dưới và ngay trên biên.');
    await page.getByRole('link', { name: 'Ôn tập' }).click();
    await page.getByRole('button', { name: 'Lật thẻ' }).click();
    await expectNoHorizontalScroll(page);
    await expectNoAxe(page);
  });
}

test('câu hỏi trùng sau chuẩn hóa: hiện ghi chú cũ, vẫn cho lưu', async ({ page }) => {
  await addNote(page, 'SQL', 'INNER JOIN khác LEFT JOIN thế nào?', 'INNER chỉ lấy dòng khớp cả hai bảng.');
  await page.getByRole('button', { name: 'Thêm ghi chú' }).first().click();
  const d = page.locator('dialog[open]');
  await d.getByLabel('Keyword (1-8)').fill('SQL');
  await d.getByLabel('Keyword (1-8)').press('Enter');
  await d.getByLabel('Câu hỏi').fill('  inner join KHÁC left   join thế nào ');
  await expect(d.getByText('Đã có ghi chú với câu hỏi giống hệt', { exact: false })).toBeVisible();
  await expect(d.getByText('INNER JOIN khác LEFT JOIN thế nào?')).toBeVisible();
  await d.getByLabel('Đáp án').fill('Một đáp án khác, vẫn đủ dài để lưu.');
  await d.getByRole('button', { name: 'Lưu ghi chú' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.getByRole('article', { name: /^Ghi chú: / })).toHaveCount(2);
});
