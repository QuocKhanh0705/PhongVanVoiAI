// Lịch ôn thẻ (docs/02-du-lieu.md, mục 6). Các bước cách nhau 1, 3, 7, 14 ngày, tính theo ngày địa phương.
import { addDays, diffDays } from './dates';
import type { Mastery } from './schemas';

export const SRS_INTERVALS = [1, 3, 7, 14] as const;
export const SRS_MAX_STEP = 4;

export interface SrsState {
  srsStep: number;
  dueDate: string | null;
  mastery: Mastery;
}

/** Người dùng tự chọn mức độ thuộc (cũng dùng khi tạo ghi chú). */
export function manualMastery(mastery: Mastery, today: string): SrsState {
  if (mastery === 'mastered') return { srsStep: SRS_MAX_STEP, dueDate: null, mastery };
  if (mastery === 'learning') return { srsStep: 1, dueDate: addDays(today, 1), mastery };
  return { srsStep: 0, dueDate: today, mastery: 'new' };
}

/** Bấm Nhớ khi ôn thẻ. */
export function remember(step: number, today: string): SrsState {
  if (step >= SRS_MAX_STEP) return { srsStep: SRS_MAX_STEP, dueDate: null, mastery: 'mastered' };
  const interval = SRS_INTERVALS[Math.max(0, step)] ?? 14;
  return { srsStep: Math.max(0, step) + 1, dueDate: addDays(today, interval), mastery: 'learning' };
}

/** Bấm Quên khi ôn thẻ. */
export function forget(today: string): SrsState {
  return { srsStep: 0, dueDate: addDays(today, 1), mastery: 'new' };
}

/** Thẻ đến hạn hôm nay hoặc trước đó. */
export function isDue(dueDate: string | null, today: string): boolean {
  return dueDate !== null && dueDate <= today;
}

/** Thẻ đến hạn, hạn cũ trước; cùng hạn thì ghi chú cũ trước. */
export function dueCards<T extends { dueDate: string | null; createdAt: string }>(notes: readonly T[], today: string): T[] {
  return notes
    .filter((n) => isDue(n.dueDate, today))
    .sort((a, b) => (a.dueDate! < b.dueDate! ? -1 : a.dueDate! > b.dueDate! ? 1 : a.createdAt.localeCompare(b.createdAt)));
}

/** Câu báo lần ôn tiếp theo sau khi bấm Nhớ hoặc Quên. */
export function nextReviewText(s: SrsState, today: string): string {
  if (s.dueDate === null) return 'Đã nắm. Thẻ không còn trong lịch ôn.';
  const days = diffDays(today, s.dueDate);
  return days <= 1 ? 'Ôn lại ngày mai.' : `Ôn lại sau ${days} ngày.`;
}
