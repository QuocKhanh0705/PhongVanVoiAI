// Dashboard (B3-01 đến B3-14).
import { repo } from '../../db';
import { useLive } from '../../ui/useLive';
import { Button, Card } from '../../ui/components';
import { useToast } from '../../ui/Toast';
import { History } from './History';
import { SessionImporter, useSessionImporter } from './SessionImporter';
import { buildSampleSessions } from './sampleData';

export function DashboardPage() {
  const sessions = useLive(() => repo.listSessions(), []);
  const importer = useSessionImporter();
  const toast = useToast();

  const loadSamples = async () => {
    for (const s of buildSampleSessions()) await repo.putSession(s);
  };
  const clearSamples = async () => {
    const n = await repo.deleteSamples();
    toast({ message: `Đã xóa ${n} phiên mẫu.` });
  };
  const hasSample = sessions?.some((s) => s.isSample);

  return (
    <>
      <div className="page-head">
        <h1>Dashboard</h1>
        <div className="row">
          <SessionImporter importer={importer} />
        </div>
      </div>
      {!sessions ? <p>Đang tải...</p> : sessions.length === 0 ? (
        <Card title="Bắt đầu" className="empty" headingLevel={2}>
          <p>Chưa có buổi phỏng vấn nào. Hãy thử một buổi 5 câu, rồi nạp file kết quả vào đây.</p>
          <ol style={{ textAlign: 'left', maxWidth: 520, margin: '0 auto var(--space-4)' }}>
            <li>Mở phòng phỏng vấn (artifact trên Claude) hoặc phỏng vấn trong khung chat.</li>
            <li>Trả lời các câu hỏi, cuối buổi tải file <code>.md</code>.</li>
            <li>Kéo file vào trang này hoặc bấm Nạp file.</li>
          </ol>
          <Button onClick={() => void loadSamples()}>Xem dữ liệu mẫu</Button>
        </Card>
      ) : (
        <div className="stack">
          {hasSample && (
            <div className="banner" role="status">
              <span>Bạn đang xem <strong>dữ liệu mẫu</strong>. Dữ liệu này không vào file sao lưu.</span>
              <Button size="sm" onClick={() => void clearSamples()}>Xóa dữ liệu mẫu</Button>
            </div>
          )}
          <History sessions={sessions} />
        </div>
      )}
    </>
  );
}
