// Máy trạng thái của phòng phỏng vấn (docs/04-phan-a.md, mục 3). Reducer thuần: không DOM, không AI.
// setup -> asking -> waiting_answer -> asking -> ... -> scoring -> report
// asking hoặc scoring lỗi -> error (giữ nguyên dữ liệu) -> Thử lại quay về bước vừa lỗi
import { countHedges, countWords, slugify } from './text';
import { questionScore, sessionScore, WEAK_THRESHOLD } from './scoring';
import { normalizeKeyword } from './keywords';
import type { Scores, SessionData, TranscriptEntry } from './schemas';
import type { InterviewSetup } from './interviewSetup';
import type { ReferenceInput, ReferenceResponse, ScoreInput, ScoreResponse, TurnAction, TurnInput, TurnResponse } from './interviewAI';

export const MAX_FOLLOW_UPS = 2;
export const SCORE_BATCH = 5;
export const KEYWORD_SHARE = 0.7;

export type Phase = 'setup' | 'asking' | 'waiting_answer' | 'scoring' | 'report' | 'error';

export interface MainQuestion {
  no: number;
  question: string;
  keywords: string[];
  status: 'pending' | 'answered' | 'skipped';
  followUps: number;
  /** Vừa bỏ qua (câu chính hoặc câu phụ): không hỏi sâu thêm. */
  skippedLast: boolean;
  answers: string[];
  seconds: number;
  dialogue: TranscriptEntry[];
  /** Vị trí trong transcript nơi câu này bắt đầu. */
  transcriptStart: number;
}

export interface ScoredItem {
  scores: Scores;
  toReview: string;
  referenceAnswer: string;
}

export interface MachineState {
  phase: Phase;
  setup: InterviewSetup | null;
  startedAt: string | null;
  endedAt: string | null;
  endReason: 'completed' | 'user_stopped';
  transcript: TranscriptEntry[];
  questions: MainQuestion[];
  scoring: {
    batches: number[][];
    results: Record<number, ScoredItem>;
    strengths: { no: number; text: string }[];
    weaknesses: { no: number; text: string }[];
    /** Bản 2: đáp án tham khảo soạn riêng cho câu dưới 60 điểm mà lượt chấm chưa có (A-11). */
    refs?: { batches: number[][]; results: Record<number, string> };
  };
  error: { code: string; message: string; retry: 'asking' | 'scoring' } | null;
  session: SessionData | null;
  /** Bản 2: lưu đáp án tham khảo cho câu dưới 60 điểm. */
  keepReferenceAnswers: boolean;
}

export type MachineEvent =
  | { type: 'START'; setup: InterviewSetup; now: string; keepReferenceAnswers?: boolean }
  | { type: 'TURN'; response: TurnResponse; now: string }
  | { type: 'ANSWER'; text: string; seconds: number; now: string }
  | { type: 'SKIP'; now: string }
  | { type: 'STOP'; now: string }
  | { type: 'FAIL'; code: string; message: string }
  | { type: 'RETRY' }
  | { type: 'SCORED'; batch: number[]; response: ScoreResponse; now: string }
  | { type: 'REFS'; batch: number[]; response: ReferenceResponse }
  /** Bỏ bước soạn đáp án tham khảo (khi gọi lỗi), ra báo cáo luôn. */
  | { type: 'SKIP_REFS' }
  /** Lấy lại câu trả lời vừa gửi để sửa (khi AI từ chối xử lý). */
  | { type: 'EDIT_LAST_ANSWER' }
  | { type: 'RESET' };

export function initialState(setup: InterviewSetup | null = null): MachineState {
  return {
    phase: 'setup', setup, startedAt: null, endedAt: null, endReason: 'completed', transcript: [], questions: [],
    scoring: { batches: [], results: {}, strengths: [], weaknesses: [] }, error: null, session: null, keepReferenceAnswers: false,
  };
}

export const SKIP_TEXT = '(Bỏ qua)';

const current = (s: MachineState) => s.questions[s.questions.length - 1];

/** Số câu chính đầu tiên phải hỏi theo keyword ưu tiên: ceil(0,7 × số câu). */
export function keywordQuota(total: number): number {
  return Math.ceil(KEYWORD_SHARE * total - 1e-9);
}

/** Keyword nên hỏi cho câu chính số no (từ 1). Hết danh sách thì quay vòng; sau hạn mức thì rỗng. */
export function targetKeywordFor(no: number, setup: InterviewSetup): string {
  if (!setup.keywords.length || no > keywordQuota(setup.totalQuestions)) return '';
  return setup.keywords[(no - 1) % setup.keywords.length]!;
}

/** Hành động AI được phép ở lượt sắp gọi. App quyết định, AI chỉ chọn trong danh sách. */
export function allowedActions(s: MachineState): TurnAction[] {
  const total = s.setup?.totalQuestions ?? 0;
  const cur = current(s);
  if (!cur) return ['next_question'];
  const limit = cur.followUps >= MAX_FOLLOW_UPS || cur.skippedLast;
  if (cur.no >= total) return limit ? [] : ['follow_up', 'finish'];
  return limit ? ['next_question'] : ['follow_up', 'next_question'];
}

export function turnInput(s: MachineState): TurnInput {
  const setup = s.setup!;
  const cur = current(s);
  const nextNo = (cur?.no ?? 0) + 1;
  return {
    setup,
    questionNo: cur?.no ?? 1,
    followUpCount: cur?.followUps ?? 0,
    allowedActions: allowedActions(s),
    targetKeyword: targetKeywordFor(nextNo, setup),
    askedKeywords: [...new Set(s.questions.flatMap((q) => q.keywords))],
    history: s.transcript.map((t) => ({ speaker: t.speaker, text: t.text })),
  };
}

/** Nhóm câu tiếp theo cần chấm, hoặc null khi đã chấm hết. */
export function nextScoreBatch(s: MachineState): number[] | null {
  return s.scoring.batches.find((b) => b.some((no) => !s.scoring.results[no])) ?? null;
}

/** Nhóm câu tiếp theo cần soạn đáp án tham khảo, sau khi đã chấm xong. */
export function nextRefBatch(s: MachineState): number[] | null {
  const refs = s.scoring.refs;
  if (!refs || nextScoreBatch(s)) return null;
  return refs.batches.find((b) => b.some((no) => !(no in refs.results))) ?? null;
}

export function refInput(s: MachineState, batch: readonly number[]): ReferenceInput {
  return { setup: s.setup!, questions: s.questions.filter((q) => batch.includes(q.no)).map((q) => ({ no: q.no, question: q.question })) };
}

/** Câu dưới 60 điểm chưa có đáp án tham khảo: câu bỏ qua, và câu đã chấm mà AI không soạn đáp án. */
function missingReferences(s: MachineState): number[] {
  return s.questions.filter((q) => {
    if (q.status === 'skipped') return true;
    if (q.status !== 'answered') return false;
    const r = s.scoring.results[q.no];
    return !!r && questionScore('answered', r.scores) < WEAK_THRESHOLD && !r.referenceAnswer.trim();
  }).map((q) => q.no);
}

/** Chấm xong mọi nhóm: soạn đáp án tham khảo còn thiếu (nếu bật), rồi ra báo cáo. */
function afterScores(s: MachineState): MachineState {
  if (nextScoreBatch(s)) return s;
  if (s.keepReferenceAnswers && !s.scoring.refs) {
    const need = missingReferences(s);
    if (need.length) {
      const batches: number[][] = [];
      for (let i = 0; i < need.length; i += SCORE_BATCH) batches.push(need.slice(i, i + SCORE_BATCH));
      return { ...s, phase: 'scoring', scoring: { ...s.scoring, refs: { batches, results: {} } } };
    }
  }
  return finalize(s);
}

export function scoreInput(s: MachineState, batch: readonly number[]): ScoreInput {
  return {
    setup: s.setup!,
    questions: s.questions.filter((q) => batch.includes(q.no)).map((q) => ({ no: q.no, question: q.question, dialogue: q.dialogue })),
  };
}

/** Câu hỏi đang hiện (chính hoặc phụ) để hiển thị "Câu 2/5". */
export function progress(s: MachineState): { no: number; total: number; followUp: boolean } {
  const cur = current(s);
  return { no: cur?.no ?? 0, total: s.setup?.totalQuestions ?? 0, followUp: (cur?.followUps ?? 0) > 0 };
}

function withCurrent(s: MachineState, f: (q: MainQuestion) => MainQuestion): MainQuestion[] {
  return s.questions.map((q, i) => (i === s.questions.length - 1 ? f(q) : q));
}

function startScoring(s: MachineState, reason: MachineState['endReason'], now: string): MachineState {
  const answered = s.questions.filter((q) => q.status === 'answered').map((q) => q.no);
  const batches: number[][] = [];
  for (let i = 0; i < answered.length; i += SCORE_BATCH) batches.push(answered.slice(i, i + SCORE_BATCH));
  const next: MachineState = {
    ...s, phase: 'scoring', endReason: reason, endedAt: now, error: null,
    scoring: { batches, results: {}, strengths: [], weaknesses: [] },
  };
  return afterScores(next);
}

/** Sau khi ứng viên trả lời hoặc bỏ qua: câu chính cuối mà hết lượt hỏi sâu thì chấm luôn, không gọi AI. */
function afterCandidate(s: MachineState, now: string): MachineState {
  const cur = current(s)!;
  const total = s.setup!.totalQuestions;
  if (cur.no >= total && (cur.followUps >= MAX_FOLLOW_UPS || cur.skippedLast)) return startScoring(s, 'completed', now);
  return { ...s, phase: 'asking', error: null };
}

export function finalize(s: MachineState): MachineState {
  const setup = s.setup!;
  const refs = s.scoring.refs?.results ?? {};
  const questions = s.questions.filter((q) => q.status !== 'pending').map((q) => {
    const text = q.answers.join('\n');
    if (q.status === 'skipped') {
      return {
        no: q.no, question: q.question, keywords: q.keywords, status: 'skipped' as const, scores: null, score: 0,
        wordCount: null, responseSeconds: null, hedgeCount: null, toReview: `Ôn lại: ${q.keywords.join(', ')}`,
        ...(s.keepReferenceAnswers && refs[q.no]?.trim() ? { referenceAnswer: refs[q.no]!.trim() } : {}),
      };
    }
    const r = s.scoring.results[q.no]!;
    const score = questionScore('answered', r.scores);
    const base = {
      no: q.no, question: q.question, keywords: q.keywords, status: 'answered' as const, scores: r.scores, score,
      wordCount: countWords(text), responseSeconds: Math.round(q.seconds), hedgeCount: countHedges(text), toReview: r.toReview.trim(),
    };
    const ref = r.referenceAnswer.trim() || refs[q.no]?.trim() || '';
    return s.keepReferenceAnswers && score < WEAK_THRESHOLD && ref ? { ...base, referenceAnswer: ref } : base;
  });
  const nos = new Set(questions.map((q) => q.no));
  const remark = (xs: { no: number; text: string }[]) =>
    xs.filter((x) => nos.has(x.no) && x.text.trim()).map((x) => `${x.text.trim().replace(/\s+/g, ' ')} (câu ${x.no})`);
  const startedAt = s.startedAt!;
  const session: SessionData = {
    schemaVersion: '1.0',
    sessionId: `${startedAt}-${slugify(setup.role)}`,
    industry: setup.industry.trim(),
    role: setup.role.trim(),
    level: setup.level,
    language: setup.language,
    aiTool: 'Claude',
    startedAt,
    endedAt: s.endedAt,
    endReason: s.endReason,
    plannedQuestions: setup.totalQuestions,
    overallScore: sessionScore(questions),
    strengths: remark(s.scoring.strengths),
    weaknesses: remark(s.scoring.weaknesses),
    questions,
  };
  return { ...s, phase: 'report', session, error: null };
}

export function reduce(s: MachineState, e: MachineEvent): MachineState {
  switch (e.type) {
    case 'START':
      return { ...initialState(e.setup), phase: 'asking', startedAt: e.now, keepReferenceAnswers: !!e.keepReferenceAnswers };

    case 'TURN': {
      if (s.phase !== 'asking') return s;
      const r = e.response;
      const entry: TranscriptEntry = { speaker: 'interviewer', text: r.message };
      if (r.action === 'next_question') {
        const no = s.questions.length + 1;
        const target = targetKeywordFor(no, s.setup!);
        let keywords = (r.keywords ?? []).slice(0, 3);
        // Có keyword ưu tiên thì keyword đầu tiên phải là nó (A-10).
        if (target) keywords = [target, ...keywords.filter((k) => normalizeKeyword(k) !== normalizeKeyword(target))].slice(0, 3);
        const q: MainQuestion = {
          no, question: r.question ?? r.message, keywords, status: 'pending', followUps: 0, skippedLast: false,
          answers: [], seconds: 0, dialogue: [entry], transcriptStart: s.transcript.length,
        };
        return { ...s, phase: 'waiting_answer', transcript: [...s.transcript, entry], questions: [...s.questions, q] };
      }
      if (r.action === 'follow_up') {
        return {
          ...s, phase: 'waiting_answer', transcript: [...s.transcript, entry],
          questions: withCurrent(s, (q) => ({ ...q, followUps: q.followUps + 1, dialogue: [...q.dialogue, entry] })),
        };
      }
      return startScoring({ ...s, transcript: [...s.transcript, entry] }, 'completed', e.now);
    }

    case 'ANSWER': {
      if (s.phase !== 'waiting_answer' || !current(s)) return s;
      const entry: TranscriptEntry = { speaker: 'candidate', text: e.text };
      const next = {
        ...s,
        transcript: [...s.transcript, entry],
        questions: withCurrent(s, (q) => ({
          ...q, status: q.status === 'skipped' ? 'skipped' as const : 'answered' as const, skippedLast: false,
          answers: [...q.answers, e.text], seconds: q.seconds + Math.max(0, e.seconds), dialogue: [...q.dialogue, entry],
        })),
      };
      return afterCandidate(next, e.now);
    }

    case 'SKIP': {
      if (s.phase !== 'waiting_answer' || !current(s)) return s;
      const entry: TranscriptEntry = { speaker: 'candidate', text: SKIP_TEXT };
      const next = {
        ...s,
        transcript: [...s.transcript, entry],
        questions: withCurrent(s, (q) => ({
          ...q,
          // Đã trả lời câu chính thì bỏ câu phụ vẫn là answered (A-05).
          status: q.status === 'answered' ? 'answered' as const : 'skipped' as const,
          skippedLast: true, dialogue: [...q.dialogue, entry],
        })),
      };
      return afterCandidate(next, e.now);
    }

    case 'STOP': {
      if (!['asking', 'waiting_answer', 'error'].includes(s.phase) || (s.phase === 'error' && s.error?.retry === 'scoring')) return s;
      const cur = current(s);
      let next = s;
      // Không tính câu chính đang hiện mà chưa trả lời (A-06).
      if (cur && cur.status === 'pending') {
        next = { ...s, questions: s.questions.slice(0, -1), transcript: s.transcript.slice(0, cur.transcriptStart) };
      }
      if (!next.questions.length) return initialState(s.setup);
      return startScoring(next, 'user_stopped', e.now);
    }

    case 'FAIL': {
      if (s.phase !== 'asking' && s.phase !== 'scoring') return s;
      return { ...s, phase: 'error', error: { code: e.code, message: e.message, retry: s.phase } };
    }

    case 'RETRY':
      if (s.phase !== 'error' || !s.error) return s;
      return { ...s, phase: s.error.retry, error: null };

    case 'SCORED': {
      if (s.phase !== 'scoring') return s;
      const results = { ...s.scoring.results };
      for (const r of e.response.results) {
        if (e.batch.includes(r.no)) results[r.no] = { scores: r.scores, toReview: r.toReview ?? '', referenceAnswer: r.referenceAnswer ?? '' };
      }
      const keep = (xs: { no: number; text: string }[]) => xs.filter((x) => e.batch.includes(x.no));
      const next: MachineState = {
        ...s,
        scoring: {
          ...s.scoring,
          results,
          strengths: [...s.scoring.strengths, ...keep(e.response.strengths ?? [])],
          weaknesses: [...s.scoring.weaknesses, ...keep(e.response.weaknesses ?? [])],
        },
      };
      return afterScores(next);
    }

    case 'REFS': {
      const refs = s.scoring.refs;
      if (s.phase !== 'scoring' || !refs) return s;
      const results = { ...refs.results };
      for (const r of e.response.results) if (e.batch.includes(r.no)) results[r.no] = r.referenceAnswer;
      const next: MachineState = { ...s, scoring: { ...s.scoring, refs: { ...refs, results } } };
      return nextRefBatch(next) ? next : finalize(next);
    }

    case 'SKIP_REFS':
      if (!s.scoring.refs || (s.phase !== 'scoring' && !(s.phase === 'error' && s.error?.retry === 'scoring'))) return s;
      return finalize(s);

    case 'EDIT_LAST_ANSWER': {
      const cur = current(s);
      const last = s.transcript[s.transcript.length - 1];
      if (s.phase !== 'error' || s.error?.retry !== 'asking' || !cur || last?.speaker !== 'candidate' || last.text === SKIP_TEXT || !cur.answers.length) return s;
      const answers = cur.answers.slice(0, -1);
      return {
        ...s, phase: 'waiting_answer', error: null, transcript: s.transcript.slice(0, -1),
        questions: withCurrent(s, (q) => ({
          ...q, answers, dialogue: q.dialogue.slice(0, -1),
          status: q.status === 'skipped' ? 'skipped' : answers.length ? 'answered' : 'pending',
        })),
      };
    }

    case 'RESET':
      return initialState(s.setup);
  }
}
