// Lịch sử phiên: mở lại, xóa có Hoàn tác 5 giây (B3-11).
import { Link } from 'react-router';
import { repo } from '../../db';
import { Badge, Button, Card } from '../../ui/components';
import { useToast } from '../../ui/Toast';
import { formatDateVi } from '../../core/dates';
import type { StoredSession } from '../../core/schemas';

export function History({ sessions }: { sessions: StoredSession[] }) {
  const toast = useToast();
  const remove = async (s: StoredSession) => {
    const deleted = await repo.deleteSession(s.sessionId);
    toast({ message: 'Đã xóa phiên.', actionLabel: 'Hoàn tác', onAction: () => repo.restoreSession(deleted) });
  };
  return (
    <Card title={`Lịch sử phiên (${sessions.length})`} id="history">
      {sessions.length === 0 ? <p className="muted">Không có phiên nào khớp bộ lọc.</p> : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {sessions.map((s) => (
            <li key={s.sessionId} className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap', padding: 'var(--space-2) 0', borderBottom: '1px solid var(--border)' }}>
              <div style={{ minWidth: 0 }}>
                <Link to={`/sessions/${encodeURIComponent(s.sessionId)}`}>{s.data.role} {s.data.level}</Link>
                {' '}<strong>{s.data.overallScore} điểm</strong>
                {s.isSample && <> <Badge tone="accent">Mẫu</Badge></>}
                <div className="small muted">{formatDateVi(s.date)} · {s.data.questions.length}/{s.data.plannedQuestions} câu · {s.data.aiTool}</div>
              </div>
              <Button size="sm" variant="danger" aria-label={`Xóa phiên ${formatDateVi(s.date)} ${s.data.role}`} onClick={() => void remove(s)}>Xóa</Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
