// Dữ liệu mẫu cho người mới (B3-12). Có nhãn riêng, không vào file sao lưu.
import { buildMarkdown } from '../../core/markdown';
import { questionScore, sessionScore } from '../../core/scoring';
import { toLocalIso } from '../../core/dates';
import type { Scores, SessionData, StoredSession, TranscriptEntry } from '../../core/schemas';

type Q = [question: string, keywords: string[], scores: Scores | null, toReview: string, answer: string];

const s = (knowledge: number, depth: number, clarity: number, relevance: number, confidence: number): Scores => ({ knowledge, depth, clarity, relevance, confidence });

const SETS: { daysAgo: number; level: SessionData['level']; qs: Q[] }[] = [
  { daysAgo: 21, level: 'Fresher', qs: [
    ['Test case gồm những thành phần nào?', ['test case'], s(3, 2, 3, 4, 3), 'Nêu đủ tiền điều kiện, bước, dữ liệu và kết quả mong đợi.', 'Test case có các bước và kết quả mong đợi.'],
    ['Bug life cycle gồm những trạng thái nào?', ['bug life cycle'], s(2, 2, 3, 3, 2), 'Thêm các trạng thái Reopened, Rejected, Deferred.', 'Hình như là New, Fixed rồi Closed.'],
    ['INNER JOIN khác LEFT JOIN thế nào?', ['SQL'], null, 'Ôn lại: SQL', 'BỎ QUA'],
  ] },
  { daysAgo: 12, level: 'Junior', qs: [
    ['Regression testing khác retest ở điểm nào?', ['regression testing', 'retest'], s(4, 3, 4, 5, 4), '', 'Retest chạy lại case đã fail, regression chạy lại các case liên quan.'],
    ['Bạn áp dụng boundary value analysis thế nào?', ['boundary value analysis'], s(2, 2, 3, 4, 2), 'Chọn giá trị tại biên, ngay dưới và ngay trên biên.', 'Có lẽ là chọn số lớn nhất và nhỏ nhất.'],
    ['Viết câu SQL lấy 5 đơn hàng mới nhất?', ['SQL'], s(3, 3, 3, 4, 3), 'Ôn ORDER BY kết hợp LIMIT.', 'SELECT * FROM orders ORDER BY created_at DESC LIMIT 5.'],
  ] },
  { daysAgo: 3, level: 'Junior', qs: [
    ['Khi test một API, bạn kiểm tra những gì?', ['API testing'], s(4, 4, 4, 4, 4), '', 'Status code, body, schema, header, thời gian phản hồi và phân quyền.'],
    ['Bug life cycle trong dự án gần nhất của bạn?', ['bug life cycle'], s(3, 3, 4, 4, 4), 'Nói rõ ai chuyển trạng thái nào.', 'New, Assigned, Fixed, Retest, Closed hoặc Reopened.'],
    ['Phân vùng tương đương là gì? Cho ví dụ.', ['equivalence partitioning'], s(3, 2, 3, 4, 3), 'Thêm ví dụ phân vùng không hợp lệ.', 'Chia dữ liệu vào các nhóm có cùng cách xử lý.'],
    ['LEFT JOIN trả về gì khi bảng phải không có dòng khớp?', ['SQL'], s(4, 3, 4, 5, 4), '', 'Vẫn trả dòng bảng trái, cột bảng phải là NULL.'],
  ] },
];

export function buildSampleSessions(now = new Date()): StoredSession[] {
  return SETS.map((set, i) => {
    const start = new Date(now);
    start.setDate(start.getDate() - set.daysAgo);
    start.setHours(20, 0, 0, 0);
    const end = new Date(start.getTime() + 15 * 60_000);
    const startedAt = toLocalIso(start);
    const questions = set.qs.map(([question, keywords, scores, toReview, answer], j) => ({
      no: j + 1, question, keywords, status: scores ? 'answered' as const : 'skipped' as const, scores,
      score: questionScore(scores ? 'answered' : 'skipped', scores),
      wordCount: scores ? answer.split(/\s+/).length : null, responseSeconds: scores ? 40 + j * 15 : null,
      hedgeCount: scores ? (answer.match(/hình như|có lẽ/gi) ?? []).length : null, toReview,
    }));
    const data: SessionData = {
      schemaVersion: '1.0', sessionId: `${startedAt}-mau-${i + 1}`, industry: 'IT', role: 'Tester', level: set.level, language: 'vi', aiTool: 'Dữ liệu mẫu',
      startedAt, endedAt: toLocalIso(end), endReason: 'completed', plannedQuestions: set.qs.length,
      overallScore: sessionScore(questions), strengths: ['Trả lời đúng trọng tâm (câu 1)'], weaknesses: ['Thiếu ví dụ thực tế (câu 2)'], questions,
    };
    const transcript: TranscriptEntry[] = set.qs.flatMap(([q, , , , a]) => [{ speaker: 'interviewer' as const, text: q }, { speaker: 'candidate' as const, text: a }]);
    return { sessionId: data.sessionId!, date: startedAt, data, rawMarkdown: buildMarkdown(data, transcript), importedAt: new Date().toISOString(), isSample: true };
  });
}
