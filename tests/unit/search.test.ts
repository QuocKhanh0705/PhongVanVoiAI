import { describe, expect, it } from 'vitest';
import { buildNoteIndex, filterNotes, EMPTY_FILTER, findDuplicateQuestion } from '../../src/core/search';
import type { Keyword, Note } from '../../src/core';

const kw = (id: string, name: string, aliases: string[] = []): Keyword => ({ id, name, normalized: name.toLowerCase(), aliases, aliasesNormalized: aliases.map((a) => a.toLowerCase()) });
const note = (id: string, question: string, answer: string, keywordIds: string[], over: Partial<Note> = {}): Note => ({
  id, question, answer, keywordIds, industry: 'IT', role: 'Tester', difficulty: 'basic', mastery: 'new',
  srsStep: 0, dueDate: null, lastReviewedAt: null, createdAt: '2026-01-01', updatedAt: '2026-01-01', ...over,
});

describe('tìm ghi chú', () => {
  const keywords = [kw('k1', 'regression testing', ['Kiểm thử hồi quy']), kw('k2', 'SQL')];
  const notes = [
    note('n1', 'Regression testing là gì?', 'Chạy lại các ca kiểm thử đã đạt.', ['k1']),
    note('n2', 'INNER JOIN khác LEFT JOIN?', 'Lấy dòng khớp ở cả hai bảng.', ['k2'], { difficulty: 'medium', mastery: 'mastered', role: 'QA' }),
  ];
  const idx = buildNoteIndex(notes, keywords);

  it('không cần gõ dấu, tìm cả tên đồng nghĩa', () => {
    expect(filterNotes(idx, { ...EMPTY_FILTER, query: 'kiem thu hoi quy' }).map((n) => n.id)).toEqual(['n1']);
    expect(filterNotes(idx, { ...EMPTY_FILTER, query: 'DONG KHOP' }).map((n) => n.id)).toEqual(['n2']);
    expect(filterNotes(idx, { ...EMPTY_FILTER, query: 'ca kiểm thử' }).map((n) => n.id)).toEqual(['n1']);
  });

  it('lọc theo vị trí, độ khó, mức độ thuộc', () => {
    expect(filterNotes(idx, { ...EMPTY_FILTER, role: 'qa' }).map((n) => n.id)).toEqual(['n2']);
    expect(filterNotes(idx, { ...EMPTY_FILTER, difficulty: 'basic' }).map((n) => n.id)).toEqual(['n1']);
    expect(filterNotes(idx, { ...EMPTY_FILTER, mastery: 'mastered' }).map((n) => n.id)).toEqual(['n2']);
  });

  it('1.000 ghi chú: dựng chỉ mục và tìm dưới 0,3 giây', () => {
    const many = Array.from({ length: 1000 }, (_, i) => note(`n${i}`, `Câu hỏi số ${i} về kiểm thử phần mềm và cơ sở dữ liệu?`, `Đáp án dài ${'nội dung '.repeat(40)} ${i}`, [i % 2 ? 'k1' : 'k2']));
    const t0 = performance.now();
    const index = buildNoteIndex(many, keywords);
    const r = filterNotes(index, { ...EMPTY_FILTER, query: 'hoi quy 999' });
    const ms = performance.now() - t0;
    expect(r.map((n) => n.id)).toEqual(['n999']);
    expect(ms).toBeLessThan(300);
  });

  it('cảnh báo câu hỏi trùng sau chuẩn hóa', () => {
    expect(findDuplicateQuestion('  regression TESTING là gì ', notes)?.id).toBe('n1');
    expect(findDuplicateQuestion('Regression testing là gì?', notes, 'n1')).toBe(null);
  });
});
