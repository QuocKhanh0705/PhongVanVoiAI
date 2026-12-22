// T22: phỏng vấn lại điểm yếu (B3-14), đáp án tham khảo (A-11), phong cách (A-12).
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { expectNoAxe } from './helpers';

const A = 'http://localhost:5174/';
const LONG = 'Retest là chạy lại đúng ca đã lỗi sau khi sửa, còn regression là chạy lại các ca liên quan để chắc không hỏng chức năng cũ.';

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });
const clip = (page: Page) => page.evaluate(() => navigator.clipboard.readText().then((t) => t.replace(/\r\n/g, '\n')));

async function stopNow(page: Page) {
  await page.locator('.topbar').getByRole('button', { name: 'Dừng' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Dừng' }).click();
}

test('sao chép keyword dưới 60 điểm, dán thẳng vào Phần A: câu đầu hỏi keyword yếu nhất', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Xem dữ liệu mẫu' }).click();
  await expect(page.getByTestId('stat-latest')).toHaveText('72');
  const weak = page.getByRole('region', { name: /^Kiến thức cần nắm lại/ });
  await expect(weak.getByRole('heading', { name: 'Kiến thức cần nắm lại (5)' })).toBeVisible(); // đủ 3 phiên mẫu
  const names = await weak.locator('article').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')!.replace('Cần nắm lại: ', '')));
  expect(names.length).toBeGreaterThan(1);
  await weak.getByRole('button', { name: 'Sao chép keyword để phỏng vấn lại' }).click();
  const text = await clip(page);
  expect(text).toBe(names.join('\n'));
  await expectNoAxe(page);

  await page.goto(A);
  await page.getByLabel('Cấp độ').selectOption('Junior');
  await page.getByLabel('Keyword ưu tiên (không bắt buộc)').fill(text);
  await expect(page.getByRole('button', { name: 'Bắt đầu' })).toBeEnabled();
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  await expect(page.getByRole('button', { name: 'Bỏ qua' })).toBeEnabled();
  await page.getByLabel('Câu trả lời của bạn').fill(LONG);
  await page.getByLabel('Câu trả lời của bạn').press('Enter');
  await expect(page.locator('.progress')).toHaveText('Câu 2/5');
  await stopNow(page);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Tải file .md' }).click()]);
  const md = readFileSync((await dl.path())!, 'utf8');
  const json = JSON.parse(md.slice(md.indexOf('{', md.indexOf('```json')), md.lastIndexOf('}') + 1)) as { questions: { keywords: string[] }[] };
  expect(json.questions[0]!.keywords[0]).toBe(names[0]);
});

test('báo cáo có đáp án tham khảo cho câu dưới 60 điểm, kể cả câu bỏ qua; web hiện lại sau khi nạp', async ({ page }) => {
  await page.goto(A);
  await page.getByLabel('Cấp độ').selectOption('Junior');
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  await expect(page.getByRole('button', { name: 'Bỏ qua' })).toBeEnabled();
  await page.getByLabel('Câu trả lời của bạn').fill(LONG);
  await page.getByLabel('Câu trả lời của bạn').press('Enter');
  await expect(page.locator('.progress')).toHaveText('Câu 2/5');
  await expect(page.getByRole('button', { name: 'Bỏ qua' })).toBeEnabled();
  await page.getByRole('button', { name: 'Bỏ qua' }).click();
  await expect(page.locator('.progress')).toHaveText('Câu 3/5');
  await stopNow(page);
  const refs = page.getByRole('region', { name: 'Đáp án tham khảo' });
  await expect(refs).toContainText('AI soạn, cần kiểm lại.');
  await expect(refs).toContainText('Câu 2: Bạn áp dụng boundary value analysis thế nào?');
  await expect(refs).toContainText('Đáp án mẫu cho câu 2 do AI giả soạn.');
  await expect(refs).not.toContainText('Câu 1:'); // 79 điểm, không cần đáp án
  await expectNoAxe(page);

  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Tải file .md' }).click()]);
  await page.goto('/');
  await page.getByTestId('session-file-input').setInputFiles((await dl.path())!);
  await page.getByRole('link', { name: /^Tester Junior/ }).first().click();
  const web = page.getByRole('region', { name: 'Đáp án tham khảo' });
  await expect(web).toContainText('AI soạn, cần kiểm lại.');
  await expect(web).toContainText('Đáp án mẫu cho câu 2 do AI giả soạn.');
  await expect(web).toContainText('Đã bỏ qua');
  await expectNoAxe(page);
});

test('soạn đáp án tham khảo lỗi: Thử lại được, hoặc bỏ qua để xem báo cáo', async ({ page }) => {
  for (const choice of ['Thử lại', 'Bỏ qua đáp án tham khảo'] as const) {
    await page.goto(`${A}?mock=ref_failed_once`);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.getByLabel('Cấp độ').selectOption('Junior');
    await page.getByRole('button', { name: 'Bắt đầu' }).click();
    await expect(page.getByRole('button', { name: 'Bỏ qua' })).toBeEnabled();
    await page.getByRole('button', { name: 'Bỏ qua' }).click();
    await expect(page.locator('.progress')).toHaveText('Câu 2/5');
    await stopNow(page);
    await expect(page.getByText('Claude chưa trả lời được.', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: choice }).click();
    await expect(page.getByTestId('overall')).toHaveText('0/100');
    await expect(page.getByRole('region', { name: 'Đáp án tham khảo' })).toHaveCount(choice === 'Thử lại' ? 1 : 0);
  }
});

test('ba phong cách phỏng vấn, mặc định Thân thiện', async ({ page }) => {
  await page.goto(A);
  const style = page.getByLabel('Phong cách');
  await expect(style).toHaveValue('friendly');
  await expect(style.locator('option')).toHaveText(['Thân thiện', 'Nghiêm khắc', 'Hỏi dồn']);
});
