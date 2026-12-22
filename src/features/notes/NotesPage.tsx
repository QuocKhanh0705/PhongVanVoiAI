// Danh sách ghi chú: tìm không dấu, lọc, thêm, sửa, xóa có Hoàn tác (B1-01 đến B1-03).
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { repo } from '../../db';
import { useLive } from '../../ui/useLive';
import { Badge, Button, Empty, KeywordChip, SelectField, TextField } from '../../ui/components';
import { useToast } from '../../ui/Toast';
import { buildNoteIndex, buildStoryIndex, filterNotes, filterStories, type NoteFilter } from '../../core/search';
import { DIFFICULTY_LABELS, MASTERY_LABELS, type Keyword, type Note, type NoteForm } from '../../core/schemas';
import { EMPTY_NOTE_FORM, NoteFormDrawer, noteToForm } from './NoteFormDrawer';
import { StoriesTab } from '../stories/StoriesTab';
import { QuestionBankDialog } from './QuestionBankDialog';

/** Kho chuyện STAR (bản 2, T23). */
const STORIES_ENABLED = true;

export function masteryTone(m: Note['mastery']) {
  return m === 'mastered' ? 'good' : m === 'learning' ? 'accent' : 'review';
}

export function NoteCard({ note, keywords, onEdit, onDelete, defaultOpen = false }: {
  note: Note; keywords: Map<string, Keyword>; onEdit?: () => void; onDelete?: () => void; defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const names = note.keywordIds.map((id) => keywords.get(id)?.name).filter((x): x is string => !!x);
  return (
    <article className="card stack" style={{ gap: 'var(--space-2)' }} aria-label={`Ghi chú: ${note.question}`} id={`note-${note.id}`}>
      <div className="chips">{names.map((n) => <KeywordChip key={n} name={n} />)}</div>
      <h3 style={{ margin: 0 }}>{note.question}</h3>
      <p className={open ? '' : 'clamp-2'} style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{note.answer}</p>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div className="row">
          <Badge>{DIFFICULTY_LABELS[note.difficulty]}</Badge>
          <Badge tone={masteryTone(note.mastery)}>{MASTERY_LABELS[note.mastery]}</Badge>
        </div>
        <div className="row">
          <Button size="sm" variant="ghost" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Thu gọn' : 'Xem đủ'}</Button>
          {onEdit && <Button size="sm" onClick={onEdit}>Sửa</Button>}
          {onDelete && <Button size="sm" variant="danger" onClick={onDelete}>Xóa</Button>}
        </div>
      </div>
      {open && note.privateNote && <p className="muted small" style={{ margin: 0 }}>Ghi chú riêng: {note.privateNote}</p>}
      {open && note.source && <p className="muted small" style={{ margin: 0 }}>Nguồn: {note.source}</p>}
    </article>
  );
}

export function NotesPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'stories' ? 'stories' : 'notes';
  return (
    <>
      <div className="page-head">
        <h1>Ghi chú</h1>
      </div>
      {STORIES_ENABLED && <div className="row" role="tablist" aria-label="Loại ghi chú" style={{ marginBottom: 'var(--space-4)' }}>
        <Button role="tab" aria-selected={tab === 'notes'} variant={tab === 'notes' ? 'primary' : 'default'} onClick={() => setParams({})}>Câu hỏi và đáp án</Button>
        <Button role="tab" aria-selected={tab === 'stories'} variant={tab === 'stories' ? 'primary' : 'default'} onClick={() => setParams({ tab: 'stories' })}>Kho chuyện STAR</Button>
      </div>}
      {tab === 'notes' || !STORIES_ENABLED ? <NotesTab /> : <StoriesTab />}
    </>
  );
}

function NotesTab() {
  const notes = useLive(() => repo.listNotes(), []);
  const keywords = useLive(() => repo.listKeywords(), []);
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<NoteFilter>({ query: params.get('q') ?? '', role: '', difficulty: '', mastery: '' });
  const query = useDeferredValue(filter.query);
  const [editing, setEditing] = useState<Note | null>(null);
  const [bankOpen, setBankOpen] = useState(false);
  // Mở form tạo mới điền sẵn từ Dashboard: #/notes?new=1&keyword=...&question=...
  const [creating, setCreating] = useState<Partial<NoteForm> | null>(() => {
    if (params.get('new') !== '1') return null;
    const keyword = params.get('keyword');
    const question = params.get('question');
    return { ...(keyword ? { keywords: [keyword] } : {}), ...(question ? { question } : {}) };
  });
  useEffect(() => {
    if (params.get('new') === '1') {
      const next = new URLSearchParams(params);
      ['new', 'keyword', 'question'].forEach((k) => next.delete(k));
      setParams(next, { replace: true });
    }
  }, [params, setParams]);

  const kwMap = useMemo(() => new Map((keywords ?? []).map((k) => [k.id, k])), [keywords]);
  const index = useMemo(() => buildNoteIndex(notes ?? [], keywords ?? []), [notes, keywords]);
  const shown = useMemo(
    () => filterNotes(index, { ...filter, query }).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [index, filter, query],
  );
  const roles = useMemo(() => [...new Set((notes ?? []).map((n) => n.role))].sort((a, b) => a.localeCompare(b, 'vi')), [notes]);
  // Tìm trong Ghi chú cũng báo chuyện STAR khớp.
  const stories = useLive(() => repo.listStories(), []);
  const storyHits = useMemo(
    () => (query.trim() && stories && keywords ? filterStories(buildStoryIndex(stories, keywords), query).length : 0),
    [stories, keywords, query],
  );

  const remove = async (n: Note) => {
    try {
      const deleted = await repo.deleteNote(n.id);
      toast({
        message: 'Đã xóa ghi chú.',
        actionLabel: 'Hoàn tác',
        onAction: () => repo.restoreNote(deleted),
      });
    } catch (e) {
      toast({ message: e instanceof Error ? e.message : 'Không xóa được.', tone: 'error' });
    }
  };

  if (!notes || !keywords) return <p>Đang tải...</p>;

  return (
    <div className="stack">
      <div className="card stack" style={{ gap: 'var(--space-3)' }}>
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <div style={{ flex: '1 1 240px' }}>
            <TextField
              label="Tìm ghi chú"
              type="search"
              value={filter.query}
              placeholder="Keyword, câu hỏi hoặc đáp án, không cần dấu"
              onChange={(e) => setFilter({ ...filter, query: e.target.value })}
            />
          </div>
          <div className="row">
            <Button onClick={() => setBankOpen(true)}>Bộ câu hỏi mẫu</Button>
            <Button variant="primary" onClick={() => setCreating({})}>Thêm ghi chú</Button>
          </div>
        </div>
        <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))' }}>
          <SelectField label="Vị trí" value={filter.role} onChange={(e) => setFilter({ ...filter, role: e.target.value })}
            options={[{ value: '', label: 'Tất cả' }, ...roles.map((r) => ({ value: r, label: r }))]} />
          <SelectField label="Độ khó" value={filter.difficulty} onChange={(e) => setFilter({ ...filter, difficulty: e.target.value as NoteFilter['difficulty'] })}
            options={[{ value: '', label: 'Tất cả' }, ...Object.entries(DIFFICULTY_LABELS).map(([value, label]) => ({ value, label }))]} />
          <SelectField label="Mức độ thuộc" value={filter.mastery} onChange={(e) => setFilter({ ...filter, mastery: e.target.value as NoteFilter['mastery'] })}
            options={[{ value: '', label: 'Tất cả' }, ...Object.entries(MASTERY_LABELS).map(([value, label]) => ({ value, label }))]} />
        </div>
      </div>

      {notes.length === 0 ? (
        <Empty>
          <p>Lưu câu hỏi đầu tiên bạn muốn nhớ.</p>
          <div className="row" style={{ justifyContent: 'center' }}>
            <Button variant="primary" onClick={() => setCreating({})}>Thêm ghi chú</Button>
            <Button onClick={() => setBankOpen(true)}>Xem bộ câu hỏi mẫu</Button>
          </div>
        </Empty>
      ) : (
        <>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <p className="muted" role="status" style={{ margin: 0 }}>{shown.length} / {notes.length} ghi chú</p>
            {STORIES_ENABLED && storyHits > 0 && (
              <Button size="sm" variant="ghost" onClick={() => setParams({ tab: 'stories', q: filter.query })}>Có {storyHits} chuyện STAR khớp</Button>
            )}
          </div>
          {shown.length === 0 ? (
            <Empty><p>Không có ghi chú nào khớp. Thử bỏ bớt bộ lọc.</p></Empty>
          ) : (
            <div className="grid-cards">
              {shown.slice(0, 200).map((n) => (
                <NoteCard key={n.id} note={n} keywords={kwMap} onEdit={() => setEditing(n)} onDelete={() => void remove(n)} />
              ))}
            </div>
          )}
          {shown.length > 200 && <p className="muted">Đang hiện 200 ghi chú đầu. Gõ thêm từ khóa để thu hẹp.</p>}
        </>
      )}

      {bankOpen && <QuestionBankDialog notes={notes} onClose={() => setBankOpen(false)} />}
      {creating && <NoteFormDrawer initial={{ ...EMPTY_NOTE_FORM, ...creating }} onClose={() => setCreating(null)} />}
      {editing && <NoteFormDrawer key={editing.id} note={editing} initial={noteToForm(editing, kwMap)} onClose={() => setEditing(null)} />}
    </div>
  );
}
