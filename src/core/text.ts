// Đếm từ, từ rào đón, bỏ dấu. Chuyển từ reference/core.mjs.

export function countWords(text: string): number {
  return (text.match(/[\p{L}\p{N}]+(?:[-'’.][\p{L}\p{N}]+)*/gu) ?? []).length;
}

export const HEDGES = [
  'không chắc', 'không rõ lắm', 'hình như', 'có lẽ', 'chắc là', 'đại khái', 'hên xui',
  'not sure', 'i guess', 'maybe', 'probably', 'kind of', 'sort of',
] as const;

const HEDGE_RE = (() => {
  const alt = [...HEDGES].sort((a, b) => b.length - a.length).map((h) => h.replace(/ /g, '\\s+')).join('|');
  return `(?<![\\p{L}\\p{N}])(?:${alt})(?![\\p{L}\\p{N}])`;
})();

/** \b không hiểu chữ có dấu, nên phải tự kiểm tra ranh giới bằng \p{L}. */
export function countHedges(text: string): number {
  return (text.normalize('NFC').match(new RegExp(HEDGE_RE, 'giu')) ?? []).length;
}

/** Bỏ dấu tiếng Việt và viết thường, dùng cho tìm kiếm không cần gõ dấu. */
export function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Viết thường, bỏ dấu, thay ký tự ngoài a-z0-9 bằng '-'. Dùng cho sessionId và tên file. */
export function slugify(s: string): string {
  return fold(s).replace(/[^a-z0-9]/g, '-');
}
