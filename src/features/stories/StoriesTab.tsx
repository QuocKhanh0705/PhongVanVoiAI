// Kho chuyện STAR (R-03): lưu tình huống thật theo Situation, Task, Action, Result; tìm không dấu; có trong sao lưu.
import { useDeferredValue, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { repo } from '../../db';
import { useLive } from '../../ui/useLive';
import { Button, Empty, KeywordChip, KeywordInput, TextArea, TextField } from '../../ui/components';
import { Dialog, useConfirm } from '../../ui/Dialog';
import { useToast } from '../../ui/Toast';
import { buildStoryIndex, filterStories } from '../../core/search';
import { storyFormSchema, type Keyword, type Story, type StoryForm } from '../../core/schemas';
import { formatDateVi } from '../../core/dates';

const EMPTY_STORY: StoryForm = { title: '', keywords: [], situation: '', task: '', action: '', result: '' };

export const STAR_PARTS = [
  ['situation', 'Bối cảnh (Situation)', 'Chuyện xảy ra ở đâu, khi nào, khó ở chỗ nào.'],
  ['task', 'Nhiệm vụ (Task)', 'Việc của riêng bạn trong chuyện này.'],
  ['action', 'Hành động (Action)', 'Bạn đã làm gì, theo thứ tự. Nói "tôi", không nói "chúng tôi".'],
  ['result', 'Kết quả (Result)', 'Kết quả đo được, và bạn rút ra gì.'],
] as const;

export function StoriesTab() {
  const stories = useLive(() => repo.listStories(), []);
  const keywords = useLive(() => repo.listKeywords(), []);
  const [params] = useSearchParams();
  const [query, setQuery] = useState(params.get('q') ?? '');
  const q = useDeferredValue(query);
  const [editing, setEditing] = useState<{ story: Story | null; initial: StoryForm } | null>(null);
  const toast = useToast();

  const kwMap = useMemo(() => new Map((keywords ?? []).map((k) => [k.id, k])), [keywords]);
  const index = useMemo(() => buildStoryIndex(stories ?? [], keywords ?? []), [stories, keywords]);
  const shown = useMemo(() => filterStories(index, q), [index, q]);

  const remove = async (s: Story) => {
    try {
      const deleted = await repo.deleteStory(s.id);
      toast({ message: 'Đã xóa chuyện.', actionLabel: 'Hoàn tác', onAction: () => repo.restoreStory(deleted) });
    } catch (e) {
      toast({ message: e instanceof Error ? e.message : 'Không xóa được.', tone: 'error' });
    }
  };
  const toForm = (s: Story): StoryForm => ({
    title: s.title, situation: s.situation, task: s.task, action: s.action, result: s.result,
    keywords: s.keywordIds.map((id) => kwMap.get(id)?.name).filter((x): x is string => !!x),
  });

  if (!stories || !keywords) return <p>Đang tải...</p>;
  return (
    <div className="stack">
      <div className="card">
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <div style={{ flex: '1 1 240px' }}>
            <TextField label="Tìm chuyện" type="search" value={query} placeholder="Tiêu đề, nội dung hoặc keyword, không cần dấu"
              onChange={(e) => setQuery(e.target.value)} />
          </div>
          <Button variant="primary" onClick={() => setEditing({ story: null, initial: EMPTY_STORY })}>Thêm chuyện</Button>
        </div>
      </div>
      {stories.length === 0 ? (
        <Empty>
          <p>Chưa có chuyện nào. Lưu một tình huống thật theo STAR để kể khi được hỏi "Hãy kể về một lần bạn...".</p>
          <Button variant="primary" onClick={() => setEditing({ story: null, initial: EMPTY_STORY })}>Thêm chuyện</Button>
        </Empty>
      ) : (
        <>
          <p className="muted" role="status" style={{ margin: 0 }}>{shown.length} / {stories.length} chuyện</p>
          {shown.length === 0 ? <Empty><p>Không có chuyện nào khớp.</p></Empty> : (
            <div className="grid-cards">
              {shown.map((s) => (
                <StoryCard key={s.id} story={s} keywords={kwMap}
                  onEdit={() => setEditing({ story: s, initial: toForm(s) })} onDelete={() => void remove(s)} />
              ))}
            </div>
          )}
        </>
      )}
      {editing && <StoryFormDrawer key={editing.story?.id ?? 'new'} story={editing.story} initial={editing.initial} onClose={() => setEditing(null)} />}
    </div>
  );
}

function StoryCard({ story, keywords, onEdit, onDelete }: { story: Story; keywords: Map<string, Keyword>; onEdit: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const names = story.keywordIds.map((id) => keywords.get(id)?.name).filter((x): x is string => !!x);
  return (
    <article className="card stack" style={{ gap: 'var(--space-2)' }} aria-label={`Chuyện: ${story.title}`}>
      {names.length > 0 && <div className="chips">{names.map((n) => <KeywordChip key={n} name={n} />)}</div>}
      <h3 style={{ margin: 0 }}>{story.title}</h3>
      {open ? (
        <dl className="star">
          {STAR_PARTS.map(([k, label]) => (
            <div key={k}>
              <dt>{label}</dt>
              <dd>{story[k]}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="clamp-2" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{story.situation}</p>
      )}
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="small muted">Sửa ngày {formatDateVi(story.updatedAt)}</span>
        <div className="row">
          <Button size="sm" variant="ghost" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Thu gọn' : 'Xem đủ'}</Button>
          <Button size="sm" onClick={onEdit}>Sửa</Button>
          <Button size="sm" variant="danger" onClick={onDelete}>Xóa</Button>
        </div>
      </div>
    </article>
  );
}

type Errors = Partial<Record<keyof StoryForm, string>>;
function validate(f: StoryForm): Errors {
  const r = storyFormSchema.safeParse(f);
  if (r.success) return {};
  const e: Errors = {};
  for (const i of r.error.issues) e[i.path[0] as keyof StoryForm] ??= i.message;
  return e;
}

function StoryFormDrawer({ story, initial, onClose }: { story: Story | null; initial: StoryForm; onClose: () => void }) {
  const keywords = useLive(() => repo.listKeywords(), []);
  const confirm = useConfirm();
  const toast = useToast();
  const [form, setForm] = useState(initial);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const errors = tried ? validate(form) : {};
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const kwNames = useMemo(() => (keywords ?? []).flatMap((k) => [k.name, ...k.aliases]).sort((a, b) => a.localeCompare(b, 'vi')), [keywords]);
  const set = <K extends keyof StoryForm>(k: K, v: StoryForm[K]) => setForm((f) => ({ ...f, [k]: v }));

  const requestClose = async () => {
    if (dirty && !saving) {
      const r = await confirm({ title: 'Đóng mà không lưu?', message: 'Nội dung bạn vừa nhập sẽ mất.', confirmLabel: 'Đóng, không lưu', danger: true, cancelLabel: 'Ở lại' });
      if (r !== 'ok') return;
    }
    onClose();
  };
  const submit = async () => {
    setTried(true);
    if (Object.keys(validate(form)).length) {
      setTimeout(() => (document.querySelector('.drawer [aria-invalid="true"]') as HTMLElement | null)?.focus(), 0);
      return;
    }
    setSaving(true);
    setSaveError('');
    try {
      const parsed = storyFormSchema.parse(form);
      await repo.saveStory({ ...parsed, ...(story ? { id: story.id } : {}) });
      toast({ message: story ? 'Đã lưu thay đổi.' : 'Đã lưu chuyện.' });
      onClose();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Trình duyệt không cho lưu dữ liệu. Hãy kiểm tra dung lượng hoặc thoát chế độ ẩn danh.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog variant="drawer" open onClose={() => void requestClose()} closeOnBackdrop={false} title={story ? 'Sửa chuyện' : 'Thêm chuyện'}
      footer={<>
        <Button onClick={() => void requestClose()}>Hủy</Button>
        <Button variant="primary" onClick={() => void submit()} disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu chuyện'}</Button>
      </>}>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
        {saveError && <div className="banner banner-error" role="alert">{saveError}</div>}
        <TextField label="Tiêu đề" value={form.title} onChange={(e) => set('title', e.target.value)} error={errors.title} maxLength={200} />
        <KeywordInput label="Keyword (không bắt buộc, tối đa 8)" value={form.keywords} onChange={(v) => set('keywords', v)} suggestions={kwNames}
          error={errors.keywords} hint="Nhấn Enter hoặc dấu phẩy sau mỗi keyword." />
        {STAR_PARTS.map(([k, label, hint]) => (
          <TextArea key={k} label={label} value={form[k]} onChange={(e) => set(k, e.target.value)} error={errors[k]} rows={4} maxLength={4000} hint={hint} />
        ))}
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Dialog>
  );
}
