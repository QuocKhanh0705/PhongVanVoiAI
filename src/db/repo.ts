// Lớp truy cập dữ liệu. Mọi ghi đều nằm trong transaction và cập nhật Settings.lastChangeAt.
import type { Table } from 'dexie';
import { AppDB } from './db';
import { findKeyword, normalizeKeyword } from '../core/keywords';
import { manualMastery } from '../core/srs';
import { toLocalDate } from '../core/dates';
import {
  DEFAULT_SETTINGS, type Importance, type JdResult, type Job, type Keyword, type Mastery, type Note,
  type NoteForm, type Settings, type StoredSession, type Story,
} from '../core/schemas';

export const newId = (): string => crypto.randomUUID();

export class StorageError extends Error {
  constructor(cause: unknown) {
    super('Trình duyệt không cho lưu dữ liệu. Hãy kiểm tra dung lượng hoặc thoát chế độ ẩn danh.', { cause });
    this.name = 'StorageError';
  }
}

/** Một chuỗi đã chuẩn hóa chỉ thuộc một keyword. */
export class KeywordConflictError extends Error {
  constructor(readonly value: string, readonly other: Keyword) {
    super(`"${value}" đã thuộc keyword "${other.name}". Hãy gộp hai keyword nếu chúng là một.`);
    this.name = 'KeywordConflictError';
  }
}

const isDomainError = (e: unknown) =>
  e instanceof KeywordConflictError || (e instanceof Error && (e.name === 'BackupError' || e.name === 'NotFoundError'));

export class NotFoundError extends Error {
  constructor(what: string) {
    super(`Không tìm thấy ${what}.`);
    this.name = 'NotFoundError';
  }
}

/** Tên chính và tên đồng nghĩa của một keyword, đã chuẩn hóa. */
export function keywordKeys(k: Pick<Keyword, 'normalized' | 'aliasesNormalized'>): string[] {
  return [k.normalized, ...k.aliasesNormalized];
}

export function makeKeyword(name: string, aliases: string[] = [], id = newId()): Keyword {
  const clean = name.trim().replace(/\s+/g, ' ');
  const normalized = normalizeKeyword(clean);
  const seen = new Set([normalized]);
  const keptAliases: string[] = [];
  for (const a of aliases) {
    const n = normalizeKeyword(a);
    if (!n || seen.has(n)) continue;
    seen.add(n);
    keptAliases.push(a.trim().replace(/\s+/g, ' '));
  }
  return { id, name: clean, normalized, aliases: keptAliases, aliasesNormalized: keptAliases.map(normalizeKeyword) };
}

type TableName = 'keywords' | 'notes' | 'jobs' | 'sessions' | 'stories' | 'settings';

export class Repo {
  constructor(
    readonly db: AppDB = new AppDB(),
    private readonly now: () => Date = () => new Date(),
  ) {}

  today(): string {
    return toLocalDate(this.now());
  }

  nowIso(): string {
    return this.now().toISOString();
  }

  /** Transaction ghi. Lỗi của trình duyệt được đổi thành StorageError (N-03). */
  async rw<T>(tables: TableName[], fn: () => Promise<T>, opts: { touch?: boolean } = {}): Promise<T> {
    const names = [...new Set<TableName>([...tables, 'settings'])];
    try {
      return await this.db.transaction('rw', names.map((n) => this.db.table(n)), async () => {
        const r = await fn();
        if (opts.touch !== false) await this.patchSettings({ lastChangeAt: this.nowIso() });
        return r;
      });
    } catch (e) {
      if (isDomainError(e)) throw e;
      throw new StorageError(e);
    }
  }

  // ---------- Settings ----------

  async getSettings(): Promise<Settings> {
    return { ...DEFAULT_SETTINGS, ...((await this.db.settings.get('app')) ?? {}) };
  }

  private async patchSettings(patch: Partial<Settings>) {
    const cur = await this.getSettings();
    await this.db.settings.put({ ...cur, ...patch, id: 'app' });
  }

  /** Đổi cài đặt. Không tính là thay đổi dữ liệu (không làm hiện nhắc sao lưu). */
  async updateSettings(patch: Partial<Omit<Settings, 'id'>>): Promise<Settings> {
    await this.rw([], () => this.patchSettings(patch), { touch: false });
    return this.getSettings();
  }

  /** Nhắc sao lưu nếu đã 7 ngày và có thay đổi (B1-06). */
  async needsBackupReminder(): Promise<boolean> {
    const s = await this.getSettings();
    if (!s.lastChangeAt) return false;
    if (s.lastBackupAt && Date.parse(s.lastChangeAt) <= Date.parse(s.lastBackupAt)) return false;
    const since = s.lastBackupAt ?? (await this.firstDataAt()) ?? s.lastChangeAt;
    return this.now().getTime() - Date.parse(since) >= 7 * 86_400_000;
  }

  private async firstDataAt(): Promise<string | null> {
    const first = await this.db.notes.orderBy('updatedAt').first();
    const dates = [first?.createdAt, ...(await this.db.jobs.toArray()).map((j) => j.scannedAt)].filter(Boolean) as string[];
    return dates.sort()[0] ?? null;
  }

  // ---------- Keywords ----------

  listKeywords(): Promise<Keyword[]> {
    return this.db.keywords.toArray();
  }

  /** Tìm keyword sở hữu một chuỗi đã chuẩn hóa (tên chính hoặc đồng nghĩa). */
  private async ownerOf(normalized: string): Promise<Keyword | undefined> {
    return (
      (await this.db.keywords.where('normalized').equals(normalized).first()) ??
      (await this.db.keywords.where('aliasesNormalized').equals(normalized).first())
    );
  }

  private async assertFree(keyword: Keyword) {
    for (const key of keywordKeys(keyword)) {
      const owner = await this.ownerOf(key);
      if (owner && owner.id !== keyword.id) throw new KeywordConflictError(key, owner);
    }
  }

  /** Đổi danh sách tên thành id, tạo keyword mới nếu chưa có. Gọi bên trong transaction. */
  async resolveKeywordIdsInTx(names: readonly string[]): Promise<string[]> {
    const ids: string[] = [];
    for (const raw of names) {
      const name = raw.trim();
      if (!name) continue;
      let k = await this.ownerOf(normalizeKeyword(name));
      if (!k) {
        k = makeKeyword(name);
        await this.db.keywords.add(k);
      }
      if (!ids.includes(k.id)) ids.push(k.id);
    }
    return ids;
  }

  async renameKeyword(id: string, name: string): Promise<Keyword> {
    return this.rw(['keywords'], async () => {
      const k = await this.db.keywords.get(id);
      if (!k) throw new NotFoundError('keyword');
      const next = makeKeyword(name, k.aliases.filter((a) => normalizeKeyword(a) !== normalizeKeyword(name)), id);
      // Tên cũ vẫn tìm được: chuyển thành tên đồng nghĩa nếu khác tên mới.
      if (k.normalized !== next.normalized) {
        next.aliases.push(k.name);
        next.aliasesNormalized.push(k.normalized);
      }
      await this.assertFree(next);
      await this.db.keywords.put(next);
      return next;
    });
  }

  async setAliases(id: string, aliases: string[]): Promise<Keyword> {
    return this.rw(['keywords'], async () => {
      const k = await this.db.keywords.get(id);
      if (!k) throw new NotFoundError('keyword');
      const next = makeKeyword(k.name, aliases, id);
      await this.assertFree(next);
      await this.db.keywords.put(next);
      return next;
    });
  }

  /** Gộp source vào target: mọi ghi chú, JD, câu chuyện chuyển theo (B1-05). */
  async mergeKeywords(sourceId: string, targetId: string): Promise<Keyword> {
    if (sourceId === targetId) throw new Error('Không thể gộp một keyword với chính nó.');
    return this.rw(['keywords', 'notes', 'jobs', 'stories'], async () => {
      const [src, dst] = await Promise.all([this.db.keywords.get(sourceId), this.db.keywords.get(targetId)]);
      if (!src || !dst) throw new NotFoundError('keyword');
      const merged = makeKeyword(dst.name, [...dst.aliases, src.name, ...src.aliases], dst.id);
      await this.db.keywords.delete(src.id);
      await this.db.keywords.put(merged);
      const swap = (ids: string[]) => [...new Set(ids.map((x) => (x === src.id ? dst.id : x)))];
      await this.db.notes.where('keywordIds').equals(src.id).modify((n) => {
        n.keywordIds = swap(n.keywordIds);
      });
      await this.db.stories.where('keywordIds').equals(src.id).modify((s) => {
        s.keywordIds = swap(s.keywordIds);
      });
      for (const job of await this.db.jobs.toArray()) {
        if (!job.keywords.some((k) => k.keywordId === src.id) && !job.suggestions.some((s) => s.keywordId === src.id)) continue;
        await this.db.jobs.put(remapJobKeywords(job, (x) => (x === src.id ? dst.id : x)));
      }
      return merged;
    });
  }

  /** Keyword không còn ghi chú, JD hay câu chuyện nào dùng. */
  async unusedKeywords(): Promise<Keyword[]> {
    const used = new Set<string>();
    for (const n of await this.db.notes.toArray()) n.keywordIds.forEach((x) => used.add(x));
    for (const s of await this.db.stories.toArray()) s.keywordIds.forEach((x) => used.add(x));
    for (const j of await this.db.jobs.toArray()) j.keywords.forEach((x) => used.add(x.keywordId));
    return (await this.db.keywords.toArray()).filter((k) => !used.has(k.id));
  }

  async deleteUnusedKeywords(): Promise<number> {
    return this.rw(['keywords', 'notes', 'jobs', 'stories'], async () => {
      const ids = (await this.unusedKeywords()).map((k) => k.id);
      await this.db.keywords.bulkDelete(ids);
      return ids.length;
    });
  }

  // ---------- Notes ----------

  listNotes(): Promise<Note[]> {
    return this.db.notes.toArray();
  }

  /** Tạo ghi chú kèm keyword mới trong một transaction. */
  async createNote(form: NoteForm, link?: { jobId: string; suggestionId: string }): Promise<Note> {
    return this.rw(['keywords', 'notes', 'jobs'], async () => {
      const keywordIds = await this.resolveKeywordIdsInTx(form.keywords);
      const now = this.nowIso();
      const note: Note = {
        id: newId(),
        ...noteFields(form),
        keywordIds,
        ...manualMastery(form.mastery, this.today()),
        lastReviewedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      await this.db.notes.add(note);
      if (link) {
        const job = await this.db.jobs.get(link.jobId);
        if (job) {
          job.suggestions = job.suggestions.map((s) => (s.id === link.suggestionId ? { ...s, savedNoteId: note.id } : s));
          await this.db.jobs.put(job);
        }
      }
      return note;
    });
  }

  /** Nhập nhiều ghi chú trong một transaction (bộ câu hỏi mẫu). Lỗi thì không ghi câu nào. */
  async createNotes(forms: readonly NoteForm[]): Promise<Note[]> {
    return this.rw(['keywords', 'notes'], async () => {
      const out: Note[] = [];
      for (const form of forms) {
        const keywordIds = await this.resolveKeywordIdsInTx(form.keywords);
        const now = this.nowIso();
        const note: Note = {
          id: newId(), ...noteFields(form), keywordIds, ...manualMastery(form.mastery, this.today()),
          lastReviewedAt: null, createdAt: now, updatedAt: now,
        };
        await this.db.notes.add(note);
        out.push(note);
      }
      return out;
    });
  }

  async updateNote(id: string, form: NoteForm): Promise<Note> {
    return this.rw(['keywords', 'notes'], async () => {
      const old = await this.db.notes.get(id);
      if (!old) throw new NotFoundError('ghi chú');
      const keywordIds = await this.resolveKeywordIdsInTx(form.keywords);
      const srs = old.mastery === form.mastery ? {} : manualMastery(form.mastery, this.today());
      const { source: _source, privateNote: _privateNote, ...rest } = old;
      const note: Note = { ...rest, ...noteFields(form), ...srs, keywordIds, updatedAt: this.nowIso() };
      await this.db.notes.put(note);
      return note;
    });
  }

  async setMastery(id: string, mastery: Mastery): Promise<Note> {
    return this.rw(['notes'], async () => {
      const old = await this.db.notes.get(id);
      if (!old) throw new NotFoundError('ghi chú');
      const note = { ...old, ...manualMastery(mastery, this.today()), updatedAt: this.nowIso() };
      await this.db.notes.put(note);
      return note;
    });
  }

  /** Lưu kết quả ôn thẻ (bản 2). */
  async saveReview(id: string, srs: Pick<Note, 'srsStep' | 'dueDate' | 'mastery'>): Promise<Note> {
    return this.rw(['notes'], async () => {
      const old = await this.db.notes.get(id);
      if (!old) throw new NotFoundError('ghi chú');
      const now = this.nowIso();
      const note = { ...old, ...srs, lastReviewedAt: now, updatedAt: now };
      await this.db.notes.put(note);
      return note;
    });
  }

  /** Xóa ghi chú, trả về bản đã xóa để Hoàn tác. Không xóa keyword. */
  async deleteNote(id: string): Promise<Note> {
    return this.rw(['notes'], async () => {
      const note = await this.db.notes.get(id);
      if (!note) throw new NotFoundError('ghi chú');
      await this.db.notes.delete(id);
      return note;
    });
  }

  async restoreNote(note: Note): Promise<void> {
    await this.rw(['notes'], async () => {
      await this.db.notes.put(note);
    });
  }

  // ---------- Jobs ----------

  listJobs(): Promise<Job[]> {
    return this.db.jobs.orderBy('scannedAt').reverse().toArray();
  }

  getJob(id: string): Promise<Job | undefined> {
    return this.db.jobs.get(id);
  }

  /** Lưu JD từ kết quả AI. Gộp keyword trùng sau chuẩn hóa, giữ must nếu một bên là must. */
  async createJob(content: string, result: JdResult): Promise<Job> {
    return this.rw(['keywords', 'jobs'], async () => {
      const keywords: Job['keywords'] = [];
      const suggestions: Job['suggestions'] = [];
      for (const k of result.keywords) {
        const [keywordId] = await this.resolveKeywordIdsInTx([k.name]);
        if (!keywordId) continue;
        const existing = keywords.find((x) => x.keywordId === keywordId);
        if (existing) {
          if (k.importance === 'must') existing.importance = 'must';
        } else keywords.push({ keywordId, importance: k.importance as Importance });
        for (const s of k.suggestions) {
          if (suggestions.filter((x) => x.keywordId === keywordId).length >= 3) break;
          suggestions.push({ id: newId(), keywordId, question: s.question, answer: s.answer, difficulty: s.difficulty, savedNoteId: null });
        }
      }
      const job: Job = {
        id: newId(),
        company: result.company.trim(),
        role: result.role.trim(),
        level: result.level.trim(),
        content,
        scannedAt: this.nowIso(),
        interviewDate: null,
        keywords,
        suggestions,
      };
      await this.db.jobs.add(job);
      return job;
    });
  }

  async updateJob(job: Job): Promise<void> {
    await this.rw(['jobs'], async () => {
      await this.db.jobs.put(job);
    });
  }

  async deleteJob(id: string): Promise<Job> {
    return this.rw(['jobs'], async () => {
      const job = await this.db.jobs.get(id);
      if (!job) throw new NotFoundError('JD');
      await this.db.jobs.delete(id);
      return job;
    });
  }

  async restoreJob(job: Job): Promise<void> {
    await this.rw(['jobs'], async () => {
      await this.db.jobs.put(job);
    });
  }

  // ---------- Sessions ----------

  listSessions(): Promise<StoredSession[]> {
    return this.db.sessions.orderBy('date').reverse().toArray();
  }

  getSession(id: string): Promise<StoredSession | undefined> {
    return this.db.sessions.get(id);
  }

  async putSession(s: StoredSession): Promise<void> {
    await this.rw(['sessions'], async () => {
      await this.db.sessions.put(s);
    }, { touch: !s.isSample });
  }

  async deleteSession(id: string): Promise<StoredSession> {
    return this.rw(['sessions'], async () => {
      const s = await this.db.sessions.get(id);
      if (!s) throw new NotFoundError('phiên');
      await this.db.sessions.delete(id);
      return s;
    });
  }

  async restoreSession(s: StoredSession): Promise<void> {
    await this.putSession(s);
  }

  async deleteSamples(): Promise<number> {
    return this.rw(['sessions'], async () => {
      // IndexedDB không đánh index cho boolean, nên lọc thủ công.
      const ids = (await this.db.sessions.toArray()).filter((s) => s.isSample).map((s) => s.sessionId);
      await this.db.sessions.bulkDelete(ids);
      return ids.length;
    }, { touch: false });
  }

  // ---------- Stories ----------

  listStories(): Promise<Story[]> {
    return this.db.stories.toArray();
  }

  async saveStory(input: Omit<Story, 'id' | 'keywordIds' | 'updatedAt'> & { id?: string; keywords: string[] }): Promise<Story> {
    return this.rw(['keywords', 'stories'], async () => {
      const keywordIds = await this.resolveKeywordIdsInTx(input.keywords);
      const story: Story = {
        id: input.id ?? newId(),
        title: input.title.trim(),
        situation: input.situation.trim(),
        task: input.task.trim(),
        action: input.action.trim(),
        result: input.result.trim(),
        keywordIds,
        updatedAt: this.nowIso(),
      };
      await this.db.stories.put(story);
      return story;
    });
  }

  async deleteStory(id: string): Promise<Story> {
    return this.rw(['stories'], async () => {
      const s = await this.db.stories.get(id);
      if (!s) throw new NotFoundError('câu chuyện');
      await this.db.stories.delete(id);
      return s;
    });
  }

  async restoreStory(s: Story): Promise<void> {
    await this.rw(['stories'], async () => {
      await this.db.stories.put(s);
    });
  }

  // ---------- Xóa toàn bộ ----------

  async wipeAll(): Promise<void> {
    await this.rw(['keywords', 'notes', 'jobs', 'sessions', 'stories'], async () => {
      await Promise.all((['keywords', 'notes', 'jobs', 'sessions', 'stories', 'settings'] as const).map((t) => (this.db[t] as Table).clear()));
    }, { touch: false });
  }

  /** Dùng khi khớp keyword theo tên ngoài transaction (ví dụ hiển thị). */
  async findKeywordByName(name: string): Promise<Keyword | null> {
    return findKeyword(name, await this.listKeywords());
  }
}

function noteFields(form: NoteForm) {
  const f = {
    question: form.question.trim(),
    answer: form.answer.trim(),
    industry: form.industry.trim(),
    role: form.role.trim(),
    difficulty: form.difficulty,
    mastery: form.mastery,
  } as Pick<Note, 'question' | 'answer' | 'industry' | 'role' | 'difficulty' | 'mastery'> & Partial<Pick<Note, 'source' | 'privateNote'>>;
  if (form.source?.trim()) f.source = form.source.trim();
  if (form.privateNote?.trim()) f.privateNote = form.privateNote.trim();
  return f;
}

/** Đổi keywordId trong JD, gộp dòng trùng (giữ must). */
export function remapJobKeywords(job: Job, map: (id: string) => string): Job {
  const keywords: Job['keywords'] = [];
  for (const k of job.keywords) {
    const keywordId = map(k.keywordId);
    const ex = keywords.find((x) => x.keywordId === keywordId);
    if (ex) {
      if (k.importance === 'must') ex.importance = 'must';
    } else keywords.push({ keywordId, importance: k.importance });
  }
  return { ...job, keywords, suggestions: job.suggestions.map((s) => ({ ...s, keywordId: map(s.keywordId) })) };
}
