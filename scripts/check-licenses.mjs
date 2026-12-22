// Kiểm giấy phép (AGENTS.md, luật 4). Thư viện vào app: MIT, Apache-2.0, BSD, ISC (DOMPurify dùng theo Apache-2.0).
// Công cụ build và test: thêm MPL-2.0 và các giấy phép mã nguồn mở cho dữ liệu hoặc công cụ (CC0, CC-BY, BlueOak, 0BSD...).
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const APP_OK = /^(MIT|Apache-2\.0|BSD-2-Clause|BSD-3-Clause|ISC|0BSD)$/;
const TOOL_OK = /^(MIT|Apache-2\.0|BSD-2-Clause|BSD-3-Clause|ISC|0BSD|MPL-2\.0|CC0-1\.0|CC-BY-4\.0|BlueOak-1\.0\.0|Python-2\.0|Unlicense|MIT-0)$/;

function accepted(license, ok) {
  if (!license) return false;
  const s = String(license).replace(/[()]/g, '').trim();
  // "A OR B": được chọn một trong hai. "A AND B": phải được cả hai.
  if (s.includes(' OR ')) return s.split(' OR ').some((x) => accepted(x, ok));
  if (s.includes(' AND ')) return s.split(' AND ').every((x) => accepted(x, ok));
  return ok.test(s);
}

function tree(omitDev) {
  // Mỗi dòng là đường dẫn một gói đã cài (kể cả bản trùng tên khác phiên bản ở thư mục con).
  const out = execSync(`npm ls --all --parseable ${omitDev ? '--omit=dev' : ''}`, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const seen = new Map();
  for (const path of out.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
    if (resolve(path) === resolve(process.cwd()) || !existsSync(join(path, 'package.json'))) continue;
    const pkg = JSON.parse(readFileSync(join(path, 'package.json'), 'utf8'));
    const license = typeof pkg.license === 'string' ? pkg.license : pkg.license?.type ?? (pkg.licenses ?? []).map((l) => l.type).join(' OR ');
    seen.set(`${pkg.name}@${pkg.version}`, license ?? '');
  }
  return seen;
}

let bad = 0;
const app = tree(true);
for (const [pkg, lic] of app) {
  if (!accepted(lic, APP_OK)) {
    console.error(`App: ${pkg} có giấy phép "${lic}" không được phép.`);
    bad++;
  }
}
const all = tree(false);
for (const [pkg, lic] of all) {
  if (app.has(pkg)) continue;
  if (!accepted(lic, TOOL_OK)) {
    console.error(`Công cụ: ${pkg} có giấy phép "${lic}" cần xem lại.`);
    bad++;
  }
}
const count = (m) => [...m.values()].reduce((acc, l) => acc.set(l, (acc.get(l) ?? 0) + 1), new Map());
console.log(`Thư viện vào app: ${app.size} gói.`, Object.fromEntries(count(app)));
console.log(`Công cụ build và test: ${all.size - app.size} gói.`);
if (bad) process.exit(1);
console.log('Giấy phép: đạt.');
