// Bộ câu hỏi mẫu (R-04): mỗi câu đạt schema ghi chú, không trùng câu, nhập được vào kho.
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { QUESTION_BANK, QUESTION_BANK_SOURCE } from '../../src/core/questionBank';
import { noteFormSchema } from '../../src/core/schemas';
import { fold } from '../../src/core/text';
import { findDuplicateQuestion } from '../../src/core/search';
import { AppDB } from '../../src/db/db';
import { Repo } from '../../src/db/repo';

describe('bộ câu hỏi mẫu', () => {
  it('khoảng 30 câu cho IT Tester', () => {
    expect(QUESTION_BANK.length).toBeGreaterThanOrEqual(28);
    expect(QUESTION_BANK.length).toBeLessThanOrEqual(35);
    expect(QUESTION_BANK.every((q) => q.industry === 'IT' && q.role === 'Tester' && q.source === QUESTION_BANK_SOURCE)).toBe(true);
  });

  it.each(QUESTION_BANK.map((q, i) => [i + 1, q] as const))('câu %i đạt schema ghi chú', (_i, q) => {
    const r = noteFormSchema.safeParse(q);
    expect(r.success, r.success ? '' : JSON.stringify(r.error.issues)).toBe(true);
  });

  it('không trùng câu hỏi sau chuẩn hóa', () => {
    const seen = new Set<string>();
    for (const q of QUESTION_BANK) {
      const k = fold(q.question).replace(/[?.!]+$/, '');
      expect(seen.has(k), q.question).toBe(false);
      seen.add(k);
    }
  });

  it('có cả ba độ khó', () => {
    expect(new Set(QUESTION_BANK.map((q) => q.difficulty))).toEqual(new Set(['basic', 'medium', 'advanced']));
  });

  it('nhập cả bộ trong một transaction; keyword dùng chung; nhập lại thì nhận ra câu đã có', async () => {
    const repo = new Repo(new AppDB(`bank-${Math.random()}`), () => new Date('2027-01-05T10:00:00+07:00'));
    const notes = await repo.createNotes(QUESTION_BANK);
    expect(notes.length).toBe(QUESTION_BANK.length);
    expect(notes.every((n) => n.mastery === 'new' && n.dueDate === '2027-01-05')).toBe(true);
    const kwNames = new Set(QUESTION_BANK.flatMap((q) => q.keywords.map((k) => fold(k))));
    expect((await repo.listKeywords()).length).toBe(kwNames.size);
    const all = await repo.listNotes();
    expect(QUESTION_BANK.every((q) => findDuplicateQuestion(q.question, all) !== null)).toBe(true);
  });
});
