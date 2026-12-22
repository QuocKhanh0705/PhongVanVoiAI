// N-04: dữ liệu do bản 1 ghi (cấu trúc IndexedDB version 1) mở bằng app hiện tại không mất gì.
// Khi nâng cấu trúc, thêm db.version(n + 1).upgrade(...) và thêm một ca vào đây với dữ liệu của version cũ.
import 'fake-indexeddb/auto';
import { Dexie } from 'dexie';
import { describe, expect, it } from 'vitest';
import { AppDB } from '../../src/db/db';
import { Repo } from '../../src/db/repo';

const V1 = {
  keywords: 'id, &normalized, *aliasesNormalized',
  notes: 'id, *keywordIds, updatedAt, dueDate, mastery',
  jobs: 'id, scannedAt',
  sessions: 'sessionId, date',
  stories: 'id, *keywordIds, updatedAt',
  settings: 'id',
};

describe('nâng cấu trúc IndexedDB', () => {
  it('cấu trúc hiện tại vẫn là version 1, đúng như bản 1 đã ghi', () => {
    const db = new AppDB(`verno-${Math.random()}`);
    expect(db.verno).toBe(1);
    for (const [table, schema] of Object.entries(V1)) {
      const t = db.table(table).schema;
      const got = [t.primKey.src, ...t.indexes.map((i) => i.src)].join(', ');
      expect(got, table).toBe(schema);
    }
  });

  it('dữ liệu do bản 1 ghi đọc lại đủ, ghi tiếp được', async () => {
    const name = `old-${Math.random()}`;
    const old = new Dexie(name);
    old.version(1).stores(V1);
    await old.table('keywords').add({ id: 'k1', name: 'SQL', normalized: 'sql', aliases: [], aliasesNormalized: [], createdAt: '2026-12-01T10:00:00+07:00' });
    await old.table('notes').add({
      id: 'n1', keywordIds: ['k1'], question: 'INNER JOIN khác LEFT JOIN thế nào?', answer: 'INNER chỉ lấy dòng khớp cả hai bảng.',
      industry: 'IT', role: 'Tester', difficulty: 'basic', mastery: 'learning', srsStep: 1, dueDate: '2026-12-02', lastReviewedAt: null,
      createdAt: '2026-12-01T10:00:00+07:00', updatedAt: '2026-12-01T10:00:00+07:00',
    });
    await old.table('stories').add({ id: 's1', title: 'Chuyện cũ', situation: 'S', task: 'T', action: 'A', result: 'R', keywordIds: ['k1'], updatedAt: '2026-12-01T10:00:00+07:00' });
    old.close();

    const repo = new Repo(new AppDB(name), () => new Date('2027-01-05T10:00:00+07:00'));
    expect((await repo.listNotes()).map((n) => [n.id, n.mastery, n.dueDate])).toEqual([['n1', 'learning', '2026-12-02']]);
    expect((await repo.listStories()).map((s) => s.title)).toEqual(['Chuyện cũ']);
    const n2 = await repo.createNote({ keywords: ['sql'], question: 'WHERE khác HAVING ra sao?', answer: 'WHERE lọc dòng, HAVING lọc nhóm.', industry: 'IT', role: 'Tester', difficulty: 'basic', mastery: 'new' });
    expect(n2.keywordIds).toEqual(['k1']);
  });
});
