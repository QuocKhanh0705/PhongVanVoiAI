// Đếm ngược (B2-09) và Việc hôm nay (R-02).
import { expect, test, type Page } from '@playwright/test';
import { expectNoAxe, expectNoHorizontalScroll, fixture, setTheme } from './helpers';

const JD = 'Công ty Mẫu tuyển Tester Junior. Yêu cầu bắt buộc: regression testing, API testing. Điểm cộng: biết dùng Jira để quản lý bug. Làm việc tại Hà Nội.';

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

async function scan(page: Page) {
  await page.goto('/#/jobs');
  await page.getByLabel('Nội dung JD').fill(JD);
  await page.getByRole('button', { name: 'Tạo prompt' }).click();
  await page.getByRole('button', { name: 'Sao chép prompt' }).click();
  await page.getByLabel('Kết quả AI trả về').fill(fixture('jd-result.sample.json'));
  await page.getByRole('button', { name: 'Đọc kết quả' }).click();
  await expect(page.locator('#countdown')).toBeVisible();
}

async function setDate(page: Page, d: string) {
  await page.getByLabel('Ngày phỏng vấn').fill(d);
  await page.getByRole('button', { name: 'Lưu ngày' }).click();
}

test('nhập ngày phỏng vấn, chia keyword theo ngày, Dashboard hiện việc hôm nay', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-01T09:00:00+07:00'));
  await scan(page);
  const jobUrl = page.url();
  const plan = page.getByTestId('countdown-plan');

  // Còn 10 ngày: 3 keyword / 9 ngày học → 1 mỗi ngày; must trước, cùng điểm thì theo tên
  await setDate(page, '2027-03-11');
  await expect(plan).toContainText('Còn 10 ngày');
  await expect(plan).toContainText('Còn 3 keyword chưa nắm. Mỗi ngày học 1 keyword, ngày cuối ôn tổng quát.');
  await expect(plan.locator('.today-list li')).toHaveCount(1);
  await expect(plan.locator('.today-list li')).toContainText('API testing');
  await expectNoAxe(page);

  // Dashboard: việc hôm nay
  await page.goto('/');
  const today = page.getByRole('region', { name: 'Việc hôm nay' });
  await expect(today.getByRole('region', { name: 'Đếm ngược: Công ty Mẫu · Tester Junior' })).toContainText('Còn 10 ngày');
  await expect(today.getByRole('link', { name: 'Tạo ghi chú API testing' })).toBeVisible();
  // Chưa có ghi chú nào nên chưa có thẻ đến hạn
  await expect(today.getByTestId('due-count')).toHaveText('Không có thẻ nào đến hạn ôn.');
  await expectNoAxe(page);

  // Tạo ghi chú API testing ở mức Đã nắm → keyword ra khỏi danh sách, regression testing lên đầu
  await today.getByRole('link', { name: 'Tạo ghi chú API testing' }).click();
  const d = page.locator('dialog[open]');
  await d.getByLabel('Câu hỏi').fill('Khi test API cần kiểm tra gì?');
  await d.getByLabel('Đáp án').fill('Body, header, thời gian phản hồi, phân quyền, dữ liệu sai.');
  await d.getByRole('radio', { name: 'Đã nắm' }).check({ force: true });
  await d.getByRole('button', { name: 'Lưu ghi chú' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Việc hôm nay' }).locator('.today-list li')).toContainText(['regression testing']);

  // Hôm nay phỏng vấn: 2 keyword còn lại đều là việc hôm nay
  await page.goto(jobUrl);
  await setDate(page, '2027-03-01');
  await expect(plan).toContainText('Hôm nay phỏng vấn');
  await expect(plan.locator('.today-list li')).toHaveCount(2);

  // Đã qua ngày: báo đã qua, Dashboard không còn đếm ngược của JD này
  await setDate(page, '2027-02-28');
  await expect(plan).toContainText('Đã qua ngày phỏng vấn');
  await expect(plan.locator('.today-list')).toHaveCount(0);
  await page.goto('/');
  await expect(page.getByRole('region', { name: /^Đếm ngược:/ })).toHaveCount(0);

  // Xóa ngày
  await page.goto(jobUrl);
  await page.getByRole('button', { name: 'Xóa ngày' }).click();
  await expect(plan).toHaveCount(0);
});

for (const theme of ['light', 'dark'] as const) {
  test(`đếm ngược ${theme}, 360 px không cuộn ngang`, async ({ page }) => {
    await setTheme(page, theme);
    await page.setViewportSize({ width: 360, height: 740 });
    await page.clock.setFixedTime(new Date('2027-03-01T09:00:00+07:00'));
    await scan(page);
    await setDate(page, '2027-03-03');
    await expect(page.getByTestId('countdown-plan')).toContainText('Còn 2 ngày');
    await expectNoHorizontalScroll(page);
    await expectNoAxe(page);
    await page.goto('/');
    await expect(page.getByRole('region', { name: 'Việc hôm nay' })).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectNoAxe(page);
  });
}
