import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildCvPrompt, buildJobView, buildScanPrompt, cvLengthError, extractJson, jdLengthError, jobKeywordLines, parseJdResult, JdParseError } from '../../src/core/jd';
import { fillTemplate, templateVars, TemplateError } from '../../src/core/prompt';
import type { Job, Keyword, Note } from '../../src/core';

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const sample = read('fixtures/jd-result.sample.json');
const kw = (id: string, name: string, aliases: string[] = []): Keyword => ({ id, name, normalized: name.toLowerCase(), aliases, aliasesNormalized: aliases });
const note = (id: string, keywordIds: string[], mastery: Note['mastery'], question = id): Note => ({
  id, question, answer: 'a'.repeat(20), keywordIds, industry: 'IT', role: 'Tester', difficulty: 'basic', mastery,
  srsStep: 0, dueDate: null, lastReviewedAt: null, createdAt: '', updatedAt: '',
});

describe('điền prompt', () => {
  it('thay một lần, chữ người dùng có {{ không bị thay tiếp', () => {
    expect(fillTemplate('A {{x}} B {{y}}', { x: '{{y}}', y: 'z' })).toBe('A {{y}} B z');
  });
  it('báo lỗi khi còn biến chưa điền', () => {
    expect(() => fillTemplate('{{a}} {{b}}', { a: 1 })).toThrow(TemplateError);
  });
  it('prompt quét JD không còn {{', () => {
    const p = buildScanPrompt(read('prompts/scan-jd.txt'), 'JD có {{role}} bên trong', [kw('1', 'SQL', ['Truy vấn'])]);
    expect(p).toContain('SQL (Truy vấn)');
    expect(p).toContain('JD có {{role}} bên trong');
    expect(p.replace('JD có {{role}} bên trong', '')).not.toContain('{{');
  });
  it('độ dài JD 100-20.000', () => {
    expect(jdLengthError('a'.repeat(99))).toMatch(/ít nhất/);
    expect(jdLengthError('a'.repeat(100))).toBe(null);
    expect(jdLengthError('a'.repeat(20_001))).toMatch(/tối đa/);
  });
});

describe('đọc kết quả JD', () => {
  it('chấp nhận khối mã và chữ thừa trước sau', () => {
    expect(parseJdResult(sample).keywords).toHaveLength(3);
    expect(parseJdResult('Đây là kết quả:\n```json\n' + sample + '\n```\nChúc bạn may mắn!').keywords).toHaveLength(3);
    expect(parseJdResult('Kết quả: ' + sample + ' Hết.').keywords).toHaveLength(3);
  });
  it('sai thì chỉ rõ trường lỗi', () => {
    const bad = JSON.parse(sample);
    bad.keywords[1].importance = 'bắt buộc';
    expect(() => parseJdResult(JSON.stringify(bad))).toThrow(/keywords\.1\.importance/);
    expect(() => parseJdResult('không có json')).toThrow(JdParseError);
    expect(() => extractJson('{ hỏng')).toThrow(JdParseError);
  });
});

describe('nhóm Đã có / Chưa có', () => {
  const keywords = [kw('r', 'regression testing'), kw('a', 'API testing'), kw('j', 'Jira')];
  const job: Job = {
    id: 'job', company: '', role: '', level: '', content: '', scannedAt: '', interviewDate: null,
    keywords: [{ keywordId: 'j', importance: 'nice' }, { keywordId: 'r', importance: 'must' }, { keywordId: 'a', importance: 'must' }],
    suggestions: [{ id: 's1', keywordId: 'a', question: 'q', answer: 'a', difficulty: 'basic', savedNoteId: null }],
  };
  it('1 đã có, 2 chưa có; ghi chú chưa thuộc đứng đầu; mức sẵn sàng', () => {
    const notes = [note('n1', ['r'], 'mastered', 'b'), note('n2', ['r'], 'new', 'z')];
    const v = buildJobView(job, keywords, notes);
    expect(v.has.map((x) => x.keyword.name)).toEqual(['regression testing']);
    expect(v.missing.map((x) => x.keyword.name)).toEqual(['API testing', 'Jira']);
    expect(v.has[0]!.notes.map((n) => n.id)).toEqual(['n2', 'n1']);
    expect(v.readiness).toBe(33);
  });
  it('lưu gợi ý thì keyword chuyển nhóm', () => {
    const saved = note('n3', ['a'], 'new');
    const v = buildJobView({ ...job, suggestions: [{ ...job.suggestions[0]!, savedNoteId: 'n3' }] }, keywords, [saved]);
    expect(v.has.map((x) => x.keyword.name)).toEqual(['API testing']);
    expect(v.has[0]!.suggestions).toEqual([]);
  });
  it('không có keyword thì mức sẵn sàng là null', () => {
    expect(buildJobView({ ...job, keywords: [] }, keywords, []).readiness).toBe(null);
  });
  it('keyword cho Phần A: must trước', () => {
    expect(jobKeywordLines(job, keywords)).toBe('regression testing\nAPI testing\nJira');
  });
});

describe('so CV với JD', () => {
  const tpl = readFileSync(new URL('../../prompts/cv-jd.txt', import.meta.url), 'utf8');
  it('điền đủ JD và CV, không còn {{; CV có {{...}} không bị điền lại', () => {
    const cv = 'Nguyễn A, 2 năm kiểm thử. Có viết {{jobDescription}} trong CV. '.repeat(3);
    const p = buildCvPrompt(tpl, '  JD mẫu tuyển Tester  ', cv);
    expect(p).toContain('JD mẫu tuyển Tester');
    expect(p).toContain('Có viết {{jobDescription}} trong CV.');
    expect(p.split('{{jobDescription}}').length).toBe(4); // chỉ còn chữ trong CV
    expect(templateVars(tpl).sort()).toEqual(['cv', 'jobDescription']);
  });
  it('kiểm độ dài CV', () => {
    expect(cvLengthError('ngắn')).toMatch(/CV cần ít nhất 100 ký tự/);
    expect(cvLengthError('x'.repeat(100))).toBe(null);
    expect(cvLengthError('x'.repeat(20_001))).toMatch(/CV tối đa/);
  });
});
