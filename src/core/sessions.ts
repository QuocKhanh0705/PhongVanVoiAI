// Chuẩn bị nạp một file phiên (B3-01 đến B3-03).
import { parseSession, ParseError, parseErrorMessage } from './markdown';
import type { SessionData } from './schemas';

export const MAX_FILE_BYTES = 5 * 1024 * 1024;

export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export interface PreparedSession {
  id: string;
  data: SessionData;
  /** File không có giờ (phỏng vấn trong khung chat): phải hỏi ngày. */
  needsDate: boolean;
  recalculated: boolean;
}

export type PrepareResult = { ok: true; value: PreparedSession } | { ok: false; error: string };

/** Đọc nội dung .md. Không ném lỗi: trả về câu báo lỗi cho người dùng. */
export async function prepareSession(md: string, sizeBytes = new TextEncoder().encode(md).length): Promise<PrepareResult> {
  if (sizeBytes > MAX_FILE_BYTES) return { ok: false, error: 'File lớn hơn 5 MB nên không nạp. Hãy dùng file do phòng phỏng vấn xuất ra.' };
  try {
    const p = parseSession(md);
    // Khi sessionId là null: id = "chat-" + 16 ký tự đầu SHA-256 của khối JSON, để dán hai lần vẫn chống trùng.
    const id = p.data.sessionId ?? `chat-${(await sha256Hex(p.rawJson)).slice(0, 16)}`;
    return { ok: true, value: { id, data: p.data, needsDate: !p.data.startedAt, recalculated: p.recalculated } };
  } catch (e) {
    if (e instanceof ParseError) return { ok: false, error: parseErrorMessage(e) };
    return { ok: false, error: 'Không đọc được file này.' };
  }
}
