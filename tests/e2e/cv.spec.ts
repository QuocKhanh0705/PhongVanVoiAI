// So CV với JD (B2-10): prompt đủ JD và CV; CV không có trong IndexedDB, localStorage hay file sao lưu.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { expectNoAxe, expectNoHorizontalScroll, fixture, setTheme } from './helpers';

const JD = 'Công ty Mẫu tuyển Tester Junior. Yêu cầu bắt buộc: regression testing, API testing. Điểm cộng: biết dùng Jira để quản lý bug. Làm việc tại Hà Nội.';
const SECRET = 'CVBIMAT-7f3a9c';
const CV = `Nguyễn Văn Mẫu, ${SECRET}. Hai năm kiểm thử phần mềm: viết ca kiểm thử hồi quy, kiểm thử API bằng Postman, báo lỗi trên Jira, phối hợp với lập trình viên sửa lỗi trước mỗi đợt phát hành.`;

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

async function scan(page: Page) {
  await page.goto('/#/jobs');
  await page.getByLabel('Nội dung JD').fill(JD);
  await page.getByRole('button', { name: 'Tạo prompt' }).click();
  await page.getByRole('button', { name: 'Sao chép prompt' }).click();
  await page.getByLabel('Kết quả AI trả về').fill(fixture('jd-result.sample.json'));
  await page.getByRole('button', { name: 'Đọc kết quả' }).click();
  await expect(page.getByRole('region', { name: 'So CV với JD' })).toBeVisible();
}

/** Mọi dữ liệu trang lưu lại: toàn bộ IndexedDB và localStorage, dạng chữ. */
async function storedText(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const out: unknown[] = [{ ...localStorage }];
    for (const info of await indexedDB.databases()) {
      const db = await new Promise<IDBDatabase>((res, rej) => {
        const r = indexedDB.open(info.name!);
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      for (const store of Array.from(db.objectStoreNames)) {
        out.push(await new Promise((res) => {
          const req = db.transaction(store).objectStore(store).getAll();
          req.onsuccess = () => res(req.result);
        }));
      }
      db.close();
    }
    return JSON.stringify(out);
  });
}

test('tạo prompt so CV, sao chép; CV không được lưu ở đâu', async ({ page }) => {
  await scan(page);
  const card = page.getByRole('region', { name: 'So CV với JD' });
  await card.getByLabel('CV của bạn').fill('ngắn');
  await card.getByRole('button', { name: 'Tạo prompt so CV' }).click();
  await expect(card.getByText(/CV cần ít nhất 100 ký tự/)).toBeVisible();
  await expect(card.getByLabel('Prompt so CV với JD')).toHaveCount(0);

  await card.getByLabel('CV của bạn').fill(CV);
  await card.getByRole('button', { name: 'Tạo prompt so CV' }).click();
  const prompt = await card.getByLabel('Prompt so CV với JD').inputValue();
  expect(prompt).toContain(JD);
  expect(prompt).toContain(SECRET);
  expect(prompt).not.toContain('{{');
  await card.getByRole('button', { name: 'Sao chép prompt so CV' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText().then((t) => t.replace(/\r\n/g, '\n')))).toBe(prompt);
  await expectNoAxe(page);

  // CV không có trong IndexedDB, localStorage, URL
  await page.waitForTimeout(500);
  const stored = await storedText(page);
  expect(stored).toContain('Công ty Mẫu'); // JD có lưu
  expect(stored).not.toContain(SECRET);
  expect(page.url()).not.toContain(SECRET);

  // Không có trong file sao lưu
  const jobUrl = page.url();
  await page.goto('/#/settings');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Xuất file sao lưu' }).click()]);
  expect(readFileSync((await dl.path())!, 'utf8')).not.toContain(SECRET);

  // Quay lại trang JD: ô CV trống
  await page.goto(jobUrl);
  await expect(page.getByRole('region', { name: 'So CV với JD' }).getByLabel('CV của bạn')).toHaveValue('');
});

test('Xóa CV làm trống ô và prompt', async ({ page }) => {
  await scan(page);
  const card = page.getByRole('region', { name: 'So CV với JD' });
  await card.getByLabel('CV của bạn').fill(CV);
  await card.getByRole('button', { name: 'Tạo prompt so CV' }).click();
  await card.getByRole('button', { name: 'Xóa CV' }).click();
  await expect(card.getByLabel('CV của bạn')).toHaveValue('');
  await expect(card.getByLabel('Prompt so CV với JD')).toHaveCount(0);
});

for (const theme of ['light', 'dark'] as const) {
  test(`so CV ${theme}, 360 px không cuộn ngang`, async ({ page }) => {
    await setTheme(page, theme);
    await page.setViewportSize({ width: 360, height: 740 });
    await scan(page);
    const card = page.getByRole('region', { name: 'So CV với JD' });
    await card.getByLabel('CV của bạn').fill(CV);
    await card.getByRole('button', { name: 'Tạo prompt so CV' }).click();
    await expectNoHorizontalScroll(page);
    await expectNoAxe(page);
  });
}
