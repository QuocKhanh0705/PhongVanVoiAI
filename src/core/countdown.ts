// Chia keyword chưa nắm theo ngày phỏng vấn (docs/02-du-lieu.md mục 7, B2-09, R-02).
import { diffDays } from './dates';
import { keywordScores, type KeywordScoreInput } from './keywordScores';
import { normalizeKeyword } from './keywords';
import type { Job, Keyword, Note } from './schemas';

export interface PlanKeyword {
  keywordId: string;
  name: string;
  importance: 'must' | 'nice';
  /** Điểm keyword từ các phiên, null nếu chưa được hỏi (xếp như 0). */
  score: number | null;
}

export interface StudyPlan {
  interviewDate: string;
  daysLeft: number;
  passed: boolean;
  studyDays: number;
  perDay: number;
  /** Keyword chưa có ghi chú "Đã nắm", theo thứ tự học. */
  queue: PlanKeyword[];
  /** Phần đầu của queue: việc hôm nay. */
  today: PlanKeyword[];
}

export function studyPlan(
  job: Pick<Job, 'interviewDate' | 'keywords'>,
  keywords: readonly Keyword[],
  notes: readonly Pick<Note, 'keywordIds' | 'mastery'>[],
  sessions: readonly KeywordScoreInput[],
  today: string,
): StudyPlan | null {
  if (!job.interviewDate) return null;
  const daysLeft = diffDays(today, job.interviewDate);
  const byId = new Map(keywords.map((k) => [k.id, k]));
  const mastered = new Set(notes.filter((n) => n.mastery === 'mastered').flatMap((n) => n.keywordIds));
  const scores = new Map(keywordScores(sessions, keywords).map((s) => [normalizeKeyword(s.name), s.score]));
  const queue: PlanKeyword[] = [];
  for (const jk of job.keywords) {
    const k = byId.get(jk.keywordId);
    if (!k || mastered.has(k.id)) continue;
    queue.push({ keywordId: k.id, name: k.name, importance: jk.importance, score: scores.get(k.normalized) ?? null });
  }
  queue.sort((a, b) =>
    (a.importance === b.importance ? 0 : a.importance === 'must' ? -1 : 1)
    || (a.score ?? 0) - (b.score ?? 0)
    || a.name.localeCompare(b.name, 'vi'));
  const passed = daysLeft < 0;
  const studyDays = Math.max(1, daysLeft - 1);
  const perDay = queue.length ? Math.ceil(queue.length / studyDays) : 0;
  return { interviewDate: job.interviewDate, daysLeft, passed, studyDays, perDay, queue, today: passed ? [] : queue.slice(0, perDay) };
}

/** Câu đếm ngược ngắn. */
export function countdownText(daysLeft: number): string {
  if (daysLeft < 0) return 'Đã qua ngày phỏng vấn';
  if (daysLeft === 0) return 'Hôm nay phỏng vấn';
  if (daysLeft === 1) return 'Ngày mai phỏng vấn';
  return `Còn ${daysLeft} ngày`;
}
