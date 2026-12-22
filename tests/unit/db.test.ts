import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { AppDB } from '../../src/db/db';
import { KeywordConflictError, Repo } from '../../src/db/repo';
import { BackupError, countConflicts, exportBackup, importBackup, markBackedUp, parseBackup } from '../../src/db/backup';
import { parseSession, type NoteForm } from '../../src/core';
import { readFileSync } from 'node:fs';

let n = 0;
const dbs: AppDB[] = [];
function makeRepo(now = () => new Date('2026-12-22T10:00:00Z')) {
  const db = new AppDB(`test-${Date.now()}-${n++}`);
  dbs.push(db);
  return new Repo(db, now);
}
afterEach(async () => {
  for (const db of dbs.splice(0)) await db.delete();
});

const form = (over: Partial<NoteForm> = {}): NoteForm => ({
  keywords: ['regression testing'],
  question: 'Regression testing là gì?',
  answer: 'Chạy lại các test đã pass để chắc thay đổi không làm hỏng chức năng cũ.',
  industry: 'IT',
  role: 'Tester',
  difficulty: 'basic',
  mastery: 'new',
  ...over,
});

async function seed(repo: Repo) {
  await repo.createNote(form());
  await repo.createNote(form({ keywords: ['SQL', 'Truy vấn'], question: 'INNER JOIN khác LEFT JOIN?', mastery: 'mastered' }));
  const jd = JSON.parse(readFileSync(new URL('../../fixtures/jd-result.sample.json', import.meta.url), 'utf8'));
  await repo.createJob('Nội dung JD mẫu', { ...jd, keywords: jd.keywords.map((k: object) => ({ suggestions: [], importance: 'nice', ...k })) });
  const md = readFileSync(new URL('../../fixtures/interview_tester_2026-12-22_2030.md', import.meta.url), 'utf8');
  const p = parseSession(md);
  await repo.putSession({ sessionId: p.data.sessionId!, date: p.data.startedAt!, data: p.data, rawMarkdown: md, importedAt: repo.nowIso(), isSample: false });
  await repo.putSession({ sessionId: 'sample-1', date: p.data.startedAt!, data: p.data, rawMarkdown: md, importedAt: repo.nowIso(), isSample: true });
  await repo.saveStory({ title: 'Bug thanh toán', situation: 'S', task: 'T', action: 'A', result: 'R', keywords: ['SQL'] });
  await repo.updateSettings({ artifactUrl: 'https://claude.ai/artifact/x', theme: 'dark' });
}

async function snapshot(repo: Repo) {
  const db = repo.db;
  const sort = <T>(xs: T[], key: (x: T) => string) => [...xs].sort((a, b) => key(a).localeCompare(key(b)));
  return {
    keywords: sort(await db.keywords.toArray(), (k) => k.id),
    notes: sort(await db.notes.toArray(), (x) => x.id),
    jobs: sort(await db.jobs.toArray(), (x) => x.id),
    sessions: sort(await db.sessions.toArray(), (x) => x.sessionId),
    stories: sort(await db.stories.toArray(), (x) => x.id),
  };
}

describe('ghi chú và keyword', () => {
  it('tạo ghi chú kèm keyword mới, dùng lại keyword cũ theo tên chuẩn hóa', async () => {
    const repo = makeRepo();
    const a = await repo.createNote(form());
    const b = await repo.createNote(form({ keywords: ['  Regression   TESTING '] }));
    expect(b.keywordIds).toEqual(a.keywordIds);
    expect(await repo.db.keywords.count()).toBe(1);
    expect(a.srsStep).toBe(0);
    expect(a.dueDate).toBe('2026-12-22');
  });

  it('tạo ghi chú với mức Đã nắm áp dụng lịch tự chọn', async () => {
    const repo = makeRepo();
    const a = await repo.createNote(form({ mastery: 'mastered' }));
    expect([a.srsStep, a.dueDate, a.mastery]).toEqual([4, null, 'mastered']);
    const b = await repo.createNote(form({ mastery: 'learning' }));
    expect([b.srsStep, b.dueDate]).toEqual([1, '2026-12-23']);
  });

  it('một chuỗi chuẩn hóa chỉ thuộc một keyword', async () => {
    const repo = makeRepo();
    await repo.createNote(form());
    const n2 = await repo.createNote(form({ keywords: ['Kiểm thử hồi quy'] }));
    await expect(repo.setAliases(n2.keywordIds[0]!, ['regression testing'])).rejects.toBeInstanceOf(KeywordConflictError);
  });

  it('gộp keyword chuyển ghi chú, JD và câu chuyện', async () => {
    const repo = makeRepo();
    const a = await repo.createNote(form());
    const b = await repo.createNote(form({ keywords: ['Kiểm thử hồi quy'] }));
    const story = await repo.saveStory({ title: 't', situation: 's', task: 't', action: 'a', result: 'r', keywords: ['Kiểm thử hồi quy'] });
    const job = await repo.createJob('jd', { company: '', role: '', level: '', keywords: [
      { name: 'Kiểm thử hồi quy', importance: 'must', suggestions: [] },
      { name: 'regression testing', importance: 'nice', suggestions: [] },
    ] });
    expect(job.keywords).toHaveLength(2);
    const merged = await repo.mergeKeywords(b.keywordIds[0]!, a.keywordIds[0]!);
    expect(merged.aliases).toContain('Kiểm thử hồi quy');
    expect((await repo.db.notes.get(b.id))!.keywordIds).toEqual(a.keywordIds);
    expect((await repo.db.stories.get(story.id))!.keywordIds).toEqual(a.keywordIds);
    const j2 = (await repo.getJob(job.id))!;
    expect(j2.keywords).toEqual([{ keywordId: a.keywordIds[0], importance: 'must' }]);
    expect(await repo.db.keywords.count()).toBe(1);
  });

  it('xóa ghi chú không xóa keyword, khôi phục được', async () => {
    const repo = makeRepo();
    const a = await repo.createNote(form());
    const del = await repo.deleteNote(a.id);
    expect(await repo.db.notes.count()).toBe(0);
    expect(await repo.db.keywords.count()).toBe(1);
    expect((await repo.unusedKeywords()).map((k) => k.name)).toEqual(['regression testing']);
    await repo.restoreNote(del);
    expect(await repo.db.notes.get(a.id)).toEqual(a);
  });

  it('JD gộp keyword trùng sau chuẩn hóa, giữ must', async () => {
    const repo = makeRepo();
    const job = await repo.createJob('jd', { company: 'A', role: 'B', level: '', keywords: [
      { name: 'API testing', importance: 'nice', suggestions: [] },
      { name: 'api  Testing', importance: 'must', suggestions: [] },
    ] });
    expect(job.keywords).toHaveLength(1);
    expect(job.keywords[0]!.importance).toBe('must');
  });
});

describe('sao lưu (B1-06)', () => {
  it('xuất rồi nhập vào database trống cho dữ liệu y hệt, không kèm dữ liệu mẫu', async () => {
    const a = makeRepo();
    await seed(a);
    const backup = await exportBackup(a);
    expect(backup.sessions.every((s) => !s.isSample)).toBe(true);
    const b = makeRepo();
    const counts = await importBackup(b, JSON.stringify(backup), 'keep');
    expect(counts.notes.added).toBe(2);
    const sa = await snapshot(a);
    expect(await snapshot(b)).toEqual({ ...sa, sessions: sa.sessions.filter((s) => !s.isSample) });
    const set = await b.getSettings();
    expect([set.theme, set.artifactUrl]).toEqual(['system', 'https://claude.ai/artifact/x']);
  });

  it('file hỏng không làm thay đổi gì', async () => {
    const repo = makeRepo();
    await seed(repo);
    const before = await snapshot(repo);
    const good = await exportBackup(repo);
    await expect(importBackup(repo, '{không phải json', 'replace')).rejects.toBeInstanceOf(BackupError);
    await expect(importBackup(repo, JSON.stringify({ ...good, app: 'khac' }), 'replace')).rejects.toBeInstanceOf(BackupError);
    const badRef = { ...good, notes: [{ ...good.notes[0]!, keywordIds: ['khong-co'] }] };
    await expect(importBackup(repo, JSON.stringify(badRef), 'replace')).rejects.toBeInstanceOf(BackupError);
    const dupIds = { ...good, notes: [good.notes[0]!, good.notes[0]!] };
    await expect(importBackup(repo, JSON.stringify(dupIds), 'replace')).rejects.toBeInstanceOf(BackupError);
    // Qua kiểm tra nhưng hỏng giữa chừng (ghi câu chuyện lỗi): transaction phải hoàn lại cả phần đã ghi.
    const edited = structuredClone(good);
    edited.notes = edited.notes.map((x) => ({ ...x, id: x.id + '-moi' }));
    const broken = makeRepoWith(repo);
    broken.db.stories.add = (() => Promise.reject(new Error('boom'))) as never;
    broken.db.stories.put = (() => Promise.reject(new Error('boom'))) as never;
    await expect(importBackup(broken, JSON.stringify({ ...edited, stories: [{ ...edited.stories[0]!, id: 's-moi' }] }), 'replace')).rejects.toThrow();
    expect(await snapshot(repo)).toEqual(before);
  });

  it('ba cách xử lý trùng: giữ cũ, thay thế, giữ cả hai', async () => {
    const repo = makeRepo();
    await seed(repo);
    const backup = await exportBackup(repo);
    const edited = structuredClone(backup);
    edited.notes[0]!.answer = 'Đáp án đã sửa trong file sao lưu, đủ dài.';
    edited.stories[0]!.title = 'Tiêu đề mới';
    edited.jobs[0]!.company = 'Công ty mới';
    expect(await countConflicts(repo, edited)).toBeGreaterThan(0);

    const keep = await importBackup(repo, edited, 'keep');
    expect(keep.notes).toEqual({ added: 0, replaced: 0, skipped: 2 });
    expect((await repo.db.notes.get(edited.notes[0]!.id))!.answer).toBe(backup.notes[0]!.answer);

    const replace = await importBackup(repo, edited, 'replace');
    expect(replace.notes).toEqual({ added: 0, replaced: 2, skipped: 0 });
    expect((await repo.db.notes.get(edited.notes[0]!.id))!.answer).toBe(edited.notes[0]!.answer);
    expect((await repo.getJob(edited.jobs[0]!.id))!.company).toBe('Công ty mới');

    const both = await importBackup(repo, edited, 'both');
    expect(both.notes).toEqual({ added: 2, replaced: 0, skipped: 0 });
    expect(both.stories.added).toBe(1);
    expect(both.jobs.skipped).toBe(1);
    expect(await repo.db.notes.count()).toBe(4);
    expect(await repo.db.stories.count()).toBe(2);
    expect(await repo.db.jobs.count()).toBe(1);
  });

  it('keyword khớp theo tên chuẩn hóa, không theo id', async () => {
    const a = makeRepo();
    await a.createNote(form());
    const backup = await exportBackup(a);
    const b = makeRepo();
    const mine = await b.createNote(form({ keywords: ['Regression Testing'], question: 'Câu hỏi khác của tôi?' }));
    await importBackup(b, backup, 'keep');
    expect(await b.db.keywords.count()).toBe(1);
    const imported = (await b.db.notes.toArray()).find((x) => x.id !== mine.id)!;
    expect(imported.keywordIds).toEqual(mine.keywordIds);
  });

  it('nhắc sao lưu khi đã 7 ngày và có thay đổi', async () => {
    let now = new Date('2026-12-01T10:00:00Z');
    const repo = makeRepo(() => now);
    expect(await repo.needsBackupReminder()).toBe(false);
    await repo.createNote(form());
    now = new Date('2026-12-05T10:00:00Z');
    expect(await repo.needsBackupReminder()).toBe(false);
    now = new Date('2026-12-08T10:00:00Z');
    expect(await repo.needsBackupReminder()).toBe(true);
    await markBackedUp(repo);
    now = new Date('2026-12-20T10:00:00Z');
    expect(await repo.needsBackupReminder()).toBe(false); // không có thay đổi sau lần sao lưu
    now = new Date('2026-12-09T10:00:00Z');
    await repo.createNote(form({ question: 'Một câu hỏi khác nữa?' }));
    now = new Date('2026-12-15T09:59:59Z');
    expect(await repo.needsBackupReminder()).toBe(false);
    now = new Date('2026-12-15T10:00:00Z');
    expect(await repo.needsBackupReminder()).toBe(true);
  });

  it('parseBackup chấp nhận file bản 1 không có stories', async () => {
    const repo = makeRepo();
    await seed(repo);
    const b = await exportBackup(repo);
    const { stories: _s, ...v1 } = b;
    expect(parseBackup(JSON.stringify(v1)).stories).toEqual([]);
  });
});

function makeRepoWith(r: Repo) {
  const db = new AppDB(r.db.name);
  dbs.push(db);
  return new Repo(db, () => new Date());
}
