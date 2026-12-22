// Các khu vực của Dashboard.
import { useState } from 'react';
import { Link } from 'react-router';
import { Badge, Button, Card, KeywordChip, SelectField, copyText } from '../../ui/components';
import { useToast } from '../../ui/Toast';
import { ChartCanvas } from '../../ui/charts';
import { CRITERIA, type Criterion } from '../../core/scoring';
import type { AnswerStyle, CriteriaAvg, DashboardFilter, Overview, WeakKeyword } from '../../core/dashboard';
import type { KeywordScore } from '../../core/keywordScores';
import { formatDateVi } from '../../core/dates';
import { LEVELS } from '../../core/schemas';

export const WEB_LABELS: Record<Criterion, string> = {
  knowledge: 'Kiến thức', depth: 'Chiều sâu', clarity: 'Rõ ràng', relevance: 'Đúng trọng tâm', confidence: 'Tự tin (đo qua cách viết)',
};

export function Filters({ value, onChange, roles }: { value: DashboardFilter; onChange: (f: DashboardFilter) => void; roles: string[] }) {
  return (
    <div className="card" role="search" aria-label="Bộ lọc">
      <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))' }}>
        <SelectField label="Vị trí" value={value.role} onChange={(e) => onChange({ ...value, role: e.target.value })}
          options={[{ value: '', label: 'Tất cả' }, ...roles.map((r) => ({ value: r, label: r }))]} />
        <SelectField label="Cấp độ" value={value.level} onChange={(e) => onChange({ ...value, level: e.target.value })}
          options={[{ value: '', label: 'Tất cả' }, ...LEVELS.map((l) => ({ value: l, label: l }))]} />
        <SelectField label="Thời gian" value={value.range} onChange={(e) => onChange({ ...value, range: e.target.value as DashboardFilter['range'] })}
          options={[{ value: '30', label: '30 ngày' }, { value: '90', label: '90 ngày' }, { value: 'all', label: 'Tất cả' }]} />
      </div>
    </div>
  );
}

export function StatTiles({ o, weakCount }: { o: Overview; weakCount: number }) {
  const delta = o.delta === null ? 'Chưa có phiên trước' : o.delta === 0 ? 'Bằng phiên trước' : `${o.delta > 0 ? '+' : ''}${o.delta} so với phiên trước`;
  return (
    <div className="grid-cards" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))' }}>
      <section className="card" aria-labelledby="st-latest">
        <h2 id="st-latest" className="small muted" style={{ fontSize: 14, margin: 0 }}>Điểm gần nhất</h2>
        <p className="stat" data-testid="stat-latest" style={{ margin: 0 }}>{o.latest ?? '-'}</p>
        <p className="small" data-testid="stat-delta" style={{ margin: 0 }}>{delta}</p>
      </section>
      <section className="card" aria-labelledby="st-count">
        <h2 id="st-count" className="small muted" style={{ fontSize: 14, margin: 0 }}>Số phiên</h2>
        <p className="stat" data-testid="stat-count" style={{ margin: 0 }}>{o.count}</p>
      </section>
      <section className="card" aria-labelledby="st-weak">
        <h2 id="st-weak" className="small muted" style={{ fontSize: 14, margin: 0 }}>Keyword cần nắm lại</h2>
        <p className="stat" data-testid="stat-weak" style={{ margin: 0 }}>{weakCount}</p>
      </section>
    </div>
  );
}

export function WeakCards({ items, hasNote }: { items: WeakKeyword[]; hasNote: (name: string) => boolean }) {
  return (
    <section className="card card-feature" aria-labelledby="weak-h" id="weak">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 'var(--space-3)' }}>
        <h2 id="weak-h" style={{ margin: 0 }}>Kiến thức cần nắm lại ({items.length})</h2>
        {items.length > 0 && <CopyWeakButton names={items.map((k) => k.name)} />}
      </div>
      {items.length === 0 ? <p style={{ margin: 0 }}>Không có keyword nào dưới 60 điểm. Giữ phong độ nhé!</p> : (
        <div className="grid-cards">
          {items.map((k) => (
            <article key={k.name} className="card stack" style={{ gap: 'var(--space-2)' }} aria-label={`Cần nắm lại: ${k.name}`}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <KeywordChip name={k.name} />
                {k.level === 'urgent' ? <Badge tone="solid-review">Ôn gấp</Badge> : <Badge tone="review">Cần ôn</Badge>}
              </div>
              <p style={{ margin: 0 }}><strong>{k.score}</strong> điểm, {k.answers} câu gần nhất</p>
              {k.toReview && <p className="small" style={{ margin: 0 }}>{k.toReview}</p>}
              <div>
                {hasNote(k.name) ? (
                  <Link className="btn btn-sm" to={`/notes?q=${encodeURIComponent(k.name)}`}>Mở ghi chú</Link>
                ) : (
                  <Link className="btn btn-sm btn-primary" to={`/notes?new=1&keyword=${encodeURIComponent(k.name)}&question=${encodeURIComponent(k.question)}`}>Tạo ghi chú</Link>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

const fmt = (v: number | undefined) => (v === undefined ? '-' : v.toFixed(1));

export function RadarCard({ latest, previous }: { latest: CriteriaAvg; previous: CriteriaAvg }) {
  return (
    <Card title="Kỹ năng theo 5 tiêu chí" id="radar">
      {!latest ? <p className="muted">Chưa có câu nào được chấm.</p> : (
        <>
          <ChartCanvas
            label="Biểu đồ radar 5 tiêu chí: phiên gần nhất so với trung bình các phiên trước. Số liệu ở bảng bên dưới."
            deps={[JSON.stringify(latest), JSON.stringify(previous)]}
            build={(p) => ({
              type: 'radar',
              data: {
                labels: CRITERIA.map((k) => WEB_LABELS[k].replace(' (đo qua cách viết)', '*')),
                datasets: [
                  { label: 'Phiên gần nhất', data: CRITERIA.map((k) => latest[k]), borderColor: p.accent, backgroundColor: `${p.accent}22`, borderWidth: 2, pointRadius: 4, pointBackgroundColor: p.accent, fill: true },
                  ...(previous ? [{ label: 'Trung bình các phiên trước', data: CRITERIA.map((k) => previous[k]), borderColor: p.series2, backgroundColor: 'transparent', borderWidth: 2, borderDash: [6, 4], pointRadius: 4, pointStyle: 'rect' as const, pointBackgroundColor: p.series2, fill: false }] : []),
                ],
              },
              options: {
                scales: { r: { min: 0, max: 5, ticks: { stepSize: 1, backdropColor: 'transparent', color: p.muted }, grid: { color: p.grid }, angleLines: { color: p.grid }, pointLabels: { color: p.text, font: { size: 13 } } } },
                plugins: { legend: { display: !!previous, labels: { color: p.text, usePointStyle: true } } },
              },
            })}
          />
          <p className="small muted" style={{ margin: 'var(--space-2) 0' }}>* Tự tin chỉ đo qua cách viết.</p>
          <div className="table-wrap">
            <table>
              <caption className="sr-only">Điểm trung bình 5 tiêu chí (1-5)</caption>
              <thead><tr><th scope="col">Tiêu chí</th><th scope="col">Phiên gần nhất</th><th scope="col">Trung bình trước</th></tr></thead>
              <tbody>
                {CRITERIA.map((k) => (
                  <tr key={k}><th scope="row">{WEB_LABELS[k]}</th><td>{fmt(latest[k])}</td><td>{fmt(previous?.[k])}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}

export function TrendCard({ points }: { points: { date: string; score: number }[] }) {
  if (points.length < 2) return null;
  return (
    <Card title="Xu hướng điểm phiên" id="trend">
      <ChartCanvas
        label={`Biểu đồ đường điểm phiên theo ngày, ${points.length} phiên. Số liệu ở bảng bên dưới.`}
        deps={[JSON.stringify(points)]}
        build={(p) => ({
          type: 'line',
          data: {
            labels: points.map((x) => formatDateVi(x.date)),
            datasets: [{ label: 'Điểm phiên', data: points.map((x) => x.score), borderColor: p.accent, backgroundColor: p.accent, borderWidth: 2, pointRadius: 4, pointHoverRadius: 6, tension: 0 }],
          },
          options: {
            interaction: { mode: 'index', intersect: false },
            scales: {
              y: { min: 0, max: 100, ticks: { stepSize: 20, color: p.muted }, grid: { color: p.grid } },
              x: { ticks: { color: p.muted, maxRotation: 0, autoSkip: true }, grid: { display: false } },
            },
            plugins: { legend: { display: false } },
          },
        })}
      />
      <details>
        <summary>Xem bảng số</summary>
        <div className="table-wrap">
          <table>
            <thead><tr><th scope="col">Ngày</th><th scope="col">Điểm phiên</th></tr></thead>
            <tbody>{points.map((x, i) => <tr key={i}><td>{formatDateVi(x.date)}</td><td>{x.score}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </Card>
  );
}

export function KeywordBars({ items }: { items: KeywordScore[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, 10);
  return (
    <Card title="Điểm theo keyword" id="keywords-chart">
      {items.length === 0 ? <p className="muted">Chưa có dữ liệu.</p> : (
        <>
          <p className="small muted">Trung bình 3 câu gần nhất của mỗi keyword, yếu nhất ở trên.</p>
          <ul aria-label="Điểm theo keyword" style={{ listStyle: 'none', padding: 0, margin: 0 }} className="stack">
            {shown.map((k) => (
              <li key={k.name} style={{ display: 'grid', gridTemplateColumns: 'minmax(5rem, min(35%, 13rem)) minmax(0, 1fr) 2.5rem', gap: 'var(--space-2)', alignItems: 'center' }}>
                <span style={{ overflowWrap: 'anywhere' }}>{k.name}</span>
                <span aria-hidden="true" style={{ background: 'var(--tint)', borderRadius: 4, height: 16, position: 'relative' }}>
                  <span style={{
                    position: 'absolute', inset: '0 auto 0 0', width: `${Math.max(k.score, 1)}%`, borderRadius: 4,
                    background: k.level === 'ok' ? 'var(--accent)' : 'var(--review)',
                  }} />
                </span>
                <span style={{ textAlign: 'right' }}>
                  <strong>{k.score}</strong>
                  <span className="sr-only">{k.level === 'urgent' ? ' điểm, ôn gấp' : k.level === 'weak' ? ' điểm, cần ôn' : ' điểm'}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="small muted" style={{ margin: 'var(--space-2) 0 0' }}>Thanh đỏ: dưới 60 điểm, cần nắm lại.</p>
          {items.length > 10 && (
            <Button size="sm" variant="ghost" onClick={() => setAll(!all)} aria-expanded={all}>{all ? 'Thu gọn' : `Xem hết ${items.length} keyword`}</Button>
          )}
        </>
      )}
    </Card>
  );
}

export function AnswerStyleCard({ s }: { s: AnswerStyle }) {
  const v = (x: number | null, unit = '') => (x === null ? '-' : `${x}${unit}`);
  return (
    <Card title="Cách trả lời" id="style">
      <dl className="grid-cards" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', margin: 0 }}>
        <div><dt className="muted small">Số từ trung bình</dt><dd className="stat" data-testid="style-words" style={{ margin: 0 }}>{v(s.words)}</dd></div>
        <div><dt className="muted small">Thời gian trả lời trung bình</dt><dd className="stat" data-testid="style-seconds" style={{ margin: 0 }}>{v(s.seconds, ' giây')}</dd></div>
        <div><dt className="muted small">Từ rào đón trung bình</dt><dd className="stat" data-testid="style-hedges" style={{ margin: 0 }}>{v(s.hedges)}</dd></div>
      </dl>
      <p className="small muted" style={{ margin: 'var(--space-2) 0 0' }}>Câu trả lời trong khung chat không đo được số từ và thời gian nên không tính vào đây.</p>
    </Card>
  );
}

/** B3-14: sao chép keyword dưới 60 điểm, mỗi dòng một keyword, yếu nhất trước, để dán vào ô Keyword ưu tiên của Phần A. */
function CopyWeakButton({ names }: { names: string[] }) {
  const toast = useToast();
  return (
    <Button size="sm" onClick={() => void copyText(names.join('\n')).then((ok) => toast(ok
      ? { message: 'Đã sao chép keyword. Dán vào ô "Keyword ưu tiên" của phòng phỏng vấn.' }
      : { message: 'Trình duyệt chặn sao chép.', tone: 'error' }))}>
      Sao chép keyword để phỏng vấn lại
    </Button>
  );
}
