// Sao lưu và nhập toàn bộ dữ liệu (B1-06, docs/02-du-lieu.md mục 9).
import { normalizeKeyword } from '../core/keywords';
import { backupSchema, formatZodError, type Backup, type Keyword } from '../core/schemas';
import { keywordKeys, makeKeyword, newId, remapJobKeywords, type Repo } from './repo';

/** keep: giữ bản cũ. replace: thay bằng bản trong file. both: giữ cả hai (chỉ ghi chú và câu chuyện; loại khác coi như keep). */
export type ConflictStrategy = 'keep' | 'replace' | 'both';

export const TABLE_LABELS = {
  keywords: 'Keyword',
  notes: 'Ghi chú',
  jobs: 'JD',
  sessions: 'Phiên',
  stories: 'Câu chuyện',
} as const;
export type ImportTable = keyof typeof TABLE_LABELS;
export type ImportCounts = Record<ImportTable, { added: number; replaced: number; skipped: number }>;

export class BackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupError';
  }
}

export function backupFileName(date: string): string {
  return `interview-coach-backup_${date}.json`;
}

export async function exportBackup(repo: Repo): Promise<Backup> {
  const db = repo.db;
  const [keywords, notes, jobs, sessions, stories, settings] = await Promise.all([
    db.keywords.toArray(), db.notes.toArray(), db.jobs.toArray(), db.sessions.toArray(), db.stories.toArray(), repo.getSettings(),
  ]);
  return {
    app: 'interview-coach',
    backupVersion: 1,
    exportedAt: repo.nowIso(),
    keywords,
    notes,
    jobs,
    // Không xuất dữ liệu mẫu.
    sessions: sessions.filter((s) => !s.isSample),
    stories,
    settings,
  };
}

/** Kiểm tra toàn bộ file trước khi ghi bất cứ thứ gì. */
export function parseBackup(text: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('File sao lưu không phải JSON hợp lệ.');
  }
  const r = backupSchema.safeParse(raw);
  if (!r.success) throw new BackupError(`File sao lưu chưa đúng: ${formatZodError(r.error)}.`);
  const b = r.data;
  const dupe = (xs: string[]) => xs.find((x, i) => xs.indexOf(x) !== i);
  const dup =
    dupe(b.keywords.map((k) => k.id)) ?? dupe(b.notes.map((x) => x.id)) ?? dupe(b.jobs.map((x) => x.id)) ??
    dupe(b.stories.map((x) => x.id)) ?? dupe(b.sessions.map((x) => x.sessionId));
  if (dup) throw new BackupError(`File sao lưu chưa đúng: mã ${dup} bị lặp.`);
  const ids = new Set(b.keywords.map((k) => k.id));
  const missing = [
    ...b.notes.flatMap((n) => n.keywordIds),
    ...b.stories.flatMap((s) => s.keywordIds),
    ...b.jobs.flatMap((j) => [...j.keywords.map((k) => k.keywordId), ...j.suggestions.map((s) => s.keywordId)]),
  ].find((id) => !ids.has(id));
  if (missing) throw new BackupError(`File sao lưu chưa đúng: keyword ${missing} không có trong danh sách keyword.`);
  return b;
}

/** Số bản ghi trong file trùng với dữ liệu hiện có, để biết có cần hỏi cách xử lý không. */
export async function countConflicts(repo: Repo, b: Backup): Promise<number> {
  const db = repo.db;
  const has = async (t: 'notes' | 'jobs' | 'stories', id: string) => (await db[t].get(id)) !== undefined;
  let n = 0;
  for (const x of b.notes) if (await has('notes', x.id)) n++;
  for (const x of b.jobs) if (await has('jobs', x.id)) n++;
  for (const x of b.stories) if (await has('stories', x.id)) n++;
  for (const s of b.sessions) if (!s.isSample && (await db.sessions.get(s.sessionId))) n++;
  const keys = new Set((await db.keywords.toArray()).flatMap(keywordKeys));
  for (const k of b.keywords) if (keys.has(k.normalized)) n++;
  return n;
}

export async function importBackup(repo: Repo, input: string | Backup, strategy: ConflictStrategy): Promise<ImportCounts> {
  const b = typeof input === 'string' ? parseBackup(input) : input;
  const db = repo.db;
  const counts: ImportCounts = {
    keywords: { added: 0, replaced: 0, skipped: 0 },
    notes: { added: 0, replaced: 0, skipped: 0 },
    jobs: { added: 0, replaced: 0, skipped: 0 },
    sessions: { added: 0, replaced: 0, skipped: 0 },
    stories: { added: 0, replaced: 0, skipped: 0 },
  };

  await repo.rw(['keywords', 'notes', 'jobs', 'sessions', 'stories'], async () => {
    // 1. Keyword khớp theo tên đã chuẩn hóa, không theo id.
    const all: Keyword[] = await db.keywords.toArray();
    const owner = (key: string) => all.find((k) => keywordKeys(k).includes(key));
    const idMap = new Map<string, string>();
    for (const bk of b.keywords) {
      const found = owner(normalizeKeyword(bk.name));
      // Bỏ tên đồng nghĩa đã thuộc keyword khác, để giữ quy tắc "một chuỗi chỉ thuộc một keyword".
      const freeAliases = (selfId: string) =>
        bk.aliases.filter((a) => {
          const o = owner(normalizeKeyword(a));
          return !o || o.id === selfId;
        });
      if (found) {
        idMap.set(bk.id, found.id);
        if (strategy === 'replace') {
          const next = makeKeyword(bk.name, freeAliases(found.id), found.id);
          await db.keywords.put(next);
          all.splice(all.indexOf(found), 1, next);
          counts.keywords.replaced++;
        } else counts.keywords.skipped++;
      } else {
        const id = all.some((k) => k.id === bk.id) ? newId() : bk.id;
        const next = makeKeyword(bk.name, freeAliases(id), id);
        await db.keywords.add(next);
        all.push(next);
        idMap.set(bk.id, id);
        counts.keywords.added++;
      }
    }
    const map = (id: string) => idMap.get(id) ?? id;
    const remapIds = (ids: string[]) => [...new Set(ids.map(map))];

    // 2. Ghi chú và câu chuyện: có thể giữ cả hai.
    for (const n of b.notes) {
      const note = { ...n, keywordIds: remapIds(n.keywordIds) };
      const exists = await db.notes.get(n.id);
      if (!exists) {
        await db.notes.add(note);
        counts.notes.added++;
      } else if (strategy === 'replace') {
        await db.notes.put(note);
        counts.notes.replaced++;
      } else if (strategy === 'both') {
        await db.notes.add({ ...note, id: newId() });
        counts.notes.added++;
      } else counts.notes.skipped++;
    }
    for (const s of b.stories) {
      const story = { ...s, keywordIds: remapIds(s.keywordIds) };
      const exists = await db.stories.get(s.id);
      if (!exists) {
        await db.stories.add(story);
        counts.stories.added++;
      } else if (strategy === 'replace') {
        await db.stories.put(story);
        counts.stories.replaced++;
      } else if (strategy === 'both') {
        await db.stories.add({ ...story, id: newId() });
        counts.stories.added++;
      } else counts.stories.skipped++;
    }

    // 3. JD và phiên: chỉ giữ cũ hoặc thay thế.
    for (const j of b.jobs) {
      const job = remapJobKeywords(j, map);
      const exists = await db.jobs.get(j.id);
      if (!exists) {
        await db.jobs.add(job);
        counts.jobs.added++;
      } else if (strategy === 'replace') {
        await db.jobs.put(job);
        counts.jobs.replaced++;
      } else counts.jobs.skipped++;
    }
    for (const s of b.sessions) {
      if (s.isSample) continue;
      const exists = await db.sessions.get(s.sessionId);
      if (!exists) {
        await db.sessions.add(s);
        counts.sessions.added++;
      } else if (strategy === 'replace') {
        await db.sessions.put(s);
        counts.sessions.replaced++;
      } else counts.sessions.skipped++;
    }

    // 4. Cài đặt: chỉ thay khi chọn Thay thế, hoặc khi chưa có link artifact.
    const cur = await repo.getSettings();
    const next = { ...cur };
    if (strategy === 'replace') {
      if (b.settings.theme) next.theme = b.settings.theme;
      if (b.settings.artifactUrl !== undefined) next.artifactUrl = b.settings.artifactUrl;
    } else if (!cur.artifactUrl && b.settings.artifactUrl) next.artifactUrl = b.settings.artifactUrl;
    await db.settings.put(next);
  });
  return counts;
}

/** Đánh dấu vừa sao lưu xong. */
export async function markBackedUp(repo: Repo): Promise<void> {
  await repo.updateSettings({ lastBackupAt: repo.nowIso() });
}
