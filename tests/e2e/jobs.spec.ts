import { expect, test, type Page } from '@playwright/test';
import { expectNoAxe, fixture } from './helpers';

const JD = 'Công ty Mẫu tuyển Tester Junior. Yêu cầu bắt buộc: regression testing, API testing. Điểm cộng: biết dùng Jira để quản lý bug. Làm việc tại Hà Nội.';

async function addNote(page: Page, kw: string, question: string) {
  await page.goto('/#/notes');
  await page.getByRole('button', { name: 'Thêm ghi chú' }).first().click();
  const d = page.locator('dialog[open]');
  await d.getByLabel('Keyword (1-8)').fill(kw);
  await d.getByLabel('Keyword (1-8)').press('Enter');
  await d.getByLabel('Câu hỏi').fill(question);
  await d.getByLabel('Đáp án').fill('Một đáp án đủ dài để qua kiểm tra của form.');
  await d.getByRole('button', { name: 'Lưu ghi chú' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
}

async function scan(page: Page, jd: string, result: string) {
  await page.goto('/#/jobs');
  await page.getByLabel('Nội dung JD').fill(jd);
  await page.getByRole('button', { name: 'Tạo prompt' }).click();
  await page.getByRole('button', { name: 'Sao chép prompt' }).click();
  await page.getByLabel('Kết quả AI trả về').fill(result);
  await page.getByRole('button', { name: 'Đọc kết quả' }).click();
}

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

test('fixture JD với ghi chú "regression testing": 1 đã có, 2 chưa có; lưu gợi ý thì chuyển nhóm', async ({ page }) => {
  await addNote(page, 'regression testing', 'Regression testing là gì vậy?');
  await page.goto('/#/jobs');
  // JD quá ngắn
  await page.getByLabel('Nội dung JD').fill('ngắn');
  await page.getByRole('button', { name: 'Tạo prompt' }).click();
  await expect(page.getByText(/JD cần ít nhất 100 ký tự/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sao chép prompt' })).toHaveCount(0);

  await page.getByLabel('Nội dung JD').fill(JD);
  await page.getByRole('button', { name: 'Tạo prompt' }).click();
  const prompt = await page.getByLabel('Prompt').inputValue();
  expect(prompt).toContain('regression testing');
  expect(prompt).toContain(JD);
  expect(prompt).not.toContain('{{');
  await expect(page.getByText('Hãy xóa thông tin nhạy cảm')).toBeVisible();
  await page.getByRole('button', { name: 'Sao chép prompt' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText().then((t) => t.replace(/\r\n/g, '\n')))).toBe(prompt);

  await page.getByLabel('Kết quả AI trả về').fill('Kết quả đây:\n```json\n' + fixture('jd-result.sample.json') + '\n```');
  await page.getByRole('button', { name: 'Đọc kết quả' }).click();
  await expect(page.getByRole('heading', { name: 'Đã có (1)' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Chưa có (2)' })).toBeVisible();
  await expect(page.getByText('0%')).toBeVisible();
  await expectNoAxe(page);

  // Sao chép keyword: must trước
  await page.getByRole('button', { name: 'Sao chép keyword để phỏng vấn' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText().then((t) => t.replace(/\r\n/g, '\n')))).toBe('regression testing\nAPI testing\nJira');

  // Lưu gợi ý qua form xem lại, có chữ "AI soạn, cần kiểm lại"
  await page.locator('#missing').getByRole('button', { name: 'Lưu thành ghi chú' }).first().click();
  const d = page.locator('dialog[open]');
  await expect(d.getByText('AI soạn, cần kiểm lại.')).toBeVisible();
  await expect(d.getByLabel('Câu hỏi')).toHaveValue('Khi test một API, bạn kiểm tra những gì ngoài status code?');
  await d.getByRole('button', { name: 'Lưu ghi chú' }).click();
  await expect(page.getByRole('heading', { name: 'Đã có (2)' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Chưa có (1)' })).toBeVisible();

  // Danh sách JD
  await page.goto('/#/jobs');
  await expect(page.getByRole('link', { name: 'Công ty Mẫu' })).toBeVisible();
  await expect(page.getByRole('cell', { name: '0%' })).toBeVisible();
});

test('"Java" không khớp "JavaScript"', async ({ page }) => {
  await addNote(page, 'JavaScript', 'JavaScript dùng để làm gì?');
  const result = JSON.stringify({ company: 'A', role: 'Tester', level: '', keywords: [{ name: 'Java', importance: 'must', isExisting: true, suggestions: [] }] });
  await scan(page, JD, result);
  await expect(page.getByRole('heading', { name: 'Đã có (0)' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Chưa có (1)' })).toBeVisible();
});

test('JSON sai giữ nguyên nội dung đã dán và chỉ rõ trường lỗi', async ({ page }) => {
  const bad = fixture('jd-result.sample.json').replace('"importance": "nice"', '"importance": "rất cần"');
  await scan(page, JD, bad);
  await expect(page.getByText(/keywords\.2\.importance/)).toBeVisible();
  await expect(page.getByLabel('Kết quả AI trả về')).toHaveValue(bad);
  await page.getByLabel('Kết quả AI trả về').fill('{ hỏng');
  await page.getByRole('button', { name: 'Đọc kết quả' }).click();
  await expect(page.getByText(/Không đọc được JSON/)).toBeVisible();
  await expect(page.getByLabel('Kết quả AI trả về')).toHaveValue('{ hỏng');
});
