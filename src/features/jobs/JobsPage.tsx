// Quét JD: ba bước trên một trang, danh sách JD đã lưu (B2-01, B2-02, B2-07).
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import scanTemplate from '../../../prompts/scan-jd.txt?raw';
import { repo } from '../../db';
import { useLive } from '../../ui/useLive';
import { Button, Card, copyText, TextArea } from '../../ui/components';
import { useToast } from '../../ui/Toast';
import { buildJobView, buildScanPrompt, jdLengthError, parseJdResult, JD_MAX } from '../../core/jd';
import { formatDateVi } from '../../core/dates';

export function JobsPage() {
  return (
    <>
      <div className="page-head"><h1>Quét JD</h1></div>
      <div className="stack">
        <ScanSteps />
        <JobList />
      </div>
    </>
  );
}

function StepHead({ n, title, done }: { n: number; title: string; done: boolean }) {
  return (
    <h2 style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
      <span aria-hidden="true" className="badge" style={{ fontSize: 16 }}>{n}</span>
      <span>{title}</span>
      {done && <span className="badge badge-good">Xong</span>}
    </h2>
  );
}

function ScanSteps() {
  const keywords = useLive(() => repo.listKeywords(), []);
  const toast = useToast();
  const navigate = useNavigate();
  const [jd, setJd] = useState('');
  const [jdTried, setJdTried] = useState(false);
  const [promptReady, setPromptReady] = useState(false);
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState('');
  const [resultError, setResultError] = useState('');
  const [saving, setSaving] = useState(false);

  const jdError = jdLengthError(jd);
  const prompt = useMemo(() => (promptReady && keywords ? buildScanPrompt(scanTemplate, jd, keywords) : ''), [promptReady, keywords, jd]);

  const makePrompt = () => {
    setJdTried(true);
    if (!jdError) setPromptReady(true);
  };
  const copy = async () => {
    const ok = await copyText(prompt);
    setCopied(true);
    toast(ok ? { message: 'Đã sao chép prompt. Dán vào Claude hoặc ChatGPT.' } : { message: 'Trình duyệt chặn sao chép. Hãy chọn chữ trong ô và sao chép tay.', tone: 'error' });
  };
  const read = async () => {
    setResultError('');
    try {
      const parsed = parseJdResult(result);
      setSaving(true);
      const job = await repo.createJob(jd.trim(), parsed);
      toast({ message: 'Đã lưu JD.' });
      navigate(`/jobs/${job.id}`);
    } catch (e) {
      // Giữ nguyên nội dung đã dán để người dùng sửa.
      setResultError(e instanceof Error ? e.message : 'Không đọc được kết quả.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card title="Quét JD mới">
      <div className="stack">
        <section aria-label="Bước 1">
          <StepHead n={1} title="Dán JD" done={promptReady} />
          <TextArea
            label="Nội dung JD"
            value={jd}
            rows={8}
            maxLength={JD_MAX + 1000}
            onChange={(e) => {
              setJd(e.target.value);
              setPromptReady(false);
              setCopied(false);
            }}
            error={jdTried && jdError ? jdError : undefined}
            hint={<>Từ 100 đến 20.000 ký tự, hiện có {jd.trim().length.toLocaleString('vi-VN')}. <strong>Hãy xóa thông tin nhạy cảm</strong> (tên, số điện thoại, email, lương) trước khi gửi cho AI.</>}
          />
          <div className="row" style={{ marginTop: 'var(--space-3)' }}>
            <Button variant="primary" onClick={makePrompt}>Tạo prompt</Button>
          </div>
        </section>

        {promptReady && (
          <section aria-label="Bước 2">
            <hr />
            <StepHead n={2} title="Sao chép prompt, chạy ở Claude hoặc ChatGPT" done={copied} />
            <p className="muted">Mở Claude hoặc ChatGPT trong thẻ khác, dán prompt và gửi. AI sẽ trả về một khối JSON.</p>
            <TextArea label="Prompt" value={prompt} readOnly rows={6} />
            <div className="row" style={{ marginTop: 'var(--space-3)' }}>
              <Button variant="primary" onClick={() => void copy()}>Sao chép prompt</Button>
              {!copied && <Button onClick={() => setCopied(true)}>Tôi đã chạy prompt</Button>}
            </div>
          </section>
        )}

        {promptReady && copied && (
          <section aria-label="Bước 3">
            <hr />
            <StepHead n={3} title="Dán kết quả" done={false} />
            <TextArea
              label="Kết quả AI trả về"
              value={result}
              rows={8}
              onChange={(e) => setResult(e.target.value)}
              error={resultError || undefined}
              hint="Dán nguyên câu trả lời. Có chữ thừa trước hoặc sau khối JSON cũng được."
            />
            <div className="row" style={{ marginTop: 'var(--space-3)' }}>
              <Button variant="primary" onClick={() => void read()} disabled={saving}>Đọc kết quả</Button>
            </div>
          </section>
        )}
      </div>
    </Card>
  );
}

function JobList() {
  const jobs = useLive(() => repo.listJobs(), []);
  const keywords = useLive(() => repo.listKeywords(), []);
  const notes = useLive(() => repo.listNotes(), []);
  if (!jobs || !keywords || !notes) return null;
  return (
    <Card title={`JD đã lưu (${jobs.length})`}>
      {jobs.length === 0 ? (
        <p className="muted">Chưa có JD nào. Quét một JD ở trên để biết bạn đã sẵn sàng đến đâu.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th scope="col">Công ty</th><th scope="col">Vị trí</th><th scope="col">Ngày quét</th><th scope="col">Mức sẵn sàng</th></tr>
            </thead>
            <tbody>
              {jobs.map((j) => {
                const v = buildJobView(j, keywords, notes);
                return (
                  <tr key={j.id}>
                    <td><Link to={`/jobs/${j.id}`}>{j.company || 'Không rõ công ty'}</Link></td>
                    <td>{[j.role, j.level].filter(Boolean).join(' ') || '-'}</td>
                    <td>{formatDateVi(j.scannedAt)}</td>
                    <td>{v.readiness === null ? '-' : `${v.readiness}%`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
