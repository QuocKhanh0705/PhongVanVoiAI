// Số liệu Dashboard (B3-04 đến B3-10). Mọi số do máy tính từ dữ liệu phiên.
import { CRITERIA, type Criterion } from './scoring';
import { keywordScores, type KeywordScore } from './keywordScores';
import { findKeyword, normalizeKeyword, type KeywordLike } from './keywords';
import type { StoredSession } from './schemas';

export type RangeFilter = '30' | '90' | 'all';
export interface DashboardFilter {
  role: string;
  level: string;
  range: RangeFilter;
}
export const DEFAULT_DASHBOARD_FILTER: DashboardFilter = { role: '', level: '', range: 'all' };

type SessionLike = Pick<StoredSession, 'sessionId' | 'date' | 'data'>;

const time = (s: SessionLike) => Date.parse(s.date.length === 10 ? `${s.date}T12:00:00` : s.date);

export function filterSessions<S extends SessionLike>(sessions: readonly S[], f: DashboardFilter, now: Date): S[] {
  const since = f.range === 'all' ? -Infinity : now.getTime() - Number(f.range) * 86_400_000;
  return sessions
    .filter((s) => (!f.role || normalizeKeyword(s.data.role) === normalizeKeyword(f.role)) && (!f.level || s.data.level === f.level) && time(s) >= since)
    .sort((a, b) => time(a) - time(b));
}

export interface Overview {
  count: number;
  latest: number | null;
  /** Chênh lệch với phiên trước, null khi chưa có phiên trước. */
  delta: number | null;
}

/** sessions đã xếp từ cũ tới mới. */
export function overview(sessions: readonly SessionLike[]): Overview {
  const n = sessions.length;
  const latest = n ? sessions[n - 1]!.data.overallScore : null;
  const prev = n > 1 ? sessions[n - 2]!.data.overallScore : null;
  return { count: n, latest, delta: latest !== null && prev !== null ? latest - prev : null };
}

export type CriteriaAvg = Record<Criterion, number> | null;

/** Trung bình 5 tiêu chí trên các câu đã trả lời. */
export function criteriaAverage(sessions: readonly SessionLike[]): CriteriaAvg {
  const answered = sessions.flatMap((s) => s.data.questions.filter((q) => q.status === 'answered' && q.scores));
  if (!answered.length) return null;
  const out = {} as Record<Criterion, number>;
  for (const k of CRITERIA) out[k] = Math.round((answered.reduce((s, q) => s + q.scores![k], 0) / answered.length) * 10) / 10;
  return out;
}

/** Radar: phiên gần nhất so với trung bình các phiên trước. */
export function radar(sessions: readonly SessionLike[]): { latest: CriteriaAvg; previous: CriteriaAvg } {
  const n = sessions.length;
  return { latest: n ? criteriaAverage(sessions.slice(-1)) : null, previous: n > 1 ? criteriaAverage(sessions.slice(0, -1)) : null };
}

export function trend(sessions: readonly SessionLike[]): { date: string; score: number; id: string }[] {
  return sessions.map((s) => ({ date: s.date, score: s.data.overallScore, id: s.sessionId }));
}

export interface AnswerStyle {
  words: number | null;
  seconds: number | null;
  hedges: number | null;
}

/** Cách trả lời: bỏ qua null, không có dữ liệu thì null (hiện "-"). */
export function answerStyle(sessions: readonly SessionLike[]): AnswerStyle {
  const answered = sessions.flatMap((s) => s.data.questions.filter((q) => q.status === 'answered'));
  const avg = (f: 'wordCount' | 'responseSeconds' | 'hedgeCount') => {
    const v = answered.map((q) => q[f]).filter((x): x is number => typeof x === 'number');
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
  };
  return { words: avg('wordCount'), seconds: avg('responseSeconds'), hedges: avg('hedgeCount') };
}

export interface WeakKeyword extends KeywordScore {
  /** Câu hỏi gần nhất có keyword này, để điền sẵn khi tạo ghi chú. */
  question: string;
}

export function weakKeywords(sessions: readonly SessionLike[], keywords: readonly KeywordLike[] = []): WeakKeyword[] {
  const scores = keywordScores(sessions, keywords).filter((k) => k.level !== 'ok');
  const newestFirst = [...sessions].reverse();
  return scores.map((k) => {
    const key = normalizeKeyword(k.name);
    let question = '';
    for (const s of newestFirst) {
      const q = [...s.data.questions].sort((a, b) => b.no - a.no).find((q) =>
        q.keywords.some((x) => normalizeKeyword(findKeyword(x, keywords)?.name ?? x) === key));
      if (q) {
        question = q.question;
        break;
      }
    }
    return { ...k, question };
  });
}
