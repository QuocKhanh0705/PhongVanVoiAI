// Kho chuyện STAR (R-03): form, tìm kiếm, lưu, sao lưu.
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { buildStoryIndex, filterStories } from '../../src/core/search';
import { storyFormSchema, type Keyword, type Story } from '../../src/core/schemas';
import { AppDB } from '../../src/db/db';
import { Repo } from '../../src/db/repo';
import { exportBackup, importBackup, parseBackup } from '../../src/db/backup';

const kw = (id: string, name: string, aliases: string[] = []): Keyword =>
  ({ id, name, normalized: name.toLowerCase(), aliases, aliasesNormalized: aliases.map((a) => a.toLowerCase()), createdAt: '' } as unknown as Keyword);
const story = (over: Partial<Story>): Story => ({
  id: 's1', title: 'Tìm ra lỗi thanh toán trước ngày phát hành', situation: 'Còn 2 ngày phát hành.', task: 'Tôi phụ trách kiểm thử thanh toán.',
  action: 'Viết lại bộ ca kiểm thử hồi quy cho luồng thanh toán.', result: 'Bắt được 3 lỗi nghiêm trọng.', keywordIds: ['k1'], updatedAt: '2027-01-01T10:00:00+07:00', ...over,
});

describe('form chuyện STAR', () => {
  it('bắt buộc tiêu đề và bốn phần STAR, keyword không bắt buộc, tối đa 8', () => {
    const ok = { title: 'Chuyện thật', keywords: [], situation: 'S', task: 'T', action: 'A', result: 'R' };
    expect(storyFormSchema.safeParse(ok).success).toBe(true);
    const bad = storyFormSchema.safeParse({ ...ok, title: ' a ', action: '  ', keywords: Array.from({ length: 9 }, (_, i) => `k${i}`) });
    expect(bad.success).toBe(false);
    const msgs = bad.error!.issues.map((i) => `${String(i.path[0])}: ${i.message}`);
    expect(msgs).toEqual(expect.arrayContaining(['title: Tiêu đề cần ít nhất 3 ký tự.', 'action: Hãy kể bạn đã làm gì.', 'keywords: Tối đa 8 keyword.']));
  });
});

describe('tìm chuyện', () => {
  const keywords = [kw('k1', 'regression testing', ['kiểm thử hồi quy']), kw('k2', 'SQL')];
  const stories = [story({}), story({ id: 's2', title: 'Tối ưu truy vấn chậm', situation: 'Báo cáo chạy 5 phút.', task: 'Sửa truy vấn.', action: 'Thêm chỉ mục.', result: 'Còn 3 giây.', keywordIds: ['k2'], updatedAt: '2027-02-01T10:00:00+07:00' })];
  const index = buildStoryIndex(stories, keywords);
  it.each([
    ['thanh toan', ['s1']], // không dấu, khớp tiêu đề và phần STAR
    ['kiem thu hoi quy', ['s1']], // tên đồng nghĩa của keyword
    ['sql', ['s2']],
    ['chi muc', ['s2']], // phần Action
    ['', ['s2', 's1']], // rỗng: tất cả, mới sửa trước
    ['khong co', []],
  ])('"%s"', (q, ids) => {
    expect(filterStories(index, q).map((s) => s.id)).toEqual(ids);
  });
});

describe('lưu và sao lưu', () => {
  const makeRepo = () => new Repo(new AppDB(`stories-${Math.random()}`), () => new Date('2027-01-05T10:00:00+07:00'));

  it('lưu chuyện kèm keyword dùng chung với ghi chú; sửa giữ id; xóa rồi hoàn tác', async () => {
    const repo = makeRepo();
    const s = await repo.saveStory({ title: 'Chuyện A', situation: 'S', task: 'T', action: 'A', result: 'R', keywords: ['Regression Testing'] });
    expect((await repo.listKeywords()).map((k) => k.name)).toEqual(['Regression Testing']);
    const s2 = await repo.saveStory({ id: s.id, title: 'Chuyện A sửa', situation: 'S', task: 'T', action: 'A', result: 'R', keywords: ['regression testing'] });
    expect(s2.keywordIds).toEqual(s.keywordIds);
    expect((await repo.listStories()).map((x) => x.title)).toEqual(['Chuyện A sửa']);
    const deleted = await repo.deleteStory(s.id);
    expect(await repo.listStories()).toEqual([]);
    await repo.restoreStory(deleted);
    expect((await repo.listStories()).length).toBe(1);
    // Keyword đang được chuyện dùng thì không bị dọn
    expect((await repo.unusedKeywords()).length).toBe(0);
  });

  it('chuyện có trong file sao lưu và nhập lại được; file bản 1 không có stories vẫn nhập được', async () => {
    const repo = makeRepo();
    await repo.saveStory({ title: 'Chuyện B', situation: 'S', task: 'T', action: 'A', result: 'R', keywords: ['SQL'] });
    const file = JSON.stringify(await exportBackup(repo));
    const parsed = JSON.parse(file) as { stories: Story[] };
    expect(parsed.stories.map((x) => x.title)).toEqual(['Chuyện B']);

    const other = makeRepo();
    await importBackup(other, file, 'keep');
    const got = await other.listStories();
    expect(got.map((x) => x.title)).toEqual(['Chuyện B']);
    const kwName = (await other.listKeywords()).find((k) => k.id === got[0]!.keywordIds[0])?.name;
    expect(kwName).toBe('SQL');

    const { stories: _s, ...v1 } = JSON.parse(file) as Record<string, unknown>;
    expect(() => parseBackup(JSON.stringify(v1))).not.toThrow();
    const third = makeRepo();
    await importBackup(third, JSON.stringify(v1), 'keep');
    expect(await third.listStories()).toEqual([]);
  });
});
