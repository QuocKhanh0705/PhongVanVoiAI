import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  allowedActions, initialState, keywordQuota, nextRefBatch, nextScoreBatch, reduce, refInput, scoreInput, targetKeywordFor, turnInput,
  type MachineEvent, type MachineState,
} from '../../src/core/interviewMachine';
import { AIError, buildReferencePrompt, buildScorePrompt, buildTurnPrompt, validateReference, validateScore, validateTurn, type TurnResponse } from '../../src/core/interviewAI';
import type { InterviewSetup } from '../../src/core/interviewSetup';
import { buildMarkdown, parseSession, sessionDataSchema } from '../../src/core';

const NOW = '2026-12-22T20:30:00+07:00';
const setup = (over: Partial<InterviewSetup> = {}): InterviewSetup => ({
  industry: 'IT', role: 'Kiểm thử viên', level: 'Junior', totalQuestions: 5, language: 'vi', keywords: [], style: 'friendly', ...over,
});
const run = (s: MachineState, ...events: MachineEvent[]) => events.reduce(reduce, s);
const q = (n: number, keywords = [`kw${n}`]): MachineEvent => ({ type: 'TURN', now: NOW, response: { action: 'next_question', message: `Chào. Câu ${n}?`, question: `Câu hỏi ${n}?`, keywords } });
const fu: MachineEvent = { type: 'TURN', now: NOW, response: { action: 'follow_up', message: 'Bạn nói rõ hơn?' } };
const ans = (text = 'Em trả lời có lẽ là như vậy.', seconds = 30): MachineEvent => ({ type: 'ANSWER', text, seconds, now: NOW });
const skip: MachineEvent = { type: 'SKIP', now: NOW };
const stop: MachineEvent = { type: 'STOP', now: '2026-12-22T20:45:00+07:00' };
const scores = { knowledge: 4, depth: 3, clarity: 4, relevance: 5, confidence: 4 };
const scored = (batch: number[]): MachineEvent => ({
  type: 'SCORED', batch, now: NOW,
  response: { results: batch.map((no) => ({ no, scores, toReview: no === 1 ? 'Ôn thêm' : '', referenceAnswer: '' })), strengths: [{ no: batch[0]!, text: 'Trả lời đúng' }, { no: 99, text: 'Không có câu này' }], weaknesses: [] },
});
const start = (over: Partial<InterviewSetup> = {}) => reduce(initialState(), { type: 'START', setup: setup(over), now: NOW });

describe('máy trạng thái phỏng vấn', () => {
  it('lượt đầu chỉ được next_question, lịch sử rỗng', () => {
    const s = start();
    expect(s.phase).toBe('asking');
    expect(turnInput(s).allowedActions).toEqual(['next_question']);
    expect(turnInput(s).history).toEqual([]);
  });

  it('hết câu: câu cuối đủ 2 câu phụ thì chấm luôn, không gọi AI; điểm do máy tính', () => {
    let s = start({ totalQuestions: 5 });
    for (let n = 1; n <= 4; n++) s = run(s, q(n), ans());
    s = run(s, q(5));
    expect(allowedActions(run(s, ans()))).toEqual(['follow_up', 'finish']);
    s = run(s, ans(), fu, ans(), fu, ans('Câu phụ thứ hai.', 10));
    expect(s.phase).toBe('scoring');
    expect(s.endReason).toBe('completed');
    expect(s.scoring.batches).toEqual([[1, 2, 3, 4, 5]]);
    s = run(s, scored([1, 2, 3, 4, 5]));
    expect(s.phase).toBe('report');
    const d = s.session!;
    expect(d.questions.map((x) => x.score)).toEqual([79, 79, 79, 79, 79]);
    expect(d.overallScore).toBe(79);
    expect(d.sessionId).toBe(`${NOW}-kiem-thu-vien`);
    expect(d.strengths).toEqual(['Trả lời đúng (câu 1)']);
    expect(d.questions[4]!.responseSeconds).toBe(70);
    expect(d.questions[4]!.hedgeCount).toBe(2);
    expect(sessionDataSchema.safeParse(d).success).toBe(true);
    expect(parseSession(buildMarkdown(d, s.transcript)).data).toEqual(d);
  });

  it('AI chọn finish ở câu cuối', () => {
    let s = start({ totalQuestions: 5 });
    for (let n = 1; n <= 5; n++) s = run(s, q(n), ans());
    s = run(s, { type: 'TURN', now: NOW, response: { action: 'finish', message: 'Cảm ơn bạn.' } });
    expect(s.phase).toBe('scoring');
    expect(s.transcript.at(-1)!.text).toBe('Cảm ơn bạn.');
  });

  it('dừng giữa chừng: không tính câu đang hiện mà chưa trả lời', () => {
    let s = start();
    s = run(s, q(1), ans(), q(2), skip, q(3));
    const before = s.transcript.length;
    s = run(s, stop);
    expect(s.phase).toBe('scoring');
    expect(s.endReason).toBe('user_stopped');
    expect(s.questions.map((x) => [x.no, x.status])).toEqual([[1, 'answered'], [2, 'skipped']]);
    expect(s.transcript.length).toBe(before - 1);
    s = run(s, scored([1]));
    expect(s.session!.questions).toHaveLength(2);
    expect(s.session!.plannedQuestions).toBe(5);
  });

  it('dừng khi đang ở câu phụ: câu chính đã trả lời vẫn được tính', () => {
    const s = run(start(), q(1), ans(), fu, stop);
    expect(s.questions.map((x) => x.status)).toEqual(['answered']);
  });

  it('dừng khi chưa trả lời câu nào thì về thiết lập, không tạo báo cáo', () => {
    expect(run(start(), q(1), stop).phase).toBe('setup');
    expect(run(start(), stop).phase).toBe('setup');
    expect(run(start(), q(1), stop).session).toBe(null);
  });

  it('bỏ qua câu chính: skipped, 0 điểm, chỉ còn next_question', () => {
    let s = run(start(), q(1, ['SQL', 'JOIN']), skip);
    expect(s.phase).toBe('asking');
    expect(allowedActions(s)).toEqual(['next_question']);
    s = run(s, stop);
    expect(s.phase).toBe('report');
    expect(s.session!.questions[0]).toMatchObject({ status: 'skipped', score: 0, scores: null, toReview: 'Ôn lại: SQL, JOIN', wordCount: null });
  });

  it('bỏ qua câu phụ sau khi đã trả lời câu chính: vẫn answered', () => {
    const s = run(start(), q(1), ans(), fu, skip);
    expect(s.questions[0]!.status).toBe('answered');
    expect(allowedActions(s)).toEqual(['next_question']);
  });

  it('bỏ qua ở câu chính cuối thì chấm luôn', () => {
    let s = start({ totalQuestions: 5 });
    for (let n = 1; n <= 4; n++) s = run(s, q(n), ans());
    s = run(s, q(5), skip);
    expect(s.phase).toBe('scoring');
    expect(s.scoring.batches).toEqual([[1, 2, 3, 4]]);
  });

  it('quá 2 câu phụ: app không cho follow_up nữa', () => {
    const s = run(start(), q(1), ans(), fu, ans(), fu, ans());
    expect(allowedActions(s)).toEqual(['next_question']);
    expect(() => validateTurn({ action: 'follow_up', message: 'Thêm nữa?' }, allowedActions(s))).toThrow(AIError);
  });

  it('AI trả hành động không được phép thì là lỗi invalid_json, Thử lại quay về bước vừa lỗi', () => {
    let s = start();
    try {
      validateTurn({ action: 'finish', message: 'Hết' }, allowedActions(s));
      throw new Error('không ném');
    } catch (e) {
      expect((e as AIError).code).toBe('invalid_json');
      s = run(s, { type: 'FAIL', code: (e as AIError).code, message: (e as AIError).message });
    }
    expect(s.phase).toBe('error');
    expect(run(s, { type: 'RETRY' }).phase).toBe('asking');
    expect(() => validateTurn({ action: 'next_question', message: 'Hỏi', question: 'Q?' }, ['next_question'])).toThrow(/keyword/);
    expect(() => validateTurn('không phải object', ['next_question'])).toThrow(AIError);
  });

  it('AI từ chối: lấy lại câu trả lời để sửa', () => {
    let s = run(start(), q(1), ans('Bản nháp'), { type: 'FAIL', code: 'refused', message: 'x' });
    s = run(s, { type: 'EDIT_LAST_ANSWER' });
    expect(s.phase).toBe('waiting_answer');
    expect(s.questions[0]!.status).toBe('pending');
    expect(s.questions[0]!.answers).toEqual([]);
    expect(s.transcript.map((x) => x.speaker)).toEqual(['interviewer']);
    s = run(s, ans('Bản đã sửa'));
    expect(s.questions[0]!.answers).toEqual(['Bản đã sửa']);
  });

  it('lỗi khi đang trả lời không mất câu trả lời đã có', () => {
    let s = run(start(), q(1), ans('Câu trả lời quan trọng'));
    s = run(s, { type: 'FAIL', code: 'rate_limited', message: 'hết lượt' });
    expect(s.questions[0]!.answers).toEqual(['Câu trả lời quan trọng']);
    expect(s.error).toMatchObject({ code: 'rate_limited', retry: 'asking' });
  });

  for (const [total, quota] of [[5, 4], [10, 7], [15, 11]] as const) {
    it(`keyword ưu tiên: ${total} câu thì ${quota} câu đầu theo danh sách (>= 70%), quay vòng`, () => {
      const kws = ['SQL', 'API testing', 'Jira'];
      expect(keywordQuota(total)).toBe(quota);
      let s = start({ totalQuestions: total, keywords: kws });
      for (let n = 1; n <= total; n++) s = run(s, q(n, ['khác']), ans());
      const hit = s.questions.filter((x) => kws.includes(x.keywords[0]!)).length;
      expect(hit).toBe(quota);
      expect(hit / total).toBeGreaterThanOrEqual(0.7);
      expect(s.questions.map((x) => x.keywords[0]).slice(0, 4)).toEqual(['SQL', 'API testing', 'Jira', 'SQL']);
      expect(targetKeywordFor(quota + 1, setup({ totalQuestions: total, keywords: kws }))).toBe('');
    });
  }

  it('chấm theo nhóm tối đa 5 câu; nhóm lỗi thì thử lại đúng nhóm đó, giữ nhóm đã chấm', () => {
    let s = start({ totalQuestions: 15 });
    for (let n = 1; n <= 12; n++) s = run(s, q(n), ans());
    s = run(s, stop);
    expect(s.scoring.batches).toEqual([[1, 2, 3, 4, 5], [6, 7, 8, 9, 10], [11, 12]]);
    s = run(s, scored([1, 2, 3, 4, 5]));
    expect(nextScoreBatch(s)).toEqual([6, 7, 8, 9, 10]);
    expect(() => validateScore({ results: [{ no: 6, scores }] }, [6, 7, 8, 9, 10])).toThrow(/thiếu hoặc thừa/);
    expect(() => validateScore({ results: [1, 2, 3, 4, 5, 6].map((no) => ({ no: no + 5, scores })) }, [6, 7, 8, 9, 10])).toThrow(AIError);
    expect(() => validateScore({ results: [6, 7, 8, 9, 10].map((no) => ({ no, scores: { ...scores, depth: 6 } })) }, [6, 7, 8, 9, 10])).toThrow(AIError);
    s = run(s, { type: 'FAIL', code: 'invalid_json', message: 'x' });
    s = run(s, { type: 'RETRY' });
    expect(s.phase).toBe('scoring');
    expect(Object.keys(s.scoring.results)).toHaveLength(5);
    expect(nextScoreBatch(s)).toEqual([6, 7, 8, 9, 10]);
    s = run(s, scored([6, 7, 8, 9, 10]), scored([11, 12]));
    expect(s.phase).toBe('report');
    expect(s.session!.questions).toHaveLength(12);
  });

  it('dựng prompt không còn {{, câu bỏ qua không gửi đi chấm', () => {
    const turnTpl = readFileSync(new URL('../../prompts/artifact-turn.txt', import.meta.url), 'utf8');
    const scoreTpl = readFileSync(new URL('../../prompts/artifact-score.txt', import.meta.url), 'utf8');
    let s = run(start({ keywords: ['SQL'] }), q(1), ans('Có {{role}} trong câu trả lời'), q(2), skip, q(3), ans());
    const tp = buildTurnPrompt(turnTpl, turnInput(s));
    expect(tp.replace('{{role}}', '')).not.toContain('{{');
    expect(tp).toContain('Hành động được phép ở lượt này: follow_up, next_question');
    s = run(s, stop);
    const batch = nextScoreBatch(s)!;
    expect(batch).toEqual([1, 3]);
    const sp = buildScorePrompt(scoreTpl, scoreInput(s, batch));
    expect(sp.replace('{{role}}', '')).not.toContain('{{');
    expect(scoreInput(s, batch).questions.map((x) => x.no)).toEqual([1, 3]);
  });

  it('phong cách không đổi prompt chấm điểm', () => {
    const scoreTpl = readFileSync(new URL('../../prompts/artifact-score.txt', import.meta.url), 'utf8');
    const a = run(start({ style: 'friendly' }), q(1), ans(), stop);
    const b = run(start({ style: 'probing' }), q(1), ans(), stop);
    expect(buildScorePrompt(scoreTpl, scoreInput(a, [1]))).toBe(buildScorePrompt(scoreTpl, scoreInput(b, [1])));
  });

  it('bản 2: giữ đáp án tham khảo cho câu dưới 60 điểm', () => {
    let s = reduce(initialState(), { type: 'START', setup: setup(), now: NOW, keepReferenceAnswers: true });
    s = run(s, q(1), ans(), q(2), ans(), stop);
    const low = { knowledge: 2, depth: 2, clarity: 3, relevance: 4, confidence: 2 };
    s = run(s, { type: 'SCORED', batch: [1, 2], now: NOW, response: { results: [
      { no: 1, scores: low, toReview: 'x', referenceAnswer: 'Đáp án mẫu.' },
      { no: 2, scores, toReview: '', referenceAnswer: 'Không lưu vì điểm cao.' },
    ], strengths: [], weaknesses: [] } });
    expect(s.session!.questions[0]!.referenceAnswer).toBe('Đáp án mẫu.');
    expect(s.session!.questions[1]!.referenceAnswer).toBeUndefined();
  });
});

describe('đáp án tham khảo cho mọi câu dưới 60 điểm (A-11)', () => {
  const low = { knowledge: 2, depth: 3, clarity: 3, relevance: 3, confidence: 3 }; // 53 điểm; AI quên soạn đáp án
  const startKeep = (over: Partial<InterviewSetup> = {}) =>
    reduce(initialState(), { type: 'START', setup: setup(over), now: NOW, keepReferenceAnswers: true });
  const scoreLow: MachineEvent = { type: 'SCORED', batch: [1, 3], now: NOW, response: { results: [
    { no: 1, scores: low, toReview: 'Ôn thêm', referenceAnswer: '' },
    { no: 3, scores, toReview: '', referenceAnswer: '' },
  ], strengths: [], weaknesses: [] } };

  it('câu bỏ qua và câu dưới 60 điểm mà lượt chấm không có đáp án: gọi thêm một lần, chỉ gửi số câu và câu hỏi', () => {
    let s = run(startKeep(), q(1), ans(), q(2), skip, q(3), ans(), stop, scoreLow);
    expect(s.phase).toBe('scoring');
    expect(nextScoreBatch(s)).toBe(null);
    expect(nextRefBatch(s)).toEqual([1, 2]);
    expect(refInput(s, [1, 2]).questions).toEqual([{ no: 1, question: 'Câu hỏi 1?' }, { no: 2, question: 'Câu hỏi 2?' }]);
    const p = buildReferencePrompt(refInput(s, [1, 2]));
    expect(p).not.toContain('{{');
    expect(p).not.toContain('Em trả lời'); // không gửi câu trả lời
    s = run(s, { type: 'REFS', batch: [1, 2], response: { results: [{ no: 1, referenceAnswer: 'Đáp án 1.' }, { no: 2, referenceAnswer: 'Đáp án 2.' }] } });
    expect(s.phase).toBe('report');
    const qs = s.session!.questions;
    expect(qs.map((x) => [x.no, x.score, x.referenceAnswer])).toEqual([[1, 53, 'Đáp án 1.'], [2, 0, 'Đáp án 2.'], [3, 79, undefined]]);
    expect(sessionDataSchema.safeParse(s.session).success).toBe(true);
    expect(parseSession(buildMarkdown(s.session!, s.transcript)).data).toEqual(s.session);
  });

  it('phong cách không đổi prompt đáp án tham khảo', () => {
    const a = run(startKeep({ style: 'friendly' }), q(1), skip, stop);
    const b = run(startKeep({ style: 'strict' }), q(1), skip, stop);
    expect(buildReferencePrompt(refInput(a, [1]))).toBe(buildReferencePrompt(refInput(b, [1])));
  });

  it('chỉ có câu bỏ qua: không chấm, vẫn soạn đáp án', () => {
    const s = run(startKeep(), q(1), skip, stop);
    expect(s.phase).toBe('scoring');
    expect(s.scoring.batches).toEqual([]);
    expect(nextRefBatch(s)).toEqual([1]);
  });

  it('lượt chấm đã có đáp án thì không gọi thêm', () => {
    const s = run(startKeep(), q(1), ans(), stop, { type: 'SCORED', batch: [1], now: NOW, response: { results: [
      { no: 1, scores: low, toReview: '', referenceAnswer: 'Có sẵn.' }], strengths: [], weaknesses: [] } });
    expect(s.phase).toBe('report');
    expect(s.session!.questions[0]!.referenceAnswer).toBe('Có sẵn.');
  });

  it('bản tắt đáp án tham khảo: không gọi thêm', () => {
    const s = run(start(), q(1), ans(), q(2), skip, stop, { type: 'SCORED', batch: [1], now: NOW, response: { results: [
      { no: 1, scores: low, toReview: '', referenceAnswer: '' }], strengths: [], weaknesses: [] } });
    expect(s.phase).toBe('report');
    expect(s.session!.questions.every((x) => x.referenceAnswer === undefined)).toBe(true);
  });

  it('gọi lỗi: Thử lại quay về đúng bước; Bỏ đáp án tham khảo thì ra báo cáo, không mất điểm', () => {
    let s = run(startKeep(), q(1), ans(), q(2), skip, q(3), ans(), stop, scoreLow, { type: 'FAIL', code: 'rate_limited', message: '' });
    expect(s.phase).toBe('error');
    expect(run(s, { type: 'RETRY' }).phase).toBe('scoring');
    expect(nextRefBatch(run(s, { type: 'RETRY' }))).toEqual([1, 2]);
    s = run(s, { type: 'SKIP_REFS' });
    expect(s.phase).toBe('report');
    expect(s.session!.questions.map((x) => x.score)).toEqual([53, 0, 79]);
    expect(s.session!.questions.every((x) => x.referenceAnswer === undefined)).toBe(true);
  });

  it('kiểm kết quả: thiếu câu, thừa câu hoặc rỗng đều là invalid_json', () => {
    expect(validateReference({ results: [{ no: 1, referenceAnswer: ' A ' }] }, [1]).results[0]!.referenceAnswer).toBe('A');
    for (const raw of [{ results: [] }, { results: [{ no: 1, referenceAnswer: 'A' }, { no: 2, referenceAnswer: 'B' }] }, { results: [{ no: 1, referenceAnswer: '  ' }] }, 'x']) {
      expect(() => validateReference(raw, [1])).toThrow(AIError);
    }
  });
});

describe('TurnResponse', () => {
  it('cắt keyword còn tối đa 3', () => {
    const r: TurnResponse = validateTurn({ action: 'next_question', message: 'Hỏi', question: 'Q?', keywords: ['a', 'b', 'c', 'd'] }, ['next_question']);
    expect(r.keywords).toEqual(['a', 'b', 'c']);
  });
});
