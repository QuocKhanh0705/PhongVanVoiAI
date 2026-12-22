// Việc hôm nay (R-02): số thẻ đến hạn và keyword cần học hôm nay theo đếm ngược của từng JD.
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { repo } from '../../db';
import { useLive } from '../../ui/useLive';
import { Card } from '../../ui/components';
import { dueCards } from '../../core/srs';
import { countdownText, studyPlan } from '../../core/countdown';
import { formatDateVi } from '../../core/dates';
import { TodayKeywords } from '../jobs/JobCountdown';

export function TodayCard() {
  const [today] = useState(() => repo.today());
  const notes = useLive(() => repo.listNotes(), []);
  const jobs = useLive(() => repo.listJobs(), []);
  const keywords = useLive(() => repo.listKeywords(), []);
  const sessions = useLive(() => repo.listSessions(), []);
  const plans = useMemo(() => {
    if (!jobs || !keywords || !notes || !sessions) return [];
    return jobs
      .map((job) => ({ job, plan: studyPlan(job, keywords, notes, sessions, today) }))
      .filter((x): x is { job: typeof x.job; plan: NonNullable<typeof x.plan> } => !!x.plan && !x.plan.passed)
      .sort((a, b) => a.plan.daysLeft - b.plan.daysLeft);
  }, [jobs, keywords, notes, sessions, today]);
  const noted = useMemo(() => new Set((notes ?? []).flatMap((n) => n.keywordIds)), [notes]);

  if (!notes || !jobs) return null;
  if (notes.length === 0 && plans.length === 0) return null;
  const due = dueCards(notes, today).length;

  return (
    <div className="today-wrap">
    <Card title="Việc hôm nay" id="today">
      <div className="stack" style={{ gap: 'var(--space-4)' }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <p style={{ margin: 0 }} data-testid="due-count">
            {due ? <><strong>{due}</strong> thẻ đến hạn ôn.</> : 'Không có thẻ nào đến hạn ôn.'}
          </p>
          {due > 0 && <Link className="btn btn-sm btn-primary" to="/review">Ôn ngay</Link>}
        </div>
        {plans.map(({ job, plan }) => {
          const title = [job.company || 'Không rõ công ty', [job.role, job.level].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
          return (
            <section key={job.id} aria-label={`Đếm ngược: ${title}`} className="stack" style={{ gap: 'var(--space-2)' }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <h3 style={{ margin: 0 }}><Link to={`/jobs/${job.id}`}>{title}</Link></h3>
                <span><strong>{countdownText(plan.daysLeft)}</strong> <span className="small muted">({formatDateVi(plan.interviewDate)})</span></span>
              </div>
              {plan.today.length ? <TodayKeywords items={plan.today} noted={noted} /> : <p className="muted" style={{ margin: 0 }}>Mọi keyword đã nắm. Hãy ôn tổng quát.</p>}
            </section>
          );
        })}
      </div>
    </Card>
    </div>
  );
}
