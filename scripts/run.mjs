// Chạy một công cụ Node với thư mục làm việc có chữ ổ đĩa viết hoa.
// Trên Windows, mở thư mục bằng "d:\..." làm Vitest nạp hai bản module và báo lỗi
// "Cannot read properties of undefined (reading 'config')".
import { spawnSync } from 'node:child_process';

const cwd = process.cwd().replace(/^[a-z]:/, (d) => d.toUpperCase());
const [tool, ...args] = process.argv.slice(2);
const r = spawnSync(process.platform === 'win32' ? `npx.cmd` : 'npx', [tool, ...args], {
  cwd, stdio: 'inherit', shell: process.platform === 'win32',
});
process.exit(r.status ?? 1);
