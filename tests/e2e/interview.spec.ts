import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { expectNoAxe, expectNoHorizontalScroll } from './helpers';

const A = 'http://localhost:5174/';
const LONG = 'Retest là chạy lại đúng ca đã lỗi sau khi sửa, còn regression là chạy lại các ca liên quan để chắc không hỏng chức năng cũ.';

async function setup(page: Page, opts: { count?: string; keywords?: string } = {}) {
  await page.getByLabel('Cấp độ').selectOption('Junior');
  if (opts.count) await page.getByLabel('Số câu').selectOption(opts.count);
  if (opts.keywords) await page.getByLabel('Keyword ưu tiên (không bắt buộc)').fill(opts.keywords);
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
}

const at = (page: Page, text: string) => expect(page.locator('.progress')).toHaveText(text);
const confirmStop = async (page: Page) => {
  await page.locator('.topbar').getByRole('button', { name: 'Dừng' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Dừng' }).click();
};

async function answer(page: Page, text: string) {
  const box = page.getByLabel('Câu trả lời của bạn');
  await expect(page.getByRole('button', { name: 'Bỏ qua' })).toBeEnabled();
  await box.fill(text);
  await box.press('Enter');
}

test('trọn vòng với AI giả: thiết lập, trả lời, bỏ qua, câu phụ, báo cáo, file .md nạp được vào web', async ({ page }) => {
  await page.goto(A);
  await expect(page.getByText('Phiên dùng lượt miễn phí của tài khoản Claude đang đăng nhập.', { exact: false })).toBeVisible();
  // Thiếu cấp độ thì khóa nút Bắt đầu
  await expect(page.getByRole('button', { name: 'Bắt đầu' })).toBeDisabled();
  await expectNoAxe(page);
  await setup(page, { keywords: 'SQL\nAPI testing' });

  await at(page, 'Câu 1/5');
  await expect(page.locator('.msg-ai').first()).toContainText('Chào bạn');
  // Shift+Enter xuống dòng, Enter gửi
  const box = page.getByLabel('Câu trả lời của bạn');
  await expect(page.getByRole('button', { name: 'Bỏ qua' })).toBeEnabled();
  await box.fill('Dòng một');
  await box.press('Shift+Enter');
  await box.pressSequentially('dòng hai rất ngắn');
  await expect(box).toHaveValue('Dòng một\ndòng hai rất ngắn');
  await box.fill('Ngắn quá');
  await box.press('Enter');
  // Câu trả lời ngắn: AI giả hỏi thêm (câu phụ không tính vào tổng)
  await at(page, 'Câu 1/5 (câu hỏi thêm)');
  await answer(page, LONG);
  await at(page, 'Câu 2/5');
  await page.getByRole('button', { name: 'Bỏ qua' }).click();
  await at(page, 'Câu 3/5');
  await answer(page, LONG);
  await at(page, 'Câu 4/5');
  await expectNoAxe(page);
  await answer(page, LONG);
  await at(page, 'Câu 5/5');
  await answer(page, LONG);
  // Câu cuối: AI giả kết thúc, rồi chấm
  await expect(page.getByRole('heading', { name: 'Báo cáo buổi phỏng vấn' })).toBeVisible();
  await expect(page.getByTestId('overall')).toHaveText(/^\d+\/100$/);
  const overall = (await page.getByTestId('overall').textContent())!.split('/')[0]!;
  await expect(page.getByRole('region', { name: 'Ưu điểm' })).toContainText('Trả lời đúng trọng tâm');
  await expect(page.getByRole('rowheader', { name: 'Tự tin (đo qua cách viết)' })).toBeVisible();
  await expectNoAxe(page);

  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Tải file .md' }).click()]);
  expect(dl.suggestedFilename()).toMatch(/^interview_tester_\d{4}-\d{2}-\d{2}_\d{4}\.md$/);
  const md = readFileSync((await dl.path())!, 'utf8');
  expect(md).toContain('"SQL"');
  expect(md).toContain('"API testing"');
  expect(md).toContain('> (Bỏ qua)');

  // Nạp file vào web
  await page.goto('/');
  await page.getByRole('button', { name: 'Dán nội dung' }).click();
  await page.locator('dialog[open]').getByLabel('Nội dung').fill(md);
  await page.locator('dialog[open]').getByRole('button', { name: 'Nạp' }).click();
  await expect(page.getByRole('status', { name: 'Kết quả nạp' }).locator('li[data-status="added"]')).toHaveCount(1);
  await expect(page.getByTestId('stat-latest')).toHaveText(overall);
  await expect(page.getByRole('article', { name: 'Cần nắm lại: API testing' })).toBeVisible();
});

test('lỗi giữa chừng không mất câu trả lời, Thử lại do người dùng bấm; hết lượt báo rõ', async ({ page }) => {
  await page.goto(`${A}?mock=rate_limited_once`);
  await setup(page);
  await answer(page, LONG);
  await expect(page.getByText('Bạn đã hết lượt miễn phí lúc này. Phiên vẫn được giữ, hãy thử lại sau.')).toBeVisible();
  await expect(page.locator('.msg-me')).toHaveText(new RegExp(LONG.slice(0, 30)));
  // Gõ dở trong lúc lỗi vẫn giữ
  await page.getByLabel('Câu trả lời của bạn').fill('Đang gõ dở');
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await at(page, 'Câu 2/5');
  await expect(page.getByLabel('Câu trả lời của bạn')).toHaveValue('Đang gõ dở');
});

test('AI từ chối: cho sửa câu trả lời', async ({ page }) => {
  await page.goto(`${A}?mock=refused_once`);
  await setup(page);
  await answer(page, LONG);
  await expect(page.getByText('Claude không xử lý được câu này.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Sửa câu trả lời' }).click();
  await expect(page.getByLabel('Câu trả lời của bạn')).toHaveValue(LONG);
  await expect(page.locator('.msg-me')).toHaveCount(0);
  await answer(page, LONG + ' Thêm ý.');
  await at(page, 'Câu 2/5');
});

test('AI trả JSON sai: báo lỗi và Thử lại', async ({ page }) => {
  await page.goto(`${A}?mock=invalid_json_once`);
  await setup(page);
  await answer(page, LONG);
  await expect(page.getByText('Claude chưa trả lời được.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await at(page, 'Câu 2/5');
});

test('chấm lỗi một nhóm thì thử lại đúng nhóm đó', async ({ page }) => {
  await page.goto(`${A}?mock=score_invalid_once`);
  await setup(page);
  await answer(page, LONG);
  await at(page, 'Câu 2/5');
  await confirmStop(page);
  await expect(page.getByText('Claude chưa trả lời được.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByTestId('overall')).toHaveText(/^\d+\/100$/);
  await expect(page.getByText('1/5 câu · dừng sớm', { exact: false })).toBeVisible();
});

test('dừng khi chưa trả lời câu nào thì về thiết lập', async ({ page }) => {
  await page.goto(A);
  await setup(page);
  await at(page, 'Câu 1/5');
  await page.locator('.topbar').getByRole('button', { name: 'Dừng' }).click();
  await expect(page.getByText('Bạn chưa trả lời câu nào nên sẽ không có báo cáo.')).toBeVisible();
  await page.locator('dialog[open]').getByRole('button', { name: 'Dừng' }).click();
  await expect(page.getByRole('heading', { name: 'Thiết lập buổi phỏng vấn' })).toBeVisible();
});

test('tải lại trang thì tiếp tục được phiên, kể cả chữ đang gõ', async ({ page }) => {
  await page.goto(A);
  await setup(page);
  await answer(page, LONG);
  await at(page, 'Câu 2/5');
  await page.getByLabel('Câu trả lời của bạn').fill('Chữ đang gõ dở');
  await page.waitForTimeout(400);
  await page.reload();
  await expect(page.getByText('đang dở', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Tiếp tục' }).click();
  await at(page, 'Câu 2/5');
  await expect(page.locator('.msg-me')).toHaveCount(1);
  await expect(page.getByLabel('Câu trả lời của bạn')).toHaveValue('Chữ đang gõ dở');
  await answer(page, LONG);
  await at(page, 'Câu 3/5');
});

test('không gọi được Claude thì chuyển sang chế độ khung chat, giữ lịch sử để chấm', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(`${A}?mock=not_granted`);
  await setup(page);
  await expect(page.getByText('Không gọi được Claude trong artifact này.', { exact: false }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Sao chép prompt phỏng vấn' }).click();
  const t = await page.evaluate(() => navigator.clipboard.readText());
  expect(t).not.toContain('{{');
  expect(t).toContain('Junior');
});

test('360 px không cuộn ngang', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(A);
  await expectNoHorizontalScroll(page);
  await setup(page);
  await at(page, 'Câu 1/5');
  await expectNoHorizontalScroll(page);
});
