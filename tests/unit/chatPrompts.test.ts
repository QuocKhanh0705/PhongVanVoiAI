import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildChatInterviewPrompt, buildChatScorePrompt, parseKeywordLines, type InterviewSetup } from '../../src/core/interviewSetup';
import { templateVars } from '../../src/core/prompt';

const read = (p: string) => readFileSync(new URL(`../../prompts/${p}`, import.meta.url), 'utf8');
const setup: InterviewSetup = { industry: 'IT', role: 'Tester "QA"', level: 'Junior', totalQuestions: 10, language: 'en', keywords: ['SQL', 'API testing'], style: 'friendly' };

describe('prompt khung chat', () => {
  it('không còn {{, điền đúng giá trị', () => {
    const p = buildChatInterviewPrompt(read('chat-interview.txt'), setup);
    expect(p).not.toContain('{{');
    expect(p).toContain('English');
    expect(p).toContain('Câu 1/10');
    expect(p).toContain('SQL, API testing');
    expect(buildChatInterviewPrompt(read('chat-interview.txt'), { ...setup, keywords: [] })).toContain('(không có)');
  });
  it('prompt chấm escape JSON cho role, khối mẫu vẫn là JSON hợp lệ', () => {
    const p = buildChatScorePrompt(read('chat-score.txt'), setup);
    expect(p).not.toContain('{{');
    const json = p.split('```json\n')[1]!.split('\n```')[0]!;
    const d = JSON.parse(json);
    expect(d.role).toBe('Tester "QA"');
    expect(d.plannedQuestions).toBe(10);
    expect(d.language).toBe('en');
  });
  it('mọi biến trong mẫu đều được điền', () => {
    expect(templateVars(read('chat-interview.txt')).sort()).toEqual(['industry', 'keywords', 'languageName', 'level', 'role', 'style', 'totalQuestions']);
  });
  it('ô keyword: mỗi dòng một keyword, bỏ trùng và gạch đầu dòng', () => {
    expect(parseKeywordLines('SQL\n- api testing\n\nsql\n2. Jira \n3D testing')).toEqual(['SQL', 'api testing', 'Jira', '3D testing']);
  });
});
