// Điền chỗ {{tên}} trong mẫu prompt. Quét mẫu gốc đúng một lần, nên chữ người dùng có "{{" không bị thay tiếp.

export class TemplateError extends Error {
  constructor(readonly missing: string[]) {
    super(`Mẫu prompt còn thiếu giá trị: ${missing.join(', ')}.`);
    this.name = 'TemplateError';
  }
}

export type TemplateVars = Record<string, string | number>;

export function fillTemplate(template: string, vars: TemplateVars): string {
  const missing = new Set<string>();
  const out = template.replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (_m, name: string) => {
    const v = vars[name];
    if (v === undefined) {
      missing.add(name);
      return '';
    }
    return String(v);
  });
  if (missing.size) throw new TemplateError([...missing]);
  return out;
}

/** Tên biến trong mẫu. */
export function templateVars(template: string): string[] {
  return [...new Set([...template.matchAll(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g)].map((m) => m[1]!))];
}

export const NONE = '(không có)';

export function listOrNone(items: readonly string[], sep = ', '): string {
  return items.length ? items.join(sep) : NONE;
}

/** Escape để đặt bên trong chuỗi JSON (không gồm dấu nháy hai đầu). */
export function jsonEscape(s: string): string {
  return JSON.stringify(s).slice(1, -1);
}

export const LANGUAGE_NAMES = { vi: 'tiếng Việt', en: 'English' } as const;

export const STYLES = {
  friendly: 'thân thiện, chuyên nghiệp',
  strict: 'nghiêm khắc, ít lời, đòi hỏi chính xác',
  probing: 'hỏi dồn, thường xuyên đào sâu lý do và tình huống xấu',
} as const;
export type InterviewStyle = keyof typeof STYLES;
export const STYLE_LABELS: Record<InterviewStyle, string> = { friendly: 'Thân thiện', strict: 'Nghiêm khắc', probing: 'Hỏi dồn' };
