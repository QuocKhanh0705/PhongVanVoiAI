// Ôn tập bằng thẻ ghi nhớ (R-01): hiện câu hỏi, lật ra đáp án, chọn Quên hoặc Nhớ. Lịch theo docs/02-du-lieu.md mục 6.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { repo } from '../../db';
import { useLive } from '../../ui/useLive';
import { Badge, Button, Empty, KeywordChip } from '../../ui/components';
import { useToast } from '../../ui/Toast';
import { dueCards, forget, nextReviewText, remember, type SrsState } from '../../core/srs';
import { formatDateVi } from '../../core/dates';
import { MASTERY_LABELS, type Keyword, type Note } from '../../core/schemas';
import { masteryTone } from '../notes/NotesPage';

export function ReviewPage() {
  const [today] = useState(() => repo.today());
  const notes = useLive(() => repo.listNotes(), []);
  const keywords = useLive(() => repo.listKeywords(), []);
  const kwMap = useMemo(() => new Map((keywords ?? []).map((k) => [k.id, k])), [keywords]);
  const due = useMemo(() => dueCards(notes ?? [], today), [notes, today]);
  const [done, setDone] = useState(0);
  const toast = useToast();
  const current = due[0];

  const nextDue = useMemo(() => {
    const later = (notes ?? []).map((n) => n.dueDate).filter((d): d is string => d !== null && d > today).sort();
    return later[0] ?? null;
  }, [notes, today]);

  const grade = async (note: Note, next: SrsState) => {
    const before = { srsStep: note.srsStep, dueDate: note.dueDate, mastery: note.mastery };
    try {
      await repo.saveReview(note.id, next);
      setDone((d) => d + 1);
      toast({
        message: nextReviewText(next, today),
        actionLabel: 'Hoàn tác',
        onAction: async () => {
          await repo.saveReview(note.id, before);
          setDone((d) => Math.max(0, d - 1));
        },
      });
    } catch (e) {
      toast({ message: e instanceof Error ? e.message : 'Không lưu được.', tone: 'error' });
    }
  };

  if (!notes || !keywords) return null;
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Ôn tập</h1>
          <p className="muted" role="status" style={{ margin: 0 }}>
            {due.length ? `${due.length} thẻ đến hạn hôm nay.` : 'Không còn thẻ đến hạn hôm nay.'}
            {done > 0 && ` Đã ôn ${done} thẻ.`}
          </p>
        </div>
      </div>
      {notes.length === 0 ? (
        <Empty>
          <p>Lưu câu hỏi đầu tiên bạn muốn nhớ.</p>
          <Link className="btn btn-primary" to="/notes?new=1">Thêm ghi chú</Link>
        </Empty>
      ) : current ? (
        <ReviewCard key={current.id} note={current} keywords={kwMap} today={today} focusOnMount={done > 0} onGrade={(n, s) => void grade(n, s)} />
      ) : (
        <Empty>
          <p>{done > 0 ? 'Xong thẻ hôm nay. Mai quay lại nhé!' : 'Hôm nay không có thẻ nào cần ôn.'}</p>
          {nextDue && <p className="muted">Thẻ tiếp theo đến hạn ngày {formatDateVi(nextDue)}.</p>}
          <Link className="btn" to="/notes">Xem ghi chú</Link>
        </Empty>
      )}
    </>
  );
}

function ReviewCard({ note, keywords, today, focusOnMount, onGrade }: {
  note: Note; keywords: Map<string, Keyword>; today: string; focusOnMount: boolean; onGrade: (n: Note, s: SrsState) => void;
}) {
  const [flipped, setFlipped] = useState(false);
  const flipBtn = useRef<HTMLButtonElement>(null);
  const answer = useRef<HTMLDivElement>(null);
  const names = note.keywordIds.map((id) => keywords.get(id)?.name).filter((x): x is string => !!x);
  const ifRemember = remember(note.srsStep, today);
  const ifForget = forget(today);

  useEffect(() => {
    if (focusOnMount) flipBtn.current?.focus();
  }, [focusOnMount]);
  useEffect(() => {
    if (flipped) answer.current?.focus();
  }, [flipped]);

  return (
    <article className="card stack review-card" aria-label="Thẻ ôn tập">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div className="chips">{names.map((n) => <KeywordChip key={n} name={n} />)}</div>
        <Badge tone={masteryTone(note.mastery)}>{MASTERY_LABELS[note.mastery]}</Badge>
      </div>
      <h2 style={{ margin: 0 }}>{note.question}</h2>
      {!flipped ? (
        <div>
          <button ref={flipBtn} type="button" className="btn btn-primary" onClick={() => setFlipped(true)}>Lật thẻ</button>
        </div>
      ) : (
        <>
          <div ref={answer} tabIndex={-1} className="review-answer" aria-label="Đáp án">
            <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{note.answer}</p>
            {note.privateNote && <p className="muted small" style={{ margin: 'var(--space-2) 0 0' }}>Ghi chú riêng: {note.privateNote}</p>}
          </div>
          <div className="review-actions">
            <div className="stack" style={{ gap: 'var(--space-1)' }}>
              <Button variant="danger" onClick={() => onGrade(note, ifForget)}>Quên</Button>
              <span className="small muted">{nextReviewText(ifForget, today)}</span>
            </div>
            <div className="stack" style={{ gap: 'var(--space-1)' }}>
              <Button variant="primary" onClick={() => onGrade(note, ifRemember)}>Nhớ</Button>
              <span className="small muted">{nextReviewText(ifRemember, today)}</span>
            </div>
          </div>
        </>
      )}
    </article>
  );
}
