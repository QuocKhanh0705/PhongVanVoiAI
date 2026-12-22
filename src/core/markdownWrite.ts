// Ghi file .md của một phiên. Chuyển từ reference/core.mjs, giữ nguyên hành vi.
// Tách riêng, không import schema lúc chạy, để Phần A dùng mà không kéo theo zod đầy đủ.
import { CRITERIA, CRITERION_LABELS, type Criterion } from './scoring';
import type { SessionData, TranscriptEntry } from './schemas';

const oneLine = (s: unknown) => String(s).replace(/\s+/g, ' ').trim();
// Mọi dòng hội thoại đều có "> " đứng trước, nên khối mã trong câu trả lời không thể bị nhầm là khối JSON.
const quote = (s: unknown) => String(s).split(/\r?\n/).map((l) => `> ${l}`).join('\n');
const list = (items: readonly string[]) => (items.length ? items.map((x) => `- ${oneLine(x)}`).join('\n') : '- Không có');

export function buildMarkdown(session: SessionData, transcript: readonly TranscriptEntry[]): string {
  const answered = session.questions.filter((q) => q.scores);
  const avg = (k: Criterion) =>
    answered.length ? (answered.reduce((s, q) => s + q.scores![k], 0) / answered.length).toFixed(1) : '-';
  const review = session.questions
    .filter((q) => q.toReview)
    .map((q) => `**${q.keywords.join(', ')}** (câu ${q.no}, ${q.score} điểm): ${q.toReview}`);
  const num = (f: 'wordCount' | 'responseSeconds' | 'hedgeCount') => {
    const v = answered.map((q) => q[f]).filter((x): x is number => x !== null && x !== undefined);
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : '-';
  };
  return [
    `# Phỏng vấn ${oneLine(session.role)} ${session.level}`,
    '',
    `- Ngành: ${oneLine(session.industry)}`,
    `- Vị trí: ${oneLine(session.role)}`,
    `- Cấp độ: ${session.level}`,
    `- Bắt đầu: ${session.startedAt ?? 'không rõ'}`,
    `- Kết thúc: ${session.endedAt ?? 'không rõ'}`,
    `- Công cụ AI: ${session.aiTool}`,
    '',
    '## Tổng quan',
    '',
    `Điểm phiên: **${session.overallScore}/100**, ${session.questions.length} trên ${session.plannedQuestions} câu.`,
    '',
    '| Tiêu chí | Điểm trung bình (1-5) |',
    '| --- | --- |',
    ...CRITERIA.map((k) => `| ${CRITERION_LABELS[k]} | ${avg(k)} |`),
    '',
    `- Số từ trung bình: ${num('wordCount')}`,
    `- Thời gian trả lời trung bình: ${num('responseSeconds')} giây`,
    `- Từ rào đón trung bình: ${num('hedgeCount')}`,
    '',
    '## Ưu điểm', '', list(session.strengths), '',
    '## Khuyết điểm', '', list(session.weaknesses), '',
    '## Kiến thức cần nắm lại', '', list(review), '',
    '## Lịch sử đối thoại', '',
    ...transcript.flatMap((t) => [
      `**${t.speaker === 'interviewer' ? 'Người phỏng vấn' : 'Ứng viên'}:**`, '', quote(t.text), '',
    ]),
    '## Dữ liệu', '',
    '```json', JSON.stringify(session, null, 2), '```', '',
  ].join('\n');
}

