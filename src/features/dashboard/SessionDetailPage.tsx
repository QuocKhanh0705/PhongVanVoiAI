// Mở lại toàn bộ nội dung một phiên (B3-11). Markdown qua DOMPurify.
import { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { repo } from '../../db';
import { useLive } from '../../ui/useLive';
import { Badge, Button, Card, downloadFile } from '../../ui/components';
import { useToast } from '../../ui/Toast';
import { renderMarkdown } from '../../ui/markdown';
import { parseSession } from '../../core/markdown';
import { formatDateVi } from '../../core/dates';

export function SessionDetailPage() {
  const { id = '' } = useParams();
  const session = useLive(() => repo.getSession(id).then((s) => s ?? null), [id]);
  const navigate = useNavigate();
  const toast = useToast();
  const html = useMemo(() => (session ? renderMarkdown(session.rawMarkdown) : ''), [session]);
  const recalculated = useMemo(() => {
    if (!session) return false;
    try {
      return parseSession(session.rawMarkdown).recalculated;
    } catch {
      return false;
    }
  }, [session]);

  if (session === null) return <><div className="page-head"><h1>Không tìm thấy phiên</h1></div><Link to="/">Về Dashboard</Link></>;
  if (!session) return <p>Đang tải...</p>;

  const remove = async () => {
    const deleted = await repo.deleteSession(session.sessionId);
    navigate('/');
    toast({ message: 'Đã xóa phiên.', actionLabel: 'Hoàn tác', onAction: () => repo.restoreSession(deleted) });
  };
  const refs = session.data.questions.filter((q) => q.referenceAnswer?.trim());
  const fileName = `interview_${session.sessionId.replace(/[^a-z0-9-]/gi, '-').slice(0, 60)}.md`;

  return (
    <>
      <div className="page-head">
        <div>
          <p className="small muted" style={{ margin: 0 }}><Link to="/">Dashboard</Link> / phiên</p>
          <h1>{session.data.role} {session.data.level}, {formatDateVi(session.date)}</h1>
          <p style={{ margin: 0 }}>
            Điểm phiên: <strong>{session.data.overallScore}/100</strong> {session.isSample && <Badge tone="accent">Dữ liệu mẫu</Badge>}
          </p>
          {recalculated && <p className="muted" style={{ margin: 0 }}>Điểm đã được tính lại.</p>}
        </div>
        <div className="row">
          <Button onClick={() => downloadFile(fileName, session.rawMarkdown, 'text/markdown;charset=utf-8')}>Tải file .md</Button>
          <Button variant="danger" onClick={() => void remove()}>Xóa phiên</Button>
        </div>
      </div>
      {refs.length > 0 && (
        <div style={{ marginBottom: 'var(--space-4)' }}>
          <Card title="Đáp án tham khảo" id="refs">
            <p className="small muted" style={{ marginTop: 0 }}>AI soạn, cần kiểm lại.</p>
            <div className="stack">
              {refs.map((q) => (
                <div key={q.no}>
                  <h3 style={{ margin: 0 }}>Câu {q.no}: {q.question}</h3>
                  <p className="muted small" style={{ margin: 0 }}>{q.status === 'skipped' ? 'Đã bỏ qua' : `${q.score} điểm`}</p>
                  <p style={{ whiteSpace: 'pre-wrap', margin: 'var(--space-1) 0 0' }}>{q.referenceAnswer}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
      <article className="card prose" aria-label="Nội dung phiên" dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}
