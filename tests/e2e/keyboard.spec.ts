// Nghiệm thu: làm trọn vòng chỉ bằng bàn phím (Tab, Enter, phím mũi tên, gõ chữ). Không dùng chuột.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fixture } from './helpers';

const A = 'http://localhost:5174/';
const JD = 'Công ty Mẫu tuyển Tester Junior. Yêu cầu bắt buộc: regression testing, API testing. Điểm cộng: biết dùng Jira để quản lý bug. Làm việc tại Hà Nội.';

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

/** Nhấn Tab tới khi phần tử đang focus có tên khớp. Trả lỗi nếu không tới được. */
async function tabTo(page: Page, name: string, max = 80) {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    const got = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return '';
      const labelled = el.getAttribute('aria-labelledby');
      const byId = labelled ? document.getElementById(labelled)?.textContent ?? '' : '';
      const label = (el as HTMLInputElement).labels?.[0]?.textContent ?? '';
      return (el.getAttribute('aria-label') || byId || label || el.textContent || '').trim();
    });
    if (got === name) return;
  }
  throw new Error(`Không Tab tới được "${name}"`);
}

test('trọn vòng chỉ bằng bàn phím: phỏng vấn, nạp file, tạo ghi chú, quét JD', async ({ page }) => {
  // Phần A
  await page.goto(A);
  await tabTo(page, 'Cấp độ');
  await page.keyboard.press('ArrowDown'); // "Chọn cấp độ" → Intern hoặc cấp đầu tiên
  const level = await page.getByLabel('Cấp độ').inputValue();
  expect(level).not.toBe('');
  await tabTo(page, 'Bắt đầu');
  await page.keyboard.press('Enter');
  const box = page.getByLabel('Câu trả lời của bạn');
  await expect(page.getByRole('button', { name: 'Bỏ qua' })).toBeEnabled();
  await expect(box).toBeFocused(); // câu hỏi hiện xong thì focus vào ô nhập
  // Câu 1: bỏ qua (keyword sẽ thành điểm yếu)
  await tabTo(page, 'Bỏ qua');
  await page.keyboard.press('Enter');
  await expect(page.locator('.progress')).toHaveText('Câu 2/5');
  await expect(page.getByRole('button', { name: 'Bỏ qua' })).toBeEnabled();
  await expect(box).toBeFocused();
  await page.keyboard.type('Em chọn giá trị tại biên, ngay dưới và ngay trên biên, ví dụ tuổi 17, 18, 60, 61 cho ô nhận 18 đến 60.');
  await page.keyboard.press('Enter');
  await expect(page.locator('.progress')).toHaveText('Câu 3/5');
  // Dừng: hộp thoại xác nhận, nút Dừng có focus sẵn
  await tabTo(page, 'Dừng');
  await page.keyboard.press('Enter');
  await expect(page.locator('dialog[open]')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('overall')).toBeVisible();
  await tabTo(page, 'Tải file .md');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
  const md = readFileSync((await dl.path())!, 'utf8');

  // Web: nạp bằng hộp thoại Dán nội dung
  await page.goto('/');
  await tabTo(page, 'Dán nội dung');
  await page.keyboard.press('Enter');
  await tabTo(page, 'Nội dung');
  await page.keyboard.insertText(md);
  await tabTo(page, 'Nạp');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status', { name: 'Kết quả nạp' }).locator('li[data-status="added"]')).toHaveCount(1);

  // Keyword yếu → Tạo ghi chú
  await expect(page.getByRole('article', { name: 'Cần nắm lại: regression testing' })).toBeVisible();
  await tabTo(page, 'Tạo ghi chú');
  await page.keyboard.press('Enter');
  await expect(page.locator('dialog[open]')).toBeVisible();
  await tabTo(page, 'Đáp án');
  await page.keyboard.type('Retest chạy lại đúng ca lỗi; regression chạy lại các ca liên quan.');
  await tabTo(page, 'Lưu ghi chú');
  await page.keyboard.press('Enter');
  await expect(page.locator('dialog[open]')).toHaveCount(0);

  // Quét JD: tới trang bằng thanh điều hướng
  await tabTo(page, 'Quét JD');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/jobs$/);
  await tabTo(page, 'Nội dung JD');
  await page.keyboard.insertText(JD);
  await tabTo(page, 'Tạo prompt');
  await page.keyboard.press('Enter');
  await tabTo(page, 'Sao chép prompt');
  await page.keyboard.press('Enter');
  await tabTo(page, 'Kết quả AI trả về');
  await page.keyboard.insertText(fixture('jd-result.sample.json'));
  await tabTo(page, 'Đọc kết quả');
  await page.keyboard.press('Enter');
  await expect(page.locator('#has')).toContainText('regression testing');
});
