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
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th scope="col">Ngày</th><th scope="col">Phiên</th><th scope="col">Điểm</th><th scope="col"><span className="sr-only">Thao tác</span></th></tr>
            </thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.sessionId}>
                  <td>{formatDateVi(s.date)}</td>
                  <td>
                    <Link to={`/sessions/${encodeURIComponent(s.sessionId)}`}>{s.data.role} {s.data.level}</Link>
                    {' '}<span className="small muted">{s.data.questions.length}/{s.data.plannedQuestions} câu · {s.data.aiTool}</span>
                    {s.isSample && <> <Badge tone="accent">Mẫu</Badge></>}
                  </td>
                  <td>{s.data.overallScore}</td>
                  <td><Button size="sm" variant="danger" aria-label={`Xóa phiên ${formatDateVi(s.date)} ${s.data.role}`} onClick={() => void remove(s)}>Xóa</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
