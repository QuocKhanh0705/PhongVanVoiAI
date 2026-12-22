// Chuẩn hóa và tìm keyword. Chuyển từ reference/core.mjs.

export interface KeywordLike {
  name: string;
  aliases?: readonly string[] | undefined;
}

/** Chuẩn hóa keyword để so khớp. Giữ dấu tiếng Việt. */
export function normalizeKeyword(s: string): string {
  return s.normalize('NFC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase('vi');
}

/** Tìm keyword theo tên hoặc tên đồng nghĩa. Chỉ khớp trọn vẹn, không khớp một phần. */
export function findKeyword<K extends KeywordLike>(name: string, keywords: readonly K[]): K | null {
  const n = normalizeKeyword(name);
  return keywords.find((k) => [k.name, ...(k.aliases ?? [])].some((x) => normalizeKeyword(x) === n)) ?? null;
}
