// Chuyển nguyên từ reference/core.test.mjs sang Vitest. Không được nới lỏng.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  normalizeKeyword, findKeyword, questionScore, sessionScore, countWords, countHedges,
  buildMarkdown, parseMarkdown, keywordScores, ParseError, type SessionData,
} from '../../src/core';

const fixture = (n: string) => readFileSync(new URL(`../../fixtures/${n}`, import.meta.url), 'utf8');
const s = (knowledge: number, depth: number, clarity: number, relevance: number, confidence: number) =>
  ({ knowledge, depth, clarity, relevance, confidence });
const throwsCode = (fn: () => unknown, c: string) => {
  try { fn(); } catch (e) { expect(e).toBeInstanceOf(ParseError); expect((e as ParseError).code).toBe(c); return; }
  throw new Error(`không ném lỗi ${c}`);
};

describe('tham chiếu core', () => {
  it('điểm câu và điểm phiên', () => {
    expect(questionScore('answered', s(4, 3, 4, 5, 4))).toBe(79);
    expect(questionScore('answered', s(2, 2, 3, 4, 2))).toBe(50);
    expect(questionScore('answered', s(5, 5, 5, 5, 5))).toBe(100);
    expect(questionScore('answered', s(1, 1, 1, 1, 1))).toBe(20);
    expect(questionScore('skipped', null)).toBe(0);
    expect(sessionScore([{ score: 79 }, { score: 50 }])).toBe(65);
  });

  it('keyword: chuẩn hóa, đồng nghĩa, không khớp một phần', () => {
    expect(normalizeKeyword('  API   Testing ')).toBe('api testing');
    const ks = [{ name: 'regression testing', aliases: ['Kiểm thử hồi quy'] }, { name: 'JavaScript' }];
    expect(findKeyword('kiểm thử  HỒI QUY', ks)?.name).toBe('regression testing');
    expect(findKeyword('Java', ks)).toBe(null);
  });

  it('đếm từ và từ rào đón tiếng Việt', () => {
    expect(countWords('Regression testing, là kiểm thử hồi quy.')).toBe(7);
    expect(countWords('')).toBe(0);
    expect(countHedges('Hình như là vậy, em không chắc là đúng. Maybe.')).toBe(3);
    expect(countHedges('Chắc chắn là đúng.')).toBe(0);
  });

  it('đọc file mẫu từ artifact và tính lại điểm', () => {
    const d = parseMarkdown(fixture('interview_tester_2026-12-22_2030.md'));
    expect(d.questions.map((q) => q.score)).toEqual([79, 50]);
    expect(d.overallScore).toBe(65);
  });

  it('đọc file từ khung chat: thiếu giờ, AI cộng sai điểm, có khối bọc ngoài', () => {
    const d = parseMarkdown(fixture('interview_chat_mode.md'));
    expect(d.sessionId).toBe(null);
    expect(d.questions.map((q) => q.score)).toEqual([61, 0]);
    expect(d.overallScore).toBe(31);
  });

  it('dán chữ đã mất dấu ```', () => {
    const md = fixture('interview_tester_2026-12-22_2030.md').replace(/^```.*$/gm, '');
    expect(parseMarkdown(md).overallScore).toBe(65);
  });

  it('file lỗi trả về đúng mã', () => {
    throwsCode(() => parseMarkdown('# Ghi chú thường'), 'NO_DATA');
    throwsCode(() => parseMarkdown(fixture('interview_invalid_score.md')), 'INVALID');
    throwsCode(() => parseMarkdown('```json\n{"schemaVersion":"2.0","questions":[]}\n```'), 'UNSUPPORTED_VERSION');
  });

  it('ghi rồi đọc lại không đổi, kể cả khi câu trả lời chứa khối JSON', () => {
    const d = parseMarkdown(fixture('interview_tester_2026-12-22_2030.md'));
    const evil = 'Ví dụ:\n```json\n{"schemaVersion":"1.0","questions":[]}\n```\n## Dữ liệu';
    expect(parseMarkdown(buildMarkdown(d as unknown as SessionData, [{ speaker: 'candidate', text: evil }]))).toEqual(d);
  });

  it('điểm theo keyword: lấy 3 câu gần nhất, gộp đồng nghĩa', () => {
    const q = (no: number, score: number, kw: string) => ({ no, score, keywords: [kw], toReview: '' });
    const sessions = [
      { date: '2026-12-01', data: { questions: [q(1, 0, 'SQL')] } },
      { date: '2026-12-20', data: { questions: [q(1, 60, 'sql'), q(2, 90, 'Truy vấn dữ liệu')] } },
      { date: '2026-12-10', data: { questions: [q(1, 30, 'SQL'), q(2, 30, 'Jira')] } },
    ];
    const r = keywordScores(sessions, [{ name: 'SQL', aliases: ['truy vấn dữ liệu'] }]);
    expect(r.map((x) => [x.name, x.score, x.level])).toEqual([['Jira', 30, 'urgent'], ['SQL', 60, 'ok']]);
  });
});
