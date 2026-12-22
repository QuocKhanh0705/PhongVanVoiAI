// Bộ câu hỏi mẫu (R-04): xem trước, chọn câu, nhập thành ghi chú. Câu đã có trong kho thì không nhập lại.
import { useMemo, useState } from 'react';
import { Dialog } from '../../ui/Dialog';
import { Badge, Button, KeywordChip } from '../../ui/components';
import { useToast } from '../../ui/Toast';
import { repo } from '../../db';
import { QUESTION_BANK } from '../../core/questionBank';
import { findDuplicateQuestion } from '../../core/search';
import { DIFFICULTY_LABELS, type Note } from '../../core/schemas';

export function QuestionBankDialog({ notes, onClose }: { notes: Note[]; onClose: () => void }) {
  const toast = useToast();
  const existing = useMemo(() => new Set(QUESTION_BANK.flatMap((q, i) => (findDuplicateQuestion(q.question, notes) ? [i] : []))), [notes]);
  const [picked, setPicked] = useState<Set<number>>(() => new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const available = QUESTION_BANK.map((_, i) => i).filter((i) => !existing.has(i));

  const toggle = (i: number) => setPicked((p) => {
    const n = new Set(p);
    if (n.has(i)) n.delete(i);
    else n.add(i);
    return n;
  });
  const importPicked = async () => {
    setSaving(true);
    setError('');
    try {
      const forms = [...picked].sort((a, b) => a - b).map((i) => QUESTION_BANK[i]!);
      await repo.createNotes(forms);
      toast({ message: `Đã nhập ${forms.length} câu vào Ghi chú.` });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không nhập được.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog variant="drawer" open onClose={onClose} title="Bộ câu hỏi mẫu IT Tester"
      footer={<>
        <Button onClick={onClose}>Đóng</Button>
        <Button variant="primary" disabled={picked.size === 0 || saving} onClick={() => void importPicked()}>
          {saving ? 'Đang nhập...' : `Nhập ${picked.size} câu`}
        </Button>
      </>}>
      <div className="stack" style={{ gap: 'var(--space-3)' }}>
        <div className="banner" role="note">
          <span>{QUESTION_BANK.length} câu do app soạn sẵn. Đọc lại và sửa đáp án theo kinh nghiệm thật của bạn trước khi học.</span>
        </div>
        {error && <div className="banner banner-error" role="alert">{error}</div>}
        <div className="row">
          <Button size="sm" disabled={available.length === 0} onClick={() => setPicked(new Set(available))}>Chọn tất cả ({available.length})</Button>
          <Button size="sm" variant="ghost" disabled={picked.size === 0} onClick={() => setPicked(new Set())}>Bỏ chọn</Button>
        </div>
        <ul className="bank-list">
          {QUESTION_BANK.map((q, i) => {
            const have = existing.has(i);
            const id = `bank-${i}`;
            return (
              <li key={i} className="card stack" style={{ gap: 'var(--space-2)' }}>
                <div className="bank-head">
                  <input type="checkbox" id={id} checked={picked.has(i)} disabled={have} onChange={() => toggle(i)} />
                  <label htmlFor={id}>{q.question}</label>
                </div>
                <div className="row">
                  {q.keywords.map((k) => <KeywordChip key={k} name={k} />)}
                  <Badge>{DIFFICULTY_LABELS[q.difficulty]}</Badge>
                  {have && <Badge tone="good">Đã có</Badge>}
                </div>
                <details>
                  <summary>Xem đáp án</summary>
                  <p style={{ margin: 'var(--space-2) 0 0', whiteSpace: 'pre-wrap' }}>{q.answer}</p>
                </details>
              </li>
            );
          })}
        </ul>
      </div>
    </Dialog>
  );
}
