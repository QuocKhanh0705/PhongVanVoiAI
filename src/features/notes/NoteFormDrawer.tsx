// Form thêm/sửa ghi chú trong ngăn bên (B1-01, B1-02, B1-07). Lỗi hiện ngay tại trường.
import { useMemo, useState } from 'react';
import { Dialog, useConfirm } from '../../ui/Dialog';
import { Button, Choices, KeywordInput, TextArea, TextField } from '../../ui/components';
import {
  DIFFICULTY_LABELS, MASTERY_LABELS, noteFormSchema, type Difficulty, type Mastery, type Note, type NoteForm,
} from '../../core/schemas';
import { findDuplicateQuestion } from '../../core/search';
import { repo } from '../../db';
import { useLive } from '../../ui/useLive';
import { useToast } from '../../ui/Toast';

export const EMPTY_NOTE_FORM: NoteForm = {
  keywords: [], question: '', answer: '', industry: 'IT', role: 'Tester', difficulty: 'basic', mastery: 'new', source: '', privateNote: '',
};

const DIFFS = (Object.keys(DIFFICULTY_LABELS) as Difficulty[]).map((value) => ({ value, label: DIFFICULTY_LABELS[value] }));
const MASTS = (Object.keys(MASTERY_LABELS) as Mastery[]).map((value) => ({ value, label: MASTERY_LABELS[value] }));

type Errors = Partial<Record<keyof NoteForm, string>>;

function validate(f: NoteForm): Errors {
  const r = noteFormSchema.safeParse(f);
  if (r.success) return {};
  const e: Errors = {};
  for (const i of r.error.issues) {
    const k = i.path[0] as keyof NoteForm;
    e[k] ??= i.message;
  }
  return e;
}

/** Giá trị form từ một ghi chú có sẵn. */
export function noteToForm(note: Note, keywords: ReadonlyMap<string, { name: string }>): NoteForm {
  return {
    keywords: note.keywordIds.map((id) => keywords.get(id)?.name).filter((x): x is string => !!x),
    question: note.question, answer: note.answer, industry: note.industry, role: note.role,
    difficulty: note.difficulty, mastery: note.mastery, source: note.source ?? '', privateNote: note.privateNote ?? '',
  };
}

export interface NoteFormDrawerProps {
  /** Chỉ gắn component khi cần mở; đóng thì gỡ ra. */
  onClose: () => void;
  /** Sửa ghi chú có sẵn. */
  note?: Note | null;
  /** Giá trị ban đầu của form. */
  initial: NoteForm;
  /** Nội dung do AI soạn: hiện nhắc "AI soạn, cần kiểm lại". */
  aiDraft?: boolean;
  /** Lưu gợi ý của JD thành ghi chú. */
  link?: { jobId: string; suggestionId: string };
  onSaved?: (n: Note) => void;
}

export function NoteFormDrawer({ onClose, note, initial, aiDraft, link, onSaved }: NoteFormDrawerProps) {
  const keywords = useLive(() => repo.listKeywords(), []);
  const notes = useLive(() => repo.listNotes(), []);
  const confirm = useConfirm();
  const toast = useToast();
  const [form, setForm] = useState<NoteForm>(initial);
  const [tried, setTried] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  const errors = tried ? validate(form) : {};
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const duplicate = useMemo(
    () => (form.question.trim().length >= 10 && notes ? findDuplicateQuestion(form.question, notes, note?.id) : null),
    [form.question, notes, note?.id],
  );
  const kwNames = useMemo(() => (keywords ?? []).flatMap((k) => [k.name, ...k.aliases]).sort((a, b) => a.localeCompare(b, 'vi')), [keywords]);
  const set = <K extends keyof NoteForm>(k: K, v: NoteForm[K]) => setForm((f) => ({ ...f, [k]: v }));

  const requestClose = async () => {
    if (dirty && !saving) {
      const r = await confirm({ title: 'Đóng mà không lưu?', message: 'Nội dung bạn vừa nhập sẽ mất.', confirmLabel: 'Đóng, không lưu', danger: true, cancelLabel: 'Ở lại' });
      if (r !== 'ok') return;
    }
    onClose();
  };

  const submit = async () => {
    setTried(true);
    const e = validate(form);
    if (Object.keys(e).length) {
      // Đưa focus tới trường lỗi đầu tiên.
      setTimeout(() => (document.querySelector('.drawer [aria-invalid="true"]') as HTMLElement | null)?.focus(), 0);
      return;
    }
    setSaving(true);
    setSaveError('');
    try {
      const parsed = noteFormSchema.parse(form);
      const saved = note ? await repo.updateNote(note.id, parsed) : await repo.createNote(parsed, link);
      toast({ message: note ? 'Đã lưu thay đổi.' : 'Đã lưu ghi chú.' });
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Trình duyệt không cho lưu dữ liệu. Hãy kiểm tra dung lượng hoặc thoát chế độ ẩn danh.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      variant="drawer"
      open
      onClose={() => void requestClose()}
      closeOnBackdrop={false}
      title={note ? 'Sửa ghi chú' : 'Thêm ghi chú'}
      footer={
        <>
          <Button onClick={() => void requestClose()}>Hủy</Button>
          <Button variant="primary" onClick={() => void submit()} disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu ghi chú'}</Button>
        </>
      }
    >
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
        {aiDraft && (
          <div className="banner" role="note"><strong>AI soạn, cần kiểm lại.</strong> Đọc kỹ và sửa đáp án trước khi lưu.</div>
        )}
        {saveError && <div className="banner banner-error" role="alert">{saveError}</div>}
        <KeywordInput
          label="Keyword (1-8)"
          value={form.keywords}
          onChange={(v) => set('keywords', v)}
          suggestions={kwNames}
          error={errors.keywords}
          hint="Nhấn Enter hoặc dấu phẩy sau mỗi keyword."
        />
        <TextArea label="Câu hỏi" value={form.question} onChange={(e) => set('question', e.target.value)} error={errors.question} rows={3} maxLength={500} hint={`${form.question.trim().length}/500 ký tự, tối thiểu 10.`} />
        {duplicate && (
          <div className="banner" role="status">
            <span>Đã có ghi chú với câu hỏi giống hệt: <strong>{duplicate.question}</strong>. Bạn vẫn có thể lưu.</span>
          </div>
        )}
        <TextArea label="Đáp án" value={form.answer} onChange={(e) => set('answer', e.target.value)} error={errors.answer} rows={7} hint="Tối thiểu 20 ký tự." />
        <div className="form-grid cols-2">
          <TextField label="Ngành" value={form.industry} onChange={(e) => set('industry', e.target.value)} error={errors.industry} />
          <TextField label="Vị trí" value={form.role} onChange={(e) => set('role', e.target.value)} error={errors.role} />
        </div>
        <Choices<Difficulty> legend="Độ khó" name="difficulty" value={form.difficulty} options={DIFFS} onChange={(v) => set('difficulty', v)} />
        <Choices<Mastery> legend="Mức độ thuộc" name="mastery" value={form.mastery} options={MASTS} onChange={(v) => set('mastery', v)} />
        <TextField label="Nguồn (không bắt buộc)" value={form.source ?? ''} onChange={(e) => set('source', e.target.value)} />
        <TextArea label="Ghi chú riêng (không bắt buộc)" value={form.privateNote ?? ''} onChange={(e) => set('privateNote', e.target.value)} rows={2} />
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Dialog>
  );
}
