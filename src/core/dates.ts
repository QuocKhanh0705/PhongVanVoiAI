// Ngày địa phương dạng YYYY-MM-DD. Cộng trừ ngày bằng phép tính UTC trên chuỗi ngày, để không lệch vì giờ mùa hè.

const pad = (n: number) => String(n).padStart(2, '0');

/** Ngày địa phương của một thời điểm. */
export function toLocalDate(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Số ngày từ a đến b (b - a), theo ngày lịch. */
export function diffDays(a: string, b: string): number {
  const toUtc = (s: string) => {
    const [y, m, d] = s.split('-').map(Number) as [number, number, number];
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toUtc(b) - toUtc(a)) / 86_400_000);
}

/** ISO 8601 có múi giờ địa phương, ví dụ 2026-12-22T20:30:00+07:00. */
export function toLocalIso(d: Date = new Date()): string {
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '-';
  const abs = Math.abs(off);
  return (
    `${toLocalDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` +
    `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  );
}

/** "HHmm" theo giờ địa phương. */
export function toLocalHHmm(d: Date): string {
  return `${pad(d.getHours())}${pad(d.getMinutes())}`;
}

/** Hiển thị ngày kiểu Việt Nam: 22/12/2026. */
export function formatDateVi(iso: string): string {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : toLocalDate(new Date(iso));
  const [y, m, d] = date.split('-');
  return `${d}/${m}/${y}`;
}
