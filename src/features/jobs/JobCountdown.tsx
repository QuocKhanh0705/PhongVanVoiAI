// Đếm ngược ngày phỏng vấn (B2-09): nhập ngày, chia keyword chưa nắm theo ngày còn lại.
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { repo } from '../../db';
import { Badge, Button, Card, TextField } from '../../ui/components';
import { useToast } from '../../ui/Toast';
import { countdownText, studyPlan, type PlanKeyword } from '../../core/countdown';
import { formatDateVi } from '../../core/dates';
import type { Job, Keyword, Note, StoredSession } from '../../core/schemas';

export function JobCountdown({ job, notes, sessions, keywords }: { job: Job; notes: Note[]; sessions: StoredSession[]; keywords: Keyword[] }) {
  const [today] = useState(() => repo.today());
  const [date, setDate] = useState(job.interviewDate ?? '');
  const [error, setError] = useState('');
  const toast = useToast();
  const plan = useMemo(() => studyPlan(job, keywords, notes, sessions, today), [job, keywords, notes, sessions, today]);

  const save = async (value: string | null) => {
    if (value !== null && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      setError('Hãy chọn ngày phỏng vấn.');
      return;
    }
    setError('');
    try {
      await repo.updateJob({ ...job, interviewDate: value });
      if (value === null) setDate('');
      toast({ message: value ? `Đã lưu ngày phỏng vấn ${formatDateVi(value)}.` : 'Đã xóa ngày phỏng vấn.' });
    } catch (e) {
      toast({ message: e instanceof Error ? e.message : 'Không lưu được.', tone: 'error' });
    }
  };

  return (
    <Card title="Đếm ngược" id="countdown">
      <form className="row" style={{ alignItems: 'flex-end' }} onSubmit={(e) => {
        e.preventDefault();
        void save(date);
      }}>
        <div style={{ minWidth: 0, flex: '1 1 12rem', maxWidth: '16rem' }}>
          <TextField label="Ngày phỏng vấn" type="date" value={date} onChange={(e) => setDate(e.target.value)} error={error || undefined} />
        </div>
        <div className="row">
          <Button type="submit" variant="primary">Lưu ngày</Button>
          {job.interviewDate && <Button onClick={() => void save(null)}>Xóa ngày</Button>}
        </div>
      </form>
      {plan && <PlanView plan={plan} noted={new Set(notes.flatMap((n) => n.keywordIds))} />}
    </Card>
  );
}

function PlanView({ plan, noted }: { plan: NonNullable<ReturnType<typeof studyPlan>>; noted: Set<string> }) {
  return (
    <div className="stack" style={{ gap: 'var(--space-2)', marginTop: 'var(--space-4)' }} data-testid="countdown-plan">
      <p className="stat" style={{ margin: 0 }}>{countdownText(plan.daysLeft)}</p>
      {plan.passed ? (
        <p className="muted" style={{ margin: 0 }}>Buổi phỏng vấn ngày {formatDateVi(plan.interviewDate)} đã qua. Nhập ngày mới nếu có vòng sau.</p>
      ) : plan.queue.length === 0 ? (
        <p style={{ margin: 0 }}>Mọi keyword của JD đã có ghi chú "Đã nắm". Hãy ôn tổng quát.</p>
      ) : (
        <>
          <p style={{ margin: 0 }}>
            Còn {plan.queue.length} keyword chưa nắm. Mỗi ngày học {plan.perDay} keyword
            {plan.daysLeft >= 2 ? ', ngày cuối ôn tổng quát.' : '.'}
          </p>
          <h3 style={{ margin: 'var(--space-2) 0 0' }}>Hôm nay học</h3>
          <TodayKeywords items={plan.today} noted={noted} />
        </>
      )}
    </div>
  );
}

export function TodayKeywords({ items, noted }: { items: PlanKeyword[]; noted: Set<string> }) {
  return (
    <ul className="today-list">
      {items.map((k) => (
        <li key={k.keywordId}>
          <Link className="kw kw-link" to={noted.has(k.keywordId) ? `/notes?q=${encodeURIComponent(k.name)}` : `/notes?new=1&keyword=${encodeURIComponent(k.name)}`}
            aria-label={noted.has(k.keywordId) ? `Mở ghi chú ${k.name}` : `Tạo ghi chú ${k.name}`}>{k.name}</Link>
          {k.importance === 'must' ? <Badge tone="review">Bắt buộc</Badge> : <Badge>Điểm cộng</Badge>}
          <span className="small muted">{k.score === null ? 'chưa được hỏi' : `${k.score} điểm`}</span>
        </li>
      ))}
    </ul>
  );
}
