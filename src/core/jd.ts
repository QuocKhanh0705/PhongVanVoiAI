// Quét JD (B2-01 đến B2-08).
import { fillTemplate } from './prompt';
import { jdResultSchema, formatZodError, type JdResult, type Job, type Keyword, type Note, type Importance } from './schemas';
import { sliceObject } from './markdown';

export const JD_MIN = 100;
export const JD_MAX = 20_000;

export function jdLengthError(jd: string): string | null {
  const n = jd.trim().length;
  if (n < JD_MIN) return `JD cần ít nhất ${JD_MIN} ký tự (hiện có ${n}).`;
  if (n > JD_MAX) return `JD tối đa ${JD_MAX.toLocaleString('vi-VN')} ký tự (hiện có ${n.toLocaleString('vi-VN')}).`;
  return null;
}

/** Keyword đã có, mỗi dòng một keyword, tên đồng nghĩa trong ngoặc. */
export function formatExistingKeywords(keywords: readonly Keyword[]): string {
  if (!keywords.length) return '(không có)';
  return [...keywords]
    .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
    .map((k) => (k.aliases.length ? `${k.name} (${k.aliases.join(', ')})` : k.name))
    .join('\n');
}

export function buildScanPrompt(template: string, jd: string, keywords: readonly Keyword[]): string {
  return fillTemplate(template, { existingKeywords: formatExistingKeywords(keywords), jobDescription: jd.trim() });
}

export class JdParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'JdParseError';
  }
}

/** Đọc theo thứ tự: cả chuỗi, khối mã, rồi đoạn từ { đầu tới } cuối (docs/02, mục 8). */
export function extractJson(text: string): unknown {
  const t = text.trim();
  const attempts: string[] = [t];
  for (const m of t.matchAll(/```[a-zA-Z]*[ \t]*\r?\n([\s\S]*?)\r?\n?```/g)) attempts.push(m[1]!.trim());
  const first = t.indexOf('{');
  const last = t.lastIndexOf('}');
  if (first >= 0 && last > first) attempts.push(t.slice(first, last + 1));
  if (first >= 0) {
    const balanced = sliceObject(t, first);
    if (balanced) attempts.push(balanced);
  }
  for (const a of attempts) {
    try {
      return JSON.parse(a);
    } catch {
      // thử cách tiếp theo
    }
  }
  throw new JdParseError('Không đọc được JSON. Hãy dán nguyên câu trả lời của AI, gồm cả dấu { và }.');
}

export function parseJdResult(text: string): JdResult {
  if (!text.trim()) throw new JdParseError('Hãy dán kết quả AI trả về.');
  const raw = extractJson(text);
  const r = jdResultSchema.safeParse(raw);
  if (!r.success) throw new JdParseError(`Kết quả chưa đúng: ${formatZodError(r.error, 5)}.`);
  return r.data;
}

export interface JobKeywordView {
  keyword: Keyword;
  importance: Importance;
  /** Ghi chú của keyword, chưa thuộc đứng đầu. */
  notes: Note[];
  /** Gợi ý chưa lưu. */
  suggestions: Job['suggestions'];
  mastered: boolean;
}

export interface JobView {
  has: JobKeywordView[];
  missing: JobKeywordView[];
  /** Phần trăm làm tròn, null khi không có keyword. */
  readiness: number | null;
}

const MASTERY_ORDER = { new: 0, learning: 1, mastered: 2 } as const;

/** Khớp lại theo dữ liệu hiện tại, không tin isExisting của AI (B2-05). */
export function buildJobView(job: Job, keywords: readonly Keyword[], notes: readonly Note[]): JobView {
  const byId = new Map(keywords.map((k) => [k.id, k]));
  const noteIds = new Set(notes.map((n) => n.id));
  const views: JobKeywordView[] = [];
  for (const jk of job.keywords) {
    const keyword = byId.get(jk.keywordId);
    if (!keyword) continue;
    const kn = notes
      .filter((n) => n.keywordIds.includes(keyword.id))
      .sort((a, b) => MASTERY_ORDER[a.mastery] - MASTERY_ORDER[b.mastery] || a.question.localeCompare(b.question, 'vi'));
    views.push({
      keyword,
      importance: jk.importance,
      notes: kn,
      suggestions: job.suggestions.filter((s) => s.keywordId === keyword.id && !(s.savedNoteId && noteIds.has(s.savedNoteId))),
      mastered: kn.some((n) => n.mastery === 'mastered'),
    });
  }
  const order = (a: JobKeywordView, b: JobKeywordView) =>
    (a.importance === b.importance ? 0 : a.importance === 'must' ? -1 : 1) || a.keyword.name.localeCompare(b.keyword.name, 'vi');
  views.sort(order);
  return {
    has: views.filter((v) => v.notes.length > 0),
    missing: views.filter((v) => v.notes.length === 0),
    readiness: views.length ? Math.round((views.filter((v) => v.mastered).length / views.length) * 100) : null,
  };
}

/** Keyword của JD, mỗi dòng một keyword, "must" trước, để dán vào Phần A (B2-08). */
export function jobKeywordLines(job: Job, keywords: readonly Keyword[]): string {
  const byId = new Map(keywords.map((k) => [k.id, k]));
  return [...job.keywords]
    .sort((a, b) => (a.importance === b.importance ? 0 : a.importance === 'must' ? -1 : 1))
    .map((k) => byId.get(k.keywordId)?.name)
    .filter((x): x is string => !!x)
    .join('\n');
}

// ---------- So CV với JD (B2-10). CV không được lưu ở bất kỳ đâu. ----------

export const CV_MIN = 100;
export const CV_MAX = 20_000;

export function cvLengthError(cv: string): string | null {
  const n = cv.trim().length;
  if (n < CV_MIN) return `CV cần ít nhất ${CV_MIN} ký tự (hiện có ${n}).`;
  if (n > CV_MAX) return `CV tối đa ${CV_MAX.toLocaleString('vi-VN')} ký tự (hiện có ${n.toLocaleString('vi-VN')}).`;
  return null;
}

export function buildCvPrompt(template: string, jd: string, cv: string): string {
  return fillTemplate(template, { jobDescription: jd.trim(), cv: cv.trim() });
}
