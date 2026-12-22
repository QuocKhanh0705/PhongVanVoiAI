// Ghi và đọc file .md của một phiên. Chuyển từ reference/core.mjs, giữ nguyên hành vi.
import { CRITERIA, SCHEMA_MAJOR, questionScore, sessionScore } from './scoring';
import { formatZodError, sessionDataSchema, type SessionData } from './schemas';

export { buildMarkdown } from './markdownWrite';

export type ParseErrorCode = 'NO_DATA' | 'UNSUPPORTED_VERSION' | 'INVALID';

export class ParseError extends Error {
  readonly code: ParseErrorCode;
  constructor(code: ParseErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = 'ParseError';
  }
}

/** Câu hiện cho người dùng theo mã lỗi (docs/02-du-lieu.md, mục 3). */
export function parseErrorMessage(e: unknown): string {
  if (e instanceof ParseError) {
    if (e.code === 'NO_DATA') return 'Không tìm thấy dữ liệu phỏng vấn trong file này. Hãy dùng file do phòng phỏng vấn xuất ra.';
    if (e.code === 'UNSUPPORTED_VERSION') return 'File được tạo bởi phiên bản mới hơn. Hãy cập nhật web rồi nạp lại.';
    return `Dữ liệu chưa đúng: ${e.message} Hãy nhờ AI xuất lại file.`;
  }
  return 'Không đọc được file này.';
}

type Raw = Record<string, unknown>;

function tryParse(s: string): Raw | null {
  try {
    const v: unknown = JSON.parse(s);
    return v && typeof v === 'object' && 'schemaVersion' in v ? (v as Raw) : null;
  } catch {
    return null;
  }
}

/** Cắt một đối tượng JSON cân bằng ngoặc, bắt đầu tại vị trí start. */
export function sliceObject(text: string, start: number): string | null {
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
    } else if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return text.slice(start, i + 1);
  }
  return null;
}

/** Tìm chuỗi JSON thô của phiên trong nội dung .md (dùng để băm khi sessionId là null). */
export function findSessionJson(md: string): { raw: string; data: Raw } | null {
  const fences = [...md.matchAll(/^```json[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*$/gm)].map((m) => m[1] ?? '');
  for (const f of fences.reverse()) {
    const data = tryParse(f);
    if (data) return { raw: f, data };
  }
  // Dự phòng: người dùng dán chữ đã mất dấu ``` khi sao chép từ khung chat.
  const at = md.lastIndexOf('"schemaVersion"');
  const start = at < 0 ? -1 : md.lastIndexOf('{', at);
  const raw = start < 0 ? null : sliceObject(md, start);
  const data = raw ? tryParse(raw) : null;
  return raw && data ? { raw, data } : null;
}

interface RawQuestion extends Raw {
  no?: unknown;
  status?: unknown;
  scores?: Record<string, unknown> | null;
}

/**
 * Lấy dữ liệu phiên từ nội dung .md. Trả về dữ liệu đã tính lại điểm.
 * Ném ParseError có .code: NO_DATA | UNSUPPORTED_VERSION | INVALID
 */
export function parseMarkdown(md: string): Raw & { questions: Raw[]; overallScore: number } {
  const found = findSessionJson(md);
  if (!found) throw new ParseError('NO_DATA', 'Không tìm thấy khối dữ liệu JSON trong file.');
  const data = found.data;
  if (Number(String(data.schemaVersion).split('.')[0]) !== SCHEMA_MAJOR) {
    throw new ParseError('UNSUPPORTED_VERSION', `Phiên bản dữ liệu ${String(data.schemaVersion)} chưa được hỗ trợ.`);
  }
  if (!Array.isArray(data.questions) || data.questions.length === 0) throw new ParseError('INVALID', 'Thiếu trường questions.');
  const questions = (data.questions as RawQuestion[]).map((q) => {
    if (q.status === 'answered') {
      for (const k of CRITERIA) {
        const v = q.scores?.[k];
        if (!Number.isInteger(v) || (v as number) < 1 || (v as number) > 5) {
          throw new ParseError('INVALID', `Câu ${String(q.no)}: điểm ${k} phải là số nguyên 1-5.`);
        }
      }
    } else if (q.status !== 'skipped') throw new ParseError('INVALID', `Câu ${String(q.no)}: status không hợp lệ.`);
    // Không tin số AI tự cộng.
    return { ...q, score: questionScore(q.status, q.scores as never) };
  });
  return { ...data, questions, overallScore: sessionScore(questions) };
}

export interface ParsedSession {
  data: SessionData;
  /** Điểm trong file khác điểm máy tính lại. */
  recalculated: boolean;
  /** Chuỗi JSON gốc, dùng để băm id khi sessionId là null. */
  rawJson: string;
}

/** parseMarkdown rồi kiểm tra đầy đủ bằng zod. Bỏ qua trường lạ. */
export function parseSession(md: string): ParsedSession {
  const parsed = parseMarkdown(md);
  const result = sessionDataSchema.safeParse(parsed);
  if (!result.success) throw new ParseError('INVALID', `${formatZodError(result.error)}.`);
  const found = findSessionJson(md)!;
  const orig = found.data as { overallScore?: unknown; questions?: { score?: unknown }[] };
  const recalculated =
    orig.overallScore !== result.data.overallScore ||
    result.data.questions.some((q, i) => orig.questions?.[i]?.score !== q.score);
  return { data: result.data, recalculated, rawJson: found.raw };
}

