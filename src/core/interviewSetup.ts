// Thiết lập một buổi phỏng vấn (A-01) và prompt cho cách phỏng vấn trong khung chat (B3-13, docs/04 mục 6).
import * as z from 'zod/mini';
import { LEVELS } from './levels';
import { fillTemplate, jsonEscape, listOrNone, LANGUAGE_NAMES, STYLES, type InterviewStyle } from './prompt';

export const QUESTION_COUNTS = [5, 10, 15] as const;

export const setupSchema = z.object({
  industry: z.string().check(z.trim(), z.minLength(1, 'Hãy nhập ngành.')),
  role: z.string().check(z.trim(), z.minLength(1, 'Hãy nhập vị trí.')),
  level: z.enum(LEVELS),
  totalQuestions: z.union([z.literal(5), z.literal(10), z.literal(15)]),
  language: z.enum(['vi', 'en']),
  keywords: z.array(z.string().check(z.trim(), z.minLength(1))).check(z.maxLength(40)),
  style: z.enum(['friendly', 'strict', 'probing']),
});
export type InterviewSetup = z.infer<typeof setupSchema>;

export const DEFAULT_SETUP: Omit<InterviewSetup, 'level'> & { level: InterviewSetup['level'] | '' } = {
  industry: 'IT', role: 'Tester', level: '', totalQuestions: 5, language: 'vi', keywords: [], style: 'friendly',
};

/** Ô dán keyword: mỗi dòng một keyword, bỏ dòng trống và dòng trùng sau chuẩn hóa. */
export function parseKeywordLines(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const k = line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim().replace(/\s+/g, ' ');
    const n = k.toLocaleLowerCase('vi');
    if (k && !seen.has(n)) {
      seen.add(n);
      out.push(k);
    }
  }
  return out;
}

export function styleText(style: InterviewStyle): string {
  return STYLES[style];
}

export function buildChatInterviewPrompt(template: string, s: InterviewSetup): string {
  return fillTemplate(template, {
    industry: s.industry.trim(),
    role: s.role.trim(),
    level: s.level,
    languageName: LANGUAGE_NAMES[s.language],
    totalQuestions: s.totalQuestions,
    style: styleText(s.style),
    keywords: listOrNone(s.keywords),
  });
}

/** industry và role nằm trong chuỗi JSON của mẫu nên phải escape theo JSON. */
export function buildChatScorePrompt(template: string, s: InterviewSetup): string {
  return fillTemplate(template, {
    industry: jsonEscape(s.industry.trim()),
    role: jsonEscape(s.role.trim()),
    level: s.level,
    languageCode: s.language,
    totalQuestions: s.totalQuestions,
  });
}
