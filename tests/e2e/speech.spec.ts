// Giọng nói (A-13): không hỗ trợ thì không có nút; báo trước lần đầu; chữ vào ô nhập để sửa; từ chối micro vẫn gõ được.
import { expect, test, type Page } from '@playwright/test';
import { expectNoAxe } from './helpers';

const A = 'http://localhost:5174/';

/** Thay nhận giọng nói của trình duyệt bằng bản giả điều khiển từ test. */
async function fakeSpeech(page: Page, mode: 'ok' | 'denied') {
  await page.addInitScript((m) => {
    type H = { onresult: ((e: unknown) => void) | null; onerror: ((e: unknown) => void) | null; onend: (() => void) | null; lang: string };
    const w = window as unknown as Record<string, unknown>;
    class Fake {
      lang = ''; continuous = false; interimResults = false;
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        w.__rec = this;
        w.__lang = this.lang;
        if (m === 'denied') setTimeout(() => { this.onerror?.({ error: 'not-allowed' }); this.onend?.(); }, 10);
      }
      stop() { setTimeout(() => this.onend?.(), 0); }
      abort() { this.stop(); }
    }
    w.webkitSpeechRecognition = Fake;
    w.SpeechRecognition = Fake;
    w.__say = (text: string, isFinal: boolean) => {
      const rec = w.__rec as H;
      const r = Object.assign([{ transcript: text }], { isFinal });
      rec.onresult?.({ resultIndex: 0, results: [r] });
    };
  }, mode);
}

async function begin(page: Page) {
  await page.getByLabel('Cấp độ').selectOption('Junior');
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  await expect(page.getByRole('button', { name: 'Bỏ qua' })).toBeEnabled();
}

test('trình duyệt không hỗ trợ thì không thấy nút micro', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w.webkitSpeechRecognition;
    delete w.SpeechRecognition;
  });
  await page.goto(A);
  await begin(page);
  await expect(page.getByRole('button', { name: 'Nói' })).toHaveCount(0);
  await expect(page.getByLabel('Câu trả lời của bạn')).toBeVisible();
});

test('lần đầu báo trước, chữ nhận được vào ô nhập để sửa rồi gửi', async ({ page }) => {
  await fakeSpeech(page, 'ok');
  await page.goto(A);
  await begin(page);
  const box = page.getByLabel('Câu trả lời của bạn');
  await box.fill('Theo em,');
  await page.getByRole('button', { name: 'Nói' }).click();
  const d = page.locator('dialog[open]');
  await expect(d).toContainText('Trình duyệt có thể gửi âm thanh tới nhà cung cấp của nó');
  await expectNoAxe(page);
  // Hủy thì không bật micro
  await d.getByRole('button', { name: 'Hủy' }).click();
  await expect(page.getByRole('button', { name: 'Nói' })).toHaveAttribute('aria-pressed', 'false');

  await page.getByRole('button', { name: 'Nói' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Bật micro' }).click();
  await expect(page.getByRole('button', { name: 'Dừng nghe' })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => (window as unknown as { __lang: string }).__lang)).toBe('vi-VN');
  await page.evaluate(() => (window as unknown as { __say: (t: string, f: boolean) => void }).__say('retest là chạy lại', false));
  await expect(page.getByRole('status').filter({ hasText: 'Đang nghe: retest là chạy lại' })).toBeVisible();
  await page.evaluate(() => (window as unknown as { __say: (t: string, f: boolean) => void }).__say('retest là chạy lại ca lỗi', true));
  await expect(box).toHaveValue('Theo em, retest là chạy lại ca lỗi');
  await page.getByRole('button', { name: 'Dừng nghe' }).click();
  await expect(page.getByRole('button', { name: 'Nói' })).toHaveAttribute('aria-pressed', 'false');
  // Sửa trước khi gửi
  await box.fill('Theo em, retest là chạy lại đúng ca lỗi sau khi sửa, còn regression là chạy lại các ca liên quan.');
  await box.press('Enter');
  await expect(page.locator('.progress')).toHaveText('Câu 2/5');
  await expect(page.locator('.msg-me')).toContainText('chạy lại đúng ca lỗi');

  // Lần sau không hỏi lại
  await page.getByRole('button', { name: 'Nói' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Dừng nghe' })).toBeVisible();
});

test('từ chối quyền micro: báo rõ, vẫn gõ và gửi bình thường', async ({ page }) => {
  await fakeSpeech(page, 'denied');
  await page.goto(A);
  await begin(page);
  await page.getByRole('button', { name: 'Nói' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Bật micro' }).click();
  await expect(page.getByText('Không dùng được micro (quyền bị từ chối). Bạn vẫn gõ câu trả lời bình thường.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nói' })).toHaveAttribute('aria-pressed', 'false');
  const box = page.getByLabel('Câu trả lời của bạn');
  await box.fill('Retest là chạy lại đúng ca đã lỗi sau khi sửa, còn regression là chạy lại các ca liên quan.');
  await box.press('Enter');
  await expect(page.locator('.progress')).toHaveText('Câu 2/5');
});
