// IndexedDB qua Dexie (docs/02-du-lieu.md, mục 5).
// Nâng cấu trúc: thêm db.version(n + 1) kèm .upgrade(), không sửa version cũ (N-04).
import { Dexie, type EntityTable } from 'dexie';
import type { Job, Keyword, Note, Settings, StoredSession, Story } from '../core/schemas';

export class AppDB extends Dexie {
  keywords!: EntityTable<Keyword, 'id'>;
  notes!: EntityTable<Note, 'id'>;
  jobs!: EntityTable<Job, 'id'>;
  sessions!: EntityTable<StoredSession, 'sessionId'>;
  stories!: EntityTable<Story, 'id'>;
  settings!: EntityTable<Settings, 'id'>;

  constructor(name = 'interview-coach') {
    super(name);
    this.version(1).stores({
      keywords: 'id, &normalized, *aliasesNormalized',
      notes: 'id, *keywordIds, updatedAt, dueDate, mastery',
      jobs: 'id, scannedAt',
      sessions: 'sessionId, date',
      stories: 'id, *keywordIds, updatedAt',
      settings: 'id',
    });
  }
}

export const ALL_TABLES = ['keywords', 'notes', 'jobs', 'sessions', 'stories', 'settings'] as const;
