// Kết quả một JD: mức sẵn sàng, hai nhóm Đã có / Chưa có (B2-03 đến B2-08).
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { repo } from '../../db';
import { useLive } from '../../ui/useLive';
import { Badge, Button, Card, copyText, KeywordChip } from '../../ui/components';
import { useToast } from '../../ui/Toast';
import { useConfirm } from '../../ui/Dialog';
import { buildJobView, jobKeywordLines, type JobKeywordView } from '../../core/jd';
import { DIFFICULTY_LABELS, MASTERY_LABELS, type Job } from '../../core/schemas';
import { formatDateVi } from '../../core/dates';
import { EMPTY_NOTE_FORM, NoteFormDrawer } from '../notes/NoteFormDrawer';
import { masteryTone } from '../notes/NotesPage';
import { JobCountdown } from './JobCountdown';
import { CvCompare } from './CvCompare';

type Draft = { keyword: string; suggestion?: Job['suggestions'][number] };

export function JobDetailPage() {
  const { id = '' } = useParams();
  const job = useLive(() => repo.getJob(id).then((j) => j ?? null), [id]);
  const keywords = useLive(() => repo.listKeywords(), []);
  const notes = useLive(() => repo.listNotes(), []);
  const sessions = useLive(() => repo.listSessions(), []);
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Draft | null>(null);
  const view = useMemo(() => (job && keywords && notes ? buildJobView(job, keywords, notes) : null), [job, keywords, notes]);

  if (job === null) {
    return (
      <>
        <div className="page-head"><h1>Không tìm thấy JD</h1></div>
        <Link to="/jobs">Về danh sách JD</Link>
      </>
    );
  }
  if (!job || !view || !keywords || !sessions) return <p>Đang tải...</p>;

  const copyKeywords = async () => {
    const ok = await copyText(jobKeywordLines(job, keywords));
    toast(ok ? { message: 'Đã sao chép keyword. Dán vào ô "Keyword ưu tiên" của phòng phỏng vấn.' } : { message: 'Trình duyệt chặn sao chép.', tone: 'error' });
  };
  const remove = async () => {
    const r = await confirm({ title: 'Xóa JD này?', message: 'Ghi chú và keyword vẫn được giữ.', confirmLabel: 'Xóa JD', danger: true });
    if (r !== 'ok') return;
    const deleted = await repo.deleteJob(job.id);
    navigate('/jobs');
    toast({ message: 'Đã xóa JD.', actionLabel: 'Hoàn tác', onAction: () => repo.restoreJob(deleted) });
  };
  const title = [job.company || 'Không rõ công ty', [job.role, job.level].filter(Boolean).join(' ')].filter(Boolean).join(' · ');

  return (
    <>
      <div className="page-head">
        <div>
          <p className="small muted" style={{ margin: 0 }}><Link to="/jobs">Quét JD</Link> / chi tiết</p>
          <h1>{title}</h1>
          <p className="muted" style={{ margin: 0 }}>Quét ngày {formatDateVi(job.scannedAt)}</p>
        </div>
        <div className="row">
          <Button variant="primary" onClick={() => void copyKeywords()}>Sao chép keyword để phỏng vấn</Button>
          <Button variant="danger" onClick={() => void remove()}>Xóa JD</Button>
        </div>
      </div>

      <div className="stack">
        <Card title="Mức sẵn sàng">
          <p className="stat" style={{ margin: 0 }}>{view.readiness === null ? '-' : `${view.readiness}%`}</p>
          <p className="muted" style={{ margin: 0 }}>
            {view.has.filter((v) => v.mastered).length}/{view.has.length + view.missing.length} keyword có ghi chú "Đã nắm".
          </p>
        </Card>

        <JobCountdown key={job.id} job={job} notes={notes ?? []} sessions={sessions} keywords={keywords} />

        <div className="grid-2">
          <Card title={`Đã có (${view.has.length})`} id="has">
            {view.has.length === 0 ? <p className="muted">Chưa keyword nào có ghi chú.</p> : (
              <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 'var(--space-2)' }}>
                {view.has.map((v) => <HasItem key={v.keyword.id} v={v} />)}
              </ul>
            )}
          </Card>
          <Card title={`Chưa có (${view.missing.length})`} id="missing">
            {view.missing.length === 0 ? <p className="muted">Mọi keyword đều đã có ghi chú.</p> : (
              <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 'var(--space-4)' }}>
                {view.missing.map((v) => (
                  <li key={v.keyword.id} className="stack" style={{ gap: 'var(--space-2)' }}>
                    <div className="row"><KeywordChip name={v.keyword.name} />{v.importance === 'must' ? <Badge tone="accent">Bắt buộc</Badge> : <Badge>Điểm cộng</Badge>}</div>
                    {v.suggestions.map((s) => (
                      <div key={s.id} className="card" style={{ padding: 'var(--space-3)', boxShadow: 'none' }}>
                        <p style={{ margin: 0, fontWeight: 600 }}>{s.question}</p>
                        <p className="small" style={{ margin: 'var(--space-1) 0', whiteSpace: 'pre-wrap' }}>{s.answer}</p>
                        <div className="row" style={{ justifyContent: 'space-between' }}>
                          <span className="small muted">AI soạn, cần kiểm lại · {DIFFICULTY_LABELS[s.difficulty]}</span>
                          <Button size="sm" onClick={() => setDraft({ keyword: v.keyword.name, suggestion: s })}>Lưu thành ghi chú</Button>
                        </div>
                      </div>
                    ))}
                    {v.suggestions.length === 0 && (
                      <div><Button size="sm" onClick={() => setDraft({ keyword: v.keyword.name })}>Tạo ghi chú</Button></div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <CvCompare key={`cv-${job.id}`} jd={job.content} />
      </div>

      {draft && (
        <NoteFormDrawer
          onClose={() => setDraft(null)}
          aiDraft={!!draft.suggestion}
          {...(draft.suggestion ? { link: { jobId: job.id, suggestionId: draft.suggestion.id } } : {})}
          initial={{
            ...EMPTY_NOTE_FORM,
            keywords: [draft.keyword],
            question: draft.suggestion?.question ?? '',
            answer: draft.suggestion?.answer ?? '',
            difficulty: draft.suggestion?.difficulty ?? 'basic',
            role: job.role || EMPTY_NOTE_FORM.role,
            source: draft.suggestion ? `AI gợi ý khi quét JD ${job.company}`.trim() : '',
          }}
        />
      )}
    </>
  );
}

function HasItem({ v }: { v: JobKeywordView }) {
  return (
    <li>
      <details>
        <summary>
          <KeywordChip name={v.keyword.name} />
          {v.importance === 'must' ? <Badge tone="accent">Bắt buộc</Badge> : <Badge>Điểm cộng</Badge>}
          {v.mastered ? <Badge tone="good">Đã nắm</Badge> : <Badge tone="review">Chưa nắm</Badge>}
          <span className="small muted">{v.notes.length} ghi chú</span>
        </summary>
        <div className="stack" style={{ gap: 'var(--space-2)', padding: 'var(--space-2) 0 var(--space-2) var(--space-4)' }}>
          {v.notes.map((n) => (
            <div key={n.id}>
              <p style={{ margin: 0, fontWeight: 600 }}>{n.question} <Badge tone={masteryTone(n.mastery)}>{MASTERY_LABELS[n.mastery]}</Badge></p>
              <p className="small" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{n.answer}</p>
            </div>
          ))}
        </div>
      </details>
    </li>
  );
}
