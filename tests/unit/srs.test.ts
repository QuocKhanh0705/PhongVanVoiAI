// Lịch ôn thẻ: mỗi dòng của bảng trong docs/02-du-lieu.md mục 6, cộng qua nửa đêm và đổi múi giờ.
import { afterEach, describe, expect, it } from 'vitest';
import { addDays, toLocalDate } from '../../src/core/dates';
import { dueCards, forget, isDue, manualMastery, nextReviewText, remember } from '../../src/core/srs';

const T = '2026-12-22';

describe('bảng lịch ôn', () => {
  it('Tạo ghi chú: bước 0, hạn hôm nay, new', () => {
    expect(manualMastery('new', T)).toEqual({ srsStep: 0, dueDate: T, mastery: 'new' });
  });
  it.each([
    [0, '2026-12-23'],
    [1, '2026-12-25'],
    [2, '2026-12-29'],
    [3, '2027-01-05'],
  ])('Nhớ khi bước %i: cộng 1, hạn %s, learning', (step, due) => {
    expect(remember(step, T)).toEqual({ srsStep: step + 1, dueDate: due, mastery: 'learning' });
  });
  it('Nhớ khi bước 4: giữ 4, không còn hạn, mastered', () => {
    expect(remember(4, T)).toEqual({ srsStep: 4, dueDate: null, mastery: 'mastered' });
  });
  it('Quên: bước 0, hạn ngày mai, new', () => {
    expect(forget(T)).toEqual({ srsStep: 0, dueDate: '2026-12-23', mastery: 'new' });
  });
  it('Tự chọn Đã nắm: bước 4, không còn hạn, mastered', () => {
    expect(manualMastery('mastered', T)).toEqual({ srsStep: 4, dueDate: null, mastery: 'mastered' });
  });
  it('Tự chọn Đang ôn: bước 1, hạn ngày mai, learning', () => {
    expect(manualMastery('learning', T)).toEqual({ srsStep: 1, dueDate: '2026-12-23', mastery: 'learning' });
  });
  it('Tự chọn Chưa nhớ: bước 0, hạn hôm nay, new', () => {
    expect(manualMastery('new', T)).toEqual({ srsStep: 0, dueDate: T, mastery: 'new' });
  });
  it('Nhớ liên tiếp từ bước 0 tới khi nắm: 1, 3, 7, 14 ngày rồi mastered', () => {
    let s = manualMastery('new', T);
    let day = T;
    const gaps: number[] = [];
    while (s.dueDate !== null) {
      const next = remember(s.srsStep, day);
      if (next.dueDate) gaps.push(Math.round((Date.parse(next.dueDate) - Date.parse(day)) / 86_400_000));
      day = next.dueDate ?? day;
      s = next;
    }
    expect(gaps).toEqual([1, 3, 7, 14]);
    expect(s.mastery).toBe('mastered');
  });
});

describe('thẻ đến hạn', () => {
  const n = (id: string, dueDate: string | null, createdAt = '2026-01-01') => ({ id, dueDate, createdAt });
  it('gồm thẻ hạn hôm nay và quá hạn, bỏ thẻ chưa đến hạn và thẻ đã nắm; hạn cũ trước', () => {
    const list = [n('a', '2026-12-23'), n('b', T, '2026-02-01'), n('c', null), n('d', '2026-12-01'), n('e', T, '2026-01-15')];
    expect(dueCards(list, T).map((x) => x.id)).toEqual(['d', 'e', 'b']);
  });
  it('câu báo lần ôn sau', () => {
    expect(nextReviewText(forget(T), T)).toBe('Ôn lại ngày mai.');
    expect(nextReviewText(remember(2, T), T)).toBe('Ôn lại sau 7 ngày.');
    expect(nextReviewText(remember(4, T), T)).toBe('Đã nắm. Thẻ không còn trong lịch ôn.');
  });
});

describe('ngày địa phương', () => {
  const tz = process.env.TZ;
  afterEach(() => {
    process.env.TZ = tz;
  });

  it('qua nửa đêm: 23:59 còn là hôm nay, 00:01 đã là ngày mới và thẻ hạn ngày mai đến hạn', () => {
    process.env.TZ = 'Asia/Ho_Chi_Minh';
    const before = toLocalDate(new Date('2026-12-22T16:59:00Z')); // 23:59 giờ VN
    const after = toLocalDate(new Date('2026-12-22T17:01:00Z')); // 00:01 ngày 23
    expect(before).toBe('2026-12-22');
    expect(after).toBe('2026-12-23');
    const s = forget(before);
    expect(isDue(s.dueDate, before)).toBe(false);
    expect(isDue(s.dueDate, after)).toBe(true);
  });

  it('đổi múi giờ: hạn lưu bằng ngày lịch nên không lệch; "hôm nay" theo nơi đang ở', () => {
    process.env.TZ = 'Asia/Ho_Chi_Minh';
    const s = remember(0, toLocalDate(new Date('2026-12-22T03:00:00Z'))); // 10:00 ngày 22 ở VN
    expect(s.dueDate).toBe('2026-12-23');
    process.env.TZ = 'America/Los_Angeles';
    // Bay sang Mỹ: 2026-12-23T03:00Z là 19:00 ngày 22 ở Los Angeles, chưa đến hạn.
    expect(isDue(s.dueDate, toLocalDate(new Date('2026-12-23T03:00:00Z')))).toBe(false);
    // 08:00 ngày 23 ở Los Angeles: đến hạn.
    expect(isDue(s.dueDate, toLocalDate(new Date('2026-12-23T16:00:00Z')))).toBe(true);
  });

  it('qua ngày đổi giờ mùa hè vẫn cộng đúng số ngày lịch', () => {
    process.env.TZ = 'America/New_York';
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
    expect(addDays('2026-03-07', 3)).toBe('2026-03-10');
    expect(addDays('2026-10-31', 7)).toBe('2026-11-07');
    expect(remember(1, '2026-03-06')).toMatchObject({ dueDate: '2026-03-09' });
    expect(toLocalDate(new Date('2026-03-08T07:30:00Z'))).toBe('2026-03-08'); // 03:30 sau khi đổi giờ
  });
});
