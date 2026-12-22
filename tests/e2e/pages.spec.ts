// Bản build web chạy dưới đường dẫn con như GitHub Pages (https://<tên>.github.io/<repo>/).
import { expect, test } from '@playwright/test';
import { execSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const dist = join(root, 'dist');
const SUB = '/ten-repo-bat-ky/';
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let server: Server;
let base = '';

test.beforeAll(async () => {
  execSync('npx vite build', { cwd: root, stdio: 'ignore' });
  server = createServer((req, res) => {
    const url = decodeURIComponent((req.url ?? '/').split('?')[0]!);
    if (!url.startsWith(SUB)) {
      res.writeHead(404).end();
      return;
    }
    const rel = normalize(url.slice(SUB.length) || 'index.html');
    if (rel.startsWith('..')) {
      res.writeHead(403).end();
      return;
    }
    readFile(join(dist, rel))
      .then((b) => res.writeHead(200, { 'content-type': TYPES[extname(rel)] ?? 'application/octet-stream' }).end(b))
      .catch(() => res.writeHead(404).end());
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const a = server.address();
  base = `http://127.0.0.1:${typeof a === 'object' && a ? a.port : 0}${SUB}`;
});
test.afterAll(() => new Promise<void>((r) => server.close(() => r())));

test('mở được dưới đường dẫn con, chuyển trang bằng hash, không request ra ngoài', async ({ page }) => {
  const bad: string[] = [];
  page.on('requestfailed', (r) => bad.push(`failed ${r.url()}`));
  page.on('response', (r) => r.status() >= 400 && bad.push(`${r.status()} ${r.url()}`));
  page.on('request', (r) => !r.url().startsWith(base) && !r.url().startsWith('data:') && bad.push(`outside ${r.url()}`));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base);
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: false }).first()).toBeVisible();
  await page.getByRole('link', { name: 'Ghi chú' }).first().click();
  await expect(page).toHaveURL(`${base}#/notes`);
  await page.reload();
  await expect(page.getByRole('link', { name: 'Ghi chú' }).first()).toBeVisible();
  await page.goto(`${base}#/settings`);
  await expect(page.getByRole('heading', { name: 'Cài đặt' }).first()).toBeVisible();
  expect(bad).toEqual([]);
  expect(errors).toEqual([]);
});
