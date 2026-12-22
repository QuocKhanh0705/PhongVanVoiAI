// Dashboard (B3-01 đến B3-14).
import { useMemo, useState } from 'react';
import { repo } from '../../db';
import { useLive } from '../../ui/useLive';
import { Button, Card } from '../../ui/components';
import { useToast } from '../../ui/Toast';
import { History } from './History';
import { SessionImporter, useSessionImporter } from './SessionImporter';
import { buildSampleSessions } from './sampleData';
import { TodayCard } from './TodayCard';
import { StartInterviewDialog } from './StartInterviewDialog';
import { AnswerStyleCard, Filters, KeywordBars, RadarCard, StatTiles, TrendCard, WeakCards } from './Sections';
import {
  answerStyle, filterSessions, overview, radar, trend, weakKeywords, DEFAULT_DASHBOARD_FILTER, type DashboardFilter,
} from '../../core/dashboard';
import { keywordScores } from '../../core/keywordScores';
import { findKeyword } from '../../core/keywords';

export function DashboardPage() {
  const sessions = useLive(() => repo.listSessions(), []);
  const keywords = useLive(() => repo.listKeywords(), []);
  const notes = useLive(() => repo.listNotes(), []);
  const importer = useSessionImporter();
  const [startOpen, setStartOpen] = useState(false);
  const [filter, setFilter] = useState<DashboardFilter>(DEFAULT_DASHBOARD_FILTER);
  const roles = useMemo(() => [...new Set((sessions ?? []).map((s) => s.data.role))].sort((a, b) => a.localeCompare(b, 'vi')), [sessions]);
  const stats = useMemo(() => {
    const list = filterSessions(sessions ?? [], filter, new Date());
    const kws = keywords ?? [];
    return {
      list,
      overview: overview(list),
      radar: radar(list),
      trend: trend(list),
      keywords: keywordScores(list, kws),
      weak: weakKeywords(list, kws),
      style: answerStyle(list),
    };
  }, [sessions, filter, keywords]);
  const hasNote = (name: string) => {
    const k = findKeyword(name, keywords ?? []);
    return !!k && (notes ?? []).some((n) => n.keywordIds.includes(k.id));
  };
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
          <Button variant="primary" onClick={() => setStartOpen(true)}>Bắt đầu phỏng vấn</Button>
          <SessionImporter importer={importer} />
        </div>
        {startOpen && <StartInterviewDialog onClose={() => setStartOpen(false)} onPaste={() => importer.setPasteOpen(true)} />}
      </div>
      <TodayCard />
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
          <Filters value={filter} onChange={setFilter} roles={roles} />
          <StatTiles o={stats.overview} weakCount={stats.weak.length} />
          <WeakCards items={stats.weak} hasNote={hasNote} />
          <div className="grid-2">
            <RadarCard latest={stats.radar.latest} previous={stats.radar.previous} />
            <TrendCard points={stats.trend} />
          </div>
          <KeywordBars items={stats.keywords} />
          <AnswerStyleCard s={stats.style} />
          <History sessions={[...stats.list].reverse()} />
        </div>
      )}
    </>
  );
}
