import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  normalizeKeyword, findKeyword, questionScore, sessionScore, countWords, countHedges,
  buildMarkdown, parseMarkdown, keywordScores,
} from './core.mjs';

const fixture = (n) => readFileSync(new URL(`../fixtures/${n}`, import.meta.url), 'utf8');
const s = (knowledge, depth, clarity, relevance, confidence) => ({ knowledge, depth, clarity, relevance, confidence });
const code = (c) => (e) => e.code === c;

test('điểm câu và điểm phiên', () => {
  assert.equal(questionScore('answered', s(4, 3, 4, 5, 4)), 79);
  assert.equal(questionScore('answered', s(2, 2, 3, 4, 2)), 50);
  assert.equal(questionScore('answered', s(5, 5, 5, 5, 5)), 100);
  assert.equal(questionScore('answered', s(1, 1, 1, 1, 1)), 20);
  assert.equal(questionScore('skipped', null), 0);
  assert.equal(sessionScore([{ score: 79 }, { score: 50 }]), 65);
});

test('keyword: chuẩn hóa, đồng nghĩa, không khớp một phần', () => {
  assert.equal(normalizeKeyword('  API   Testing '), 'api testing');
  const ks = [{ name: 'regression testing', aliases: ['Kiểm thử hồi quy'] }, { name: 'JavaScript' }];
  assert.equal(findKeyword('kiểm thử  HỒI QUY', ks).name, 'regression testing');
  assert.equal(findKeyword('Java', ks), null);
});

test('đếm từ và từ rào đón tiếng Việt', () => {
  assert.equal(countWords('Regression testing, là kiểm thử hồi quy.'), 7);
  assert.equal(countWords(''), 0);
  assert.equal(countHedges('Hình như là vậy, em không chắc là đúng. Maybe.'), 3);
  assert.equal(countHedges('Chắc chắn là đúng.'), 0);
});

test('đọc file mẫu từ artifact và tính lại điểm', () => {
  const d = parseMarkdown(fixture('interview_tester_2026-12-22_2030.md'));
  assert.deepEqual(d.questions.map((q) => q.score), [79, 50]);
  assert.equal(d.overallScore, 65);
});

test('đọc file từ khung chat: thiếu giờ, AI cộng sai điểm, có khối bọc ngoài', () => {
  const d = parseMarkdown(fixture('interview_chat_mode.md'));
  assert.equal(d.sessionId, null);
  assert.deepEqual(d.questions.map((q) => q.score), [61, 0]);
  assert.equal(d.overallScore, 31);
});

test('dán chữ đã mất dấu ```', () => {
  const md = fixture('interview_tester_2026-12-22_2030.md').replace(/^```.*$/gm, '');
  assert.equal(parseMarkdown(md).overallScore, 65);
});

test('file lỗi trả về đúng mã', () => {
  assert.throws(() => parseMarkdown('# Ghi chú thường'), code('NO_DATA'));
  assert.throws(() => parseMarkdown(fixture('interview_invalid_score.md')), code('INVALID'));
  assert.throws(() => parseMarkdown('```json\n{"schemaVersion":"2.0","questions":[]}\n```'), code('UNSUPPORTED_VERSION'));
});

test('ghi rồi đọc lại không đổi, kể cả khi câu trả lời chứa khối JSON', () => {
  const d = parseMarkdown(fixture('interview_tester_2026-12-22_2030.md'));
  const evil = 'Ví dụ:\n```json\n{"schemaVersion":"1.0","questions":[]}\n```\n## Dữ liệu';
  assert.deepEqual(parseMarkdown(buildMarkdown(d, [{ speaker: 'candidate', text: evil }])), d);
});

test('điểm theo keyword: lấy 3 câu gần nhất, gộp đồng nghĩa', () => {
  const q = (no, score, kw) => ({ no, score, keywords: [kw], toReview: '' });
  const sessions = [
    { date: '2026-12-01', data: { questions: [q(1, 0, 'SQL')] } },
    { date: '2026-12-20', data: { questions: [q(1, 60, 'sql'), q(2, 90, 'Truy vấn dữ liệu')] } },
    { date: '2026-12-10', data: { questions: [q(1, 30, 'SQL'), q(2, 30, 'Jira')] } },
  ];
  const r = keywordScores(sessions, [{ name: 'SQL', aliases: ['truy vấn dữ liệu'] }]);
  assert.deepEqual(r.map((x) => [x.name, x.score, x.level]), [['Jira', 30, 'urgent'], ['SQL', 60, 'ok']]);
});
