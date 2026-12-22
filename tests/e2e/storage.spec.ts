// N-03: lưu thất bại (đầy bộ nhớ, chế độ ẩn danh) thì báo rõ và giữ nội dung form.
import { expect, test } from '@playwright/test';
import { expectNoAxe } from './helpers';

test('trình duyệt từ chối ghi: báo rõ, form giữ nguyên, lưu lại được khi hết lỗi', async ({ page }) => {
  await page.goto('/#/notes');
  await page.getByRole('button', { name: 'Thêm ghi chú' }).first().click();
  const d = page.locator('dialog[open]');
  await d.getByLabel('Keyword (1-8)').fill('SQL');
  await d.getByLabel('Keyword (1-8)').press('Enter');
  await d.getByLabel('Câu hỏi').fill('INNER JOIN khác LEFT JOIN thế nào?');
  await d.getByLabel('Đáp án').fill('INNER chỉ lấy dòng khớp ở cả hai bảng.');

  // Giả lập hết dung lượng: mọi lệnh ghi IndexedDB ném QuotaExceededError
  await page.evaluate(() => {
    const w = window as unknown as Record<string, unknown>;
    const proto = IDBObjectStore.prototype as unknown as Record<string, unknown>;
    w.__orig = { add: proto.add, put: proto.put };
    const fail = () => {
      throw new DOMException('Hết dung lượng', 'QuotaExceededError');
    };
    proto.add = fail;
    proto.put = fail;
  });
  await d.getByRole('button', { name: 'Lưu ghi chú' }).click();
  await expect(d.getByRole('alert')).toHaveText('Trình duyệt không cho lưu dữ liệu. Hãy kiểm tra dung lượng hoặc thoát chế độ ẩn danh.');
  await expect(d.getByLabel('Câu hỏi')).toHaveValue('INNER JOIN khác LEFT JOIN thế nào?');
  await expect(d.getByLabel('Đáp án')).toHaveValue('INNER chỉ lấy dòng khớp ở cả hai bảng.');
  await expect(d).toContainText('SQL');
  await expectNoAxe(page);

  // Hết lỗi thì bấm lưu lại được, không phải gõ lại
  await page.evaluate(() => {
    const w = window as unknown as { __orig: Record<string, unknown> };
    Object.assign(IDBObjectStore.prototype, w.__orig);
  });
  await d.getByRole('button', { name: 'Lưu ghi chú' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.getByRole('article', { name: 'Ghi chú: INNER JOIN khác LEFT JOIN thế nào?' })).toBeVisible();
});
