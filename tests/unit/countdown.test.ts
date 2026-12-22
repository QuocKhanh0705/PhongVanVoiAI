// Đếm ngược ngày phỏng vấn (docs/02-du-lieu.md mục 7): còn 0, 1, 2, 10 ngày và đã qua ngày.
import { describe, expect, it } from 'vitest';
import { countdownText, studyPlan } from '../../src/core/countdown';
import { addDays } from '../../src/core/dates';
import type { Keyword } from '../../src/core/schemas';

const T = '2027-03-01';
const kw = (id: string, name: string): Keyword => ({ id, name, normalized: name.toLowerCase(), aliases: [], aliasesNormalized: [], createdAt: '' } as unknown as Keyword);
const names = ['a must', 'b must', 'c nice', 'd must', 'e nice', 'f must', 'g nice', 'h must', 'i nice', 'j must', 'k nice', 'l must'];
const keywords = names.map((n, i) => kw(`k${i}`, n));
const job = (daysLeft: number | null) => ({
  interviewDate: daysLeft === null ? null : addDays(T, daysLeft),
  keywords: keywords.map((k) => ({ keywordId: k.id, importance: k.name.endsWith('must') ? 'must' as const : 'nice' as const })),
});
const session = (scores: Record<string, number>) => ({
  date: '2027-02-01T10:00:00+07:00',
  data: { questions: Object.entries(scores).map(([k, score], i) => ({ no: i + 1, score, keywords: [k] })) },
});

describe('đếm ngược', () => {
  it('chưa có ngày phỏng vấn thì không có kế hoạch', () => {
    expect(studyPlan(job(null), keywords, [], [], T)).toBe(null);
  });

  it('thứ tự: must trước, điểm thấp trước, chưa có điểm coi là 0; bỏ keyword đã có ghi chú Đã nắm', () => {
    const notes = [{ keywordIds: ['k0'], mastery: 'mastered' as const }, { keywordIds: ['k1'], mastery: 'learning' as const }];
    const p = studyPlan(job(10), keywords, notes, [session({ 'b must': 40, 'd must': 80, 'f must': 10, 'c nice': 5 })], T)!;
    expect(p.queue.map((q) => q.name)).toEqual([
      'h must', 'j must', 'l must', // chưa có điểm = 0
      'f must', 'b must', 'd must',
      'e nice', 'g nice', 'i nice', 'k nice', 'c nice',
    ]);
    expect(p.queue.find((q) => q.name === 'b must')?.score).toBe(40);
    expect(p.queue.find((q) => q.name === 'h must')?.score).toBe(null);
  });

  it.each([
    // daysLeft, studyDays, perDay với 12 keyword chưa nắm
    [0, 1, 12],
    [1, 1, 12],
    [2, 1, 12],
    [10, 9, 2],
  ])('còn %i ngày: %i ngày học, mỗi ngày %i keyword', (days, studyDays, perDay) => {
    const p = studyPlan(job(days), keywords, [], [], T)!;
    expect(p.daysLeft).toBe(days);
    expect(p.passed).toBe(false);
    expect(p.studyDays).toBe(studyDays);
    expect(p.perDay).toBe(perDay);
    expect(p.today).toEqual(p.queue.slice(0, perDay));
  });

  it('đã qua ngày: báo đã qua, không có việc hôm nay', () => {
    const p = studyPlan(job(-1), keywords, [], [], T)!;
    expect(p.daysLeft).toBe(-1);
    expect(p.passed).toBe(true);
    expect(p.today).toEqual([]);
    expect(countdownText(p.daysLeft)).toBe('Đã qua ngày phỏng vấn');
  });

  it('lỡ một ngày thì phần còn lại tự dồn (tính lại mỗi lần mở)', () => {
    const d1 = studyPlan(job(10), keywords, [], [], T)!;
    expect(d1.perDay).toBe(2); // 12 / 9
    // Hai ngày sau, chưa học gì: còn 8 ngày, 7 ngày học, 12 keyword → 2 mỗi ngày; còn 4 ngày → 3 ngày học → 4 mỗi ngày
    expect(studyPlan(job(10), keywords, [], [], addDays(T, 6))!.perDay).toBe(4);
  });

  it('mọi keyword đã nắm thì không còn việc', () => {
    const notes = [{ keywordIds: keywords.map((k) => k.id), mastery: 'mastered' as const }];
    const p = studyPlan(job(5), keywords, notes, [], T)!;
    expect([p.queue.length, p.perDay, p.today.length]).toEqual([0, 0, 0]);
  });

  it('câu đếm ngược', () => {
    expect([0, 1, 2, 10].map(countdownText)).toEqual(['Hôm nay phỏng vấn', 'Ngày mai phỏng vấn', 'Còn 2 ngày', 'Còn 10 ngày']);
  });
});
