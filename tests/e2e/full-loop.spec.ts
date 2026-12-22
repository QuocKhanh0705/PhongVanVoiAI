// Trọn vòng bản 1 (T14): phỏng vấn bằng AI giả, nạp file, thấy keyword yếu, tạo ghi chú, quét JD, keyword vào nhóm Đã có.
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { expectNoHorizontalScroll, fixture, setTheme } from './helpers';

const A = 'http://localhost:5174/';
const LONG = 'Retest là chạy lại đúng ca đã lỗi sau khi sửa, còn regression là chạy lại các ca liên quan để chắc không hỏng chức năng cũ.';
const JD = 'Công ty Mẫu tuyển Tester Junior. Yêu cầu bắt buộc: regression testing, API testing. Điểm cộng: biết dùng Jira để quản lý bug. Làm việc tại Hà Nội.';

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

const VARIANTS = [
  { name: 'sáng, 1280 px', theme: 'light' as const, width: 1280 },
  { name: 'tối, 360 px', theme: 'dark' as const, width: 360 },
];

for (const v of VARIANTS) test(`trọn vòng bản 1 (${v.name}), không request ra tên miền khác`, async ({ page }) => {
  await setTheme(page, v.theme); // web
  await page.emulateMedia({ colorScheme: v.theme }); // Phần A theo hệ điều hành
  await page.setViewportSize({ width: v.width, height: 800 });
  const outside: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (!['data:', 'blob:'].includes(u.protocol) && !['localhost', '127.0.0.1'].includes(u.hostname)) outside.push(r.url());
  });
  // 1. Phỏng vấn trong Phần A với AI giả. Câu 2 (API testing) bỏ qua.
  await page.goto(A);
  await page.getByLabel('Cấp độ').selectOption('Junior');
  await page.getByLabel('Keyword ưu tiên (không bắt buộc)').fill('SQL\nAPI testing');
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  const at = (t: string) => expect(page.locator('.progress')).toHaveText(t);
  const skip = page.getByRole('button', { name: 'Bỏ qua' });
  for (let i = 1; i <= 5; i++) {
    await at(`Câu ${i}/5`);
    await expect(skip).toBeEnabled();
    if (i === 2) {
      await skip.click();
      continue;
    }
    await page.getByLabel('Câu trả lời của bạn').fill(LONG);
    await page.getByLabel('Câu trả lời của bạn').press('Enter');
  }
  await expect(page.getByTestId('overall')).toBeVisible();
  await expectNoHorizontalScroll(page);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Tải file .md' }).click()]);
  const path = (await dl.path())!;
  expect(readFileSync(path, 'utf8')).toContain('"API testing"');

  // 2. Nạp file vào web.
  await page.goto('/');
  await page.getByTestId('session-file-input').setInputFiles(path);
  await expect(page.getByRole('status', { name: 'Kết quả nạp' }).locator('li[data-status="added"]')).toHaveCount(1);

  // 3. Thấy keyword yếu, tạo ghi chú từ thẻ đó.
  const weak = page.getByRole('article', { name: 'Cần nắm lại: API testing' });
  await expect(weak).toContainText('Cần ôn'); // hỏi 3 lần, bỏ qua 1 lần: trung bình dưới 60
  await weak.getByRole('link', { name: 'Tạo ghi chú' }).click();
  const d = page.locator('dialog[open]');
  await expect(d.getByLabel('Câu hỏi')).toHaveValue('Khi test một API, bạn kiểm tra những gì ngoài status code?');
  await d.getByLabel('Đáp án').fill('Kiểm tra body, kiểu dữ liệu, header, thời gian phản hồi, phân quyền và dữ liệu vào sai.');
  await d.getByRole('button', { name: 'Lưu ghi chú' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.goto('/');
  await expect(page.getByRole('article', { name: 'Cần nắm lại: API testing' }).getByRole('link', { name: 'Mở ghi chú' })).toBeVisible();

  // 4. Quét JD: API testing nằm trong nhóm Đã có.
  await page.goto('/#/jobs');
  await page.getByLabel('Nội dung JD').fill(JD);
  await page.getByRole('button', { name: 'Tạo prompt' }).click();
  await page.getByRole('button', { name: 'Sao chép prompt' }).click();
  await page.getByLabel('Kết quả AI trả về').fill(fixture('jd-result.sample.json'));
  await page.getByRole('button', { name: 'Đọc kết quả' }).click();
  await expect(page.locator('#has')).toContainText('API testing');
  await expect(page.locator('#missing')).not.toContainText('API testing');
  await expectNoHorizontalScroll(page);
  expect(outside).toEqual([]);
});
