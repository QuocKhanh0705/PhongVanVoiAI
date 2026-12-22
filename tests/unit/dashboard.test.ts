// Số trên Dashboard khớp số tính tay từ fixtures (T08).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseSession, keywordScores } from '../../src/core';
import { answerStyle, filterSessions, overview, radar, trend, weakKeywords, DEFAULT_DASHBOARD_FILTER } from '../../src/core/dashboard';

const fixture = (n: string) => readFileSync(new URL(`../../fixtures/${n}`, import.meta.url), 'utf8');
const tester = parseSession(fixture('interview_tester_2026-12-22_2030.md')).data;
const chat = parseSession(fixture('interview_chat_mode.md')).data;
const sessions = [
  { sessionId: 't', date: tester.startedAt!, data: tester },
  { sessionId: 'c', date: '2026-12-15', data: chat },
];
const now = new Date('2027-01-20T10:00:00+07:00');

describe('dashboard từ fixtures', () => {
  const all = filterSessions(sessions, DEFAULT_DASHBOARD_FILTER, now);
  it('xếp cũ tới mới, tổng quan: 2 phiên, gần nhất 65, chênh +34', () => {
    expect(all.map((s) => s.sessionId)).toEqual(['c', 't']);
    expect(overview(all)).toEqual({ count: 2, latest: 65, delta: 34 });
  });
  it('radar: phiên gần nhất so với trung bình phiên trước', () => {
    expect(radar(all)).toEqual({
      latest: { knowledge: 3, depth: 2.5, clarity: 3.5, relevance: 4.5, confidence: 3 },
      previous: { knowledge: 3, depth: 2, clarity: 3, relevance: 4, confidence: 4 },
    });
  });
  it('xu hướng', () => {
    expect(trend(all).map((p) => p.score)).toEqual([31, 65]);
  });
  it('keyword: SQL 0 ôn gấp, boundary 50 cần ôn', () => {
    expect(keywordScores(all).map((k) => [k.name, k.score, k.level])).toEqual([
      ['SQL', 0, 'urgent'], ['boundary value analysis', 50, 'weak'], ['bug life cycle', 61, 'ok'], ['regression testing', 79, 'ok'], ['retest', 79, 'ok'],
    ]);
    expect(weakKeywords(all).map((k) => [k.name, k.question])).toEqual([
      ['SQL', 'INNER JOIN khác LEFT JOIN thế nào?'], ['boundary value analysis', 'Bạn áp dụng boundary value analysis thế nào?'],
    ]);
  });
  it('cách trả lời: bỏ qua null', () => {
    expect(answerStyle(all)).toEqual({ words: 50, seconds: 96, hedges: 2 });
    expect(answerStyle([sessions[1]!])).toEqual({ words: null, seconds: null, hedges: null });
  });
  it('lọc 30 ngày, cấp độ, vị trí', () => {
    expect(filterSessions(sessions, { ...DEFAULT_DASHBOARD_FILTER, range: '30' }, now).map((s) => s.sessionId)).toEqual(['t']);
    expect(filterSessions(sessions, { ...DEFAULT_DASHBOARD_FILTER, level: 'Senior' }, now)).toEqual([]);
    expect(filterSessions(sessions, { ...DEFAULT_DASHBOARD_FILTER, role: 'tester' }, now)).toHaveLength(2);
    const one = filterSessions(sessions, { ...DEFAULT_DASHBOARD_FILTER, range: '30' }, now);
    expect(overview(one)).toEqual({ count: 1, latest: 65, delta: null });
    expect(radar(one).previous).toBe(null);
  });
  it('100 phiên tính dưới 50 ms', () => {
    const many = Array.from({ length: 100 }, (_, i) => ({ sessionId: `s${i}`, date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString(), data: tester }));
    const t0 = performance.now();
    const f = filterSessions(many, DEFAULT_DASHBOARD_FILTER, now);
    overview(f); radar(f); trend(f); answerStyle(f); weakKeywords(f); keywordScores(f);
    expect(performance.now() - t0).toBeLessThan(50);
  });
});
