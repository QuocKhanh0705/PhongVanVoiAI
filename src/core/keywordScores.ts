// Điểm theo keyword. Chuyển từ reference/core.mjs, giữ nguyên hành vi.
import { findKeyword, normalizeKeyword, type KeywordLike } from './keywords';
import { RECENT_ANSWERS, levelOf, type KeywordLevel } from './scoring';

export interface KeywordScoreInput {
  date: string;
  data: { questions: readonly { no: number; score: number; keywords: readonly string[]; toReview?: string | undefined }[] };
}

export interface KeywordScore {
  name: string;
  score: number;
  level: KeywordLevel;
  answers: number;
  toReview: string;
}

/**
 * Điểm theo keyword, yếu nhất đứng đầu.
 * keywords là danh sách keyword của người dùng, dùng để quy đổi tên đồng nghĩa.
 */
export function keywordScores(sessions: readonly KeywordScoreInput[], keywords: readonly KeywordLike[] = []): KeywordScore[] {
  const groups = new Map<string, { name: string; scores: number[]; toReview: string }>();
  const newestFirst = [...sessions].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  for (const s of newestFirst) {
    for (const q of [...s.data.questions].sort((a, b) => b.no - a.no)) {
      const names = new Map(
        q.keywords.map((k) => {
          const name = findKeyword(k, keywords)?.name ?? k;
          return [normalizeKeyword(name), name] as const;
        }),
      );
      for (const [id, name] of names) {
        const g = groups.get(id) ?? { name, scores: [], toReview: '' };
        if (g.scores.length < RECENT_ANSWERS) g.scores.push(q.score);
        g.toReview ||= q.toReview ?? '';
        groups.set(id, g);
      }
    }
  }
  return [...groups.values()]
    .map(({ name, scores, toReview }) => {
      const score = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
      return { name, score, level: levelOf(score), answers: scores.length, toReview };
    })
    .sort((a, b) => a.score - b.score || a.name.localeCompare(b.name, 'vi'));
}
