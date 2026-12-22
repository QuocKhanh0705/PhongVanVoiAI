import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { prepareSession, MAX_FILE_BYTES } from '../../src/core/sessions';

const fixture = (n: string) => readFileSync(new URL(`../../fixtures/${n}`, import.meta.url), 'utf8');

describe('chuẩn bị nạp phiên', () => {
  it('file artifact: id từ sessionId, không cần hỏi ngày', async () => {
    const r = await prepareSession(fixture('interview_tester_2026-12-22_2030.md'));
    expect(r.ok && r.value.id).toBe('2026-12-22T20:30:00+07:00-tester');
    expect(r.ok && r.value.needsDate).toBe(false);
  });
  it('file khung chat: id chat- + 16 ký tự băm, ổn định khi dán lại, cần hỏi ngày', async () => {
    const a = await prepareSession(fixture('interview_chat_mode.md'));
    const b = await prepareSession('Chữ thừa ở đầu\n' + fixture('interview_chat_mode.md'));
    expect(a.ok && a.value.id).toMatch(/^chat-[0-9a-f]{16}$/);
    expect(a.ok && b.ok && a.value.id === b.value.id).toBe(true);
    expect(a.ok && a.value.needsDate).toBe(true);
    expect(a.ok && a.value.recalculated).toBe(true);
  });
  it('lỗi trả về câu cho người dùng theo mã', async () => {
    const bad = await prepareSession(fixture('interview_invalid_score.md'));
    expect(!bad.ok && bad.error).toMatch(/^Dữ liệu chưa đúng: Câu 1: điểm knowledge phải là số nguyên 1-5\. Hãy nhờ AI xuất lại file\.$/);
    const none = await prepareSession('# ghi chú');
    expect(!none.ok && none.error).toMatch(/Không tìm thấy dữ liệu phỏng vấn/);
    const ver = await prepareSession('```json\n{"schemaVersion":"2.0","questions":[]}\n```');
    expect(!ver.ok && ver.error).toMatch(/phiên bản mới hơn/);
  });
  it('từ chối file quá 5 MB', async () => {
    const r = await prepareSession('x', MAX_FILE_BYTES + 1);
    expect(!r.ok && r.error).toMatch(/5 MB/);
  });
});
