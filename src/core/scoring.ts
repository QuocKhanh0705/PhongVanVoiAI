// Chuyển từ reference/core.mjs, giữ nguyên hành vi.
import type { QuestionStatus, Scores } from './schemas';

export const WEIGHTS = { knowledge: 35, depth: 20, clarity: 20, relevance: 15, confidence: 10 } as const;
export type Criterion = keyof typeof WEIGHTS;
export const CRITERIA = Object.keys(WEIGHTS) as Criterion[];
export const WEAK_THRESHOLD = 60;
export const URGENT_THRESHOLD = 40;
export const RECENT_ANSWERS = 3;
export const SCHEMA_MAJOR = 1;

export const CRITERION_LABELS: Record<Criterion, string> = {
  knowledge: 'Kiến thức',
  depth: 'Chiều sâu',
  clarity: 'Rõ ràng',
  relevance: 'Đúng trọng tâm',
  confidence: 'Tự tin (qua cách viết)',
};

/** Điểm một câu, 0-100. Dùng trọng số nguyên để tránh sai số dấu phẩy động. */
export function questionScore(status: QuestionStatus | string, scores: Scores | null | undefined): number {
  if (status === 'skipped' || !scores) return 0;
  const total = CRITERIA.reduce((sum, k) => sum + scores[k] * WEIGHTS[k], 0);
  return Math.round(total / 5);
}

/** Điểm phiên = trung bình điểm các câu chính, tính cả câu bỏ qua. */
export function sessionScore(questions: readonly { score: number }[]): number {
  if (questions.length === 0) return 0;
  return Math.round(questions.reduce((s, q) => s + q.score, 0) / questions.length);
}

export type KeywordLevel = 'urgent' | 'weak' | 'ok';

export function levelOf(score: number): KeywordLevel {
  return score < URGENT_THRESHOLD ? 'urgent' : score < WEAK_THRESHOLD ? 'weak' : 'ok';
}
