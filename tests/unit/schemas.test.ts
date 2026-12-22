import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildMarkdown, jdResultSchema, parseSession, ParseError, slugify, fold, noteFormSchema } from '../../src/core';

const fixture = (n: string) => readFileSync(new URL(`../../fixtures/${n}`, import.meta.url), 'utf8');

describe('parseSession (parseMarkdown + zod)', () => {
  it('fixture artifact hợp lệ, điểm khớp nên không báo tính lại', () => {
    const r = parseSession(fixture('interview_tester_2026-12-22_2030.md'));
    expect(r.data.overallScore).toBe(65);
    expect(r.recalculated).toBe(false);
  });

  it('fixture khung chat: AI cộng sai nên báo tính lại', () => {
    const r = parseSession(fixture('interview_chat_mode.md'));
    expect(r.data.overallScore).toBe(31);
    expect(r.recalculated).toBe(true);
    expect(r.rawJson.trim().startsWith('{')).toBe(true);
  });

  it('thiếu trường bắt buộc thì INVALID kèm tên trường', () => {
    const d = JSON.parse(readFileSync(new URL('../../fixtures/interview_tester_2026-12-22_2030.md', import.meta.url), 'utf8').split('```json\n')[1]!.split('\n```')[0]!);
    delete d.level;
    try {
      parseSession('```json\n' + JSON.stringify(d) + '\n```');
      throw new Error('không ném');
    } catch (e) {
      expect((e as ParseError).code).toBe('INVALID');
      expect((e as Error).message).toContain('level');
    }
  });

  it('bỏ qua trường lạ', () => {
    const r = parseSession(fixture('interview_tester_2026-12-22_2030.md').replace('"schemaVersion": "1.0",', '"schemaVersion": "1.1", "extra": 1,'));
    expect('extra' in r.data).toBe(false);
  });

  it('buildMarkdown rồi parseSession trả lại đúng dữ liệu', () => {
    const r = parseSession(fixture('interview_tester_2026-12-22_2030.md'));
    expect(parseSession(buildMarkdown(r.data, [])).data).toEqual(r.data);
  });
});

describe('JD result', () => {
  it('đọc fixture mẫu, importance thiếu thì là nice', () => {
    const j = JSON.parse(fixture('jd-result.sample.json'));
    expect(jdResultSchema.parse(j).keywords).toHaveLength(3);
    delete j.keywords[2].importance;
    expect(jdResultSchema.parse(j).keywords[2]!.importance).toBe('nice');
  });
});

describe('chữ', () => {
  it('slugify và fold', () => {
    expect(slugify('Kiểm thử viên')).toBe('kiem-thu-vien');
    expect(slugify('Tester')).toBe('tester');
    expect(fold('Đường  Kiểm THỬ')).toBe('duong kiem thu');
  });

  it('form ghi chú: giới hạn theo B1-01', () => {
    const base = { keywords: ['SQL'], question: 'Câu hỏi đủ dài nhé?', answer: 'Đáp án dài hơn hai mươi ký tự.', industry: 'IT', role: 'Tester', difficulty: 'basic', mastery: 'new' };
    expect(noteFormSchema.safeParse(base).success).toBe(true);
    expect(noteFormSchema.safeParse({ ...base, keywords: [] }).success).toBe(false);
    expect(noteFormSchema.safeParse({ ...base, keywords: Array(9).fill('a') }).success).toBe(false);
    expect(noteFormSchema.safeParse({ ...base, question: 'ngắn' }).success).toBe(false);
    expect(noteFormSchema.safeParse({ ...base, question: 'x'.repeat(501) }).success).toBe(false);
    expect(noteFormSchema.safeParse({ ...base, answer: 'ngắn' }).success).toBe(false);
  });
});
