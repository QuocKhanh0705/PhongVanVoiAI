// AI giả theo kịch bản cố định, chỉ dùng khi chạy dev hoặc build e2e (docs/04-phan-a.md, mục 8).
// Chọn kịch bản bằng ?mock=<tên>: normal, rate_limited_once, invalid_json_once, refused_once,
// score_invalid_once, ref_failed_once, not_granted, upstream_error_once.
import {
  AIError, validateReference, validateScore, validateTurn,
  type ReferenceInput, type ReferenceResponse, type ScoreInput, type ScoreResponse, type TurnInput, type TurnResponse,
} from '../../src/core/interviewAI';
import { countWords } from '../../src/core/text';
import type { InterviewAI } from './ai';

const BANK: [string, string][] = [
  ['Regression testing khác retest ở điểm nào?', 'regression testing'],
  ['Bạn áp dụng boundary value analysis thế nào?', 'boundary value analysis'],
  ['Một bug report tốt cần có những gì?', 'bug report'],
  ['INNER JOIN khác LEFT JOIN thế nào?', 'SQL'],
  ['Khi test một API, bạn kiểm tra những gì ngoài status code?', 'API testing'],
  ['Bạn ưu tiên test case thế nào khi thiếu thời gian?', 'test prioritization'],
];

function delay(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(new AIError('cancelled'));
    const t = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(t);
      reject(new AIError('cancelled'));
    }, { once: true });
  });
}

export function createMockAI(scenario = 'normal', latencyMs = 120): InterviewAI {
  let turnCalls = 0;
  let scoreCalls = 0;
  let refCalls = 0;
  const failOnce = (name: string, call: number, at: number) => scenario === name && call === at;
  return {
    async nextTurn(input: TurnInput, signal: AbortSignal): Promise<TurnResponse> {
      turnCalls++;
      await delay(latencyMs, signal);
      if (scenario === 'not_granted') throw new AIError('not_granted', 'Người dùng chưa cho phép.');
      if (failOnce('rate_limited_once', turnCalls, 2)) throw new AIError('rate_limited', 'Hết lượt.');
      if (failOnce('upstream_error_once', turnCalls, 2)) throw new AIError('upstream_error', 'Lỗi máy chủ.');
      if (failOnce('refused_once', turnCalls, 2)) throw new AIError('refused', 'Từ chối.');
      if (failOnce('invalid_json_once', turnCalls, 2)) return validateTurn({ action: 'finish', message: 'Sai luật' }, input.allowedActions);
      const lastAnswer = [...input.history].reverse().find((t) => t.speaker === 'candidate')?.text ?? '';
      const allowed = input.allowedActions;
      let raw: TurnResponse;
      if (allowed.includes('follow_up') && lastAnswer && countWords(lastAnswer) < 6) {
        raw = { action: 'follow_up', message: 'Bạn có thể nói cụ thể hơn, kèm một ví dụ thật không?' };
      } else if (allowed.includes('next_question')) {
        const asked = input.history.filter((t) => t.speaker === 'interviewer').length;
        const [question, kw] = BANK[asked % BANK.length]!;
        const greet = input.history.length === 0 ? 'Chào bạn, mình là người phỏng vấn hôm nay. ' : '';
        raw = { action: 'next_question', message: `${greet}${question}`, question, keywords: [input.targetKeyword || kw] };
      } else {
        raw = { action: 'finish', message: 'Cảm ơn bạn đã tham gia buổi phỏng vấn.' };
      }
      return validateTurn(raw, allowed);
    },
    async score(input: ScoreInput, signal: AbortSignal): Promise<ScoreResponse> {
      scoreCalls++;
      await delay(latencyMs, signal);
      const nos = input.questions.map((q) => q.no);
      if (failOnce('score_invalid_once', scoreCalls, 1)) return validateScore({ results: [] }, nos);
      return validateScore({
        results: input.questions.map((q) => {
          const words = q.dialogue.filter((t) => t.speaker === 'candidate').reduce((n, t) => n + countWords(t.text), 0);
          const v = words >= 15 ? 4 : 2;
          return { no: q.no, scores: { knowledge: v, depth: v, clarity: 3, relevance: 4, confidence: v }, toReview: v < 3 ? 'Nêu thêm ví dụ thật và lý do.' : '', referenceAnswer: v < 3 ? 'Đáp án mẫu do AI giả soạn.' : '' };
        }),
        strengths: [{ no: nos[0]!, text: 'Trả lời đúng trọng tâm' }],
        weaknesses: nos.length > 1 ? [{ no: nos[1]!, text: 'Còn thiếu ví dụ' }] : [],
      }, nos);
    },
    async referenceAnswers(input: ReferenceInput, signal: AbortSignal): Promise<ReferenceResponse> {
      refCalls++;
      await delay(latencyMs, signal);
      if (failOnce('ref_failed_once', refCalls, 1)) throw new AIError('upstream_error', 'Lỗi máy chủ.');
      const nos = input.questions.map((q) => q.no);
      return validateReference({ results: input.questions.map((q) => ({ no: q.no, referenceAnswer: `Đáp án mẫu cho câu ${q.no} do AI giả soạn.` })) }, nos);
    },
  };
}
