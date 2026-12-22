// Cài đặt: giao diện, link artifact, sao lưu và nhập, keyword, dữ liệu mẫu, xóa toàn bộ.
import { useRef, useState } from 'react';
import { Button, Card, Choices, downloadFile, TextField } from '../../ui/components';
import { applyTheme, storedTheme } from '../../ui/theme';
import { repo } from '../../db';
import { KeywordManager } from './KeywordManager';
import { useLive } from '../../ui/useLive';
import { useToast } from '../../ui/Toast';
import { Dialog, useConfirm } from '../../ui/Dialog';
import {
  backupFileName, countConflicts, exportBackup, importBackup, markBackedUp, parseBackup, TABLE_LABELS,
  type ConflictStrategy, type ImportCounts, type ImportTable,
} from '../../db/backup';
import { toLocalDate, formatDateVi } from '../../core/dates';
import type { Theme } from '../../core/schemas';
import { buildSampleSessions } from '../dashboard/sampleData';

export function SettingsPage() {
  const [theme, setTheme] = useState<Theme>(storedTheme());
  return (
    <>
      <div className="page-head"><h1>Cài đặt</h1></div>
      <div className="stack">
        <Card title="Giao diện" id="theme">
          <Choices<Theme>
            legend="Chế độ màu"
            name="theme"
            value={theme}
            options={[{ value: 'system', label: 'Theo hệ điều hành' }, { value: 'light', label: 'Sáng' }, { value: 'dark', label: 'Tối' }]}
            onChange={(t) => {
              setTheme(t);
              applyTheme(t);
              void repo.updateSettings({ theme: t }).catch(() => undefined);
            }}
          />
        </Card>
        <ArtifactLink />
        <BackupCard />
        <KeywordManager />
        <SampleCard />
        <WipeCard />
      </div>
    </>
  );
}

function ArtifactLink() {
  const settings = useLive(() => repo.getSettings(), []);
  if (!settings) return null;
  return <ArtifactLinkForm key={settings.artifactUrl} initial={settings.artifactUrl} />;
}

function ArtifactLinkForm({ initial }: { initial: string }) {
  const [url, setUrl] = useState(initial);
  const [error, setError] = useState('');
  const toast = useToast();
  const save = async () => {
    const v = url.trim();
    if (v && !/^https:\/\/claude\.ai\//.test(v)) {
      setError('Link artifact phải bắt đầu bằng https://claude.ai/');
      return;
    }
    setError('');
    await repo.updateSettings({ artifactUrl: v });
    toast({ message: v ? 'Đã lưu link phòng phỏng vấn.' : 'Đã xóa link phòng phỏng vấn.' });
  };
  return (
    <Card title="Phòng phỏng vấn" id="artifact">
      <p className="muted">Dán link artifact bạn đã đăng trên Claude. Nút "Bắt đầu phỏng vấn" ở Dashboard sẽ mở link này.</p>
      <form className="row" style={{ alignItems: 'flex-end' }} onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <div style={{ flex: '1 1 260px' }}>
          <TextField label="Link artifact" type="url" inputMode="url" placeholder="https://claude.ai/..." value={url} onChange={(e) => setUrl(e.target.value)} error={error || undefined} />
        </div>
        <Button type="submit" variant="primary">Lưu link</Button>
      </form>
    </Card>
  );
}

function BackupCard() {
  const settings = useLive(() => repo.getSettings(), []);
  const toast = useToast();
  const confirm = useConfirm();
  const input = useRef<HTMLInputElement>(null);
  const [counts, setCounts] = useState<ImportCounts | null>(null);
  const [error, setError] = useState('');

  const doExport = async () => {
    try {
      const b = await exportBackup(repo);
      downloadFile(backupFileName(toLocalDate()), JSON.stringify(b, null, 2), 'application/json');
      await markBackedUp(repo);
      toast({ message: 'Đã tải file sao lưu. Hãy cất nó ở nơi an toàn.' });
    } catch (e) {
      toast({ message: e instanceof Error ? e.message : 'Không xuất được.', tone: 'error' });
    }
  };

  const doImport = async (file: File) => {
    setError('');
    setCounts(null);
    try {
      const b = parseBackup(await file.text());
      let strategy: ConflictStrategy = 'keep';
      if ((await countConflicts(repo, b)) > 0) {
        const choice = await confirm({
          title: 'Có dữ liệu trùng',
          message: 'Một số bản ghi trong file đã có trên máy này. Bạn muốn xử lý thế nào? "Giữ cả hai" chỉ áp dụng cho ghi chú và câu chuyện.',
          choices: [
            { value: 'keep', label: 'Giữ bản cũ' },
            { value: 'both', label: 'Giữ cả hai' },
            { value: 'replace', label: 'Thay thế', variant: 'primary' },
          ],
        });
        if (!choice) return;
        strategy = choice as ConflictStrategy;
      }
      setCounts(await importBackup(repo, b, strategy));
      const s = await repo.getSettings();
      applyTheme(s.theme);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không nhập được file.');
    }
  };

  return (
    <Card title="Sao lưu và nhập" id="backup">
      <p className="muted">
        Dữ liệu chỉ nằm trong trình duyệt này. Xuất file sao lưu để chuyển sang máy khác hoặc phòng khi xóa dữ liệu trình duyệt.
        {settings && <> Lần sao lưu gần nhất: <strong>{settings.lastBackupAt ? formatDateVi(settings.lastBackupAt) : 'chưa có'}</strong>.</>}
      </p>
      <div className="row">
        <Button variant="primary" onClick={() => void doExport()}>Xuất file sao lưu</Button>
        <Button onClick={() => input.current?.click()}>Nhập file sao lưu</Button>
        <input ref={input} type="file" accept=".json,application/json" hidden aria-label="Chọn file sao lưu" data-testid="backup-file-input"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void doImport(f);
            e.target.value = '';
          }} />
      </div>
      {error && <div className="banner banner-error" role="alert" style={{ marginTop: 'var(--space-3)' }}>{error} Không có gì bị thay đổi.</div>}
      {counts && (
        <div role="status" style={{ marginTop: 'var(--space-3)' }}>
          <p><strong>Đã nhập xong.</strong></p>
          <div className="table-wrap">
            <table>
              <thead><tr><th scope="col">Loại</th><th scope="col">Thêm mới</th><th scope="col">Thay thế</th><th scope="col">Bỏ qua</th></tr></thead>
              <tbody>
                {(Object.keys(TABLE_LABELS) as ImportTable[]).map((t) => (
                  <tr key={t}><th scope="row">{TABLE_LABELS[t]}</th><td>{counts[t].added}</td><td>{counts[t].replaced}</td><td>{counts[t].skipped}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Card>
  );
}

function SampleCard() {
  const sessions = useLive(() => repo.listSessions(), []);
  const toast = useToast();
  const n = sessions?.filter((s) => s.isSample).length ?? 0;
  return (
    <Card title="Dữ liệu mẫu" id="samples">
      <p className="muted">Dữ liệu mẫu giúp xem trước Dashboard. Nó có nhãn "Mẫu" và không vào file sao lưu.</p>
      {n > 0 ? (
        <Button onClick={() => void repo.deleteSamples().then((x) => toast({ message: `Đã xóa ${x} phiên mẫu.` }))}>Xóa dữ liệu mẫu ({n})</Button>
      ) : (
        <Button onClick={() => void Promise.all(buildSampleSessions().map((s) => repo.putSession(s))).then(() => toast({ message: 'Đã thêm dữ liệu mẫu vào Dashboard.' }))}>Thêm dữ liệu mẫu</Button>
      )}
    </Card>
  );
}

function WipeCard() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const toast = useToast();
  const wipe = async () => {
    await repo.wipeAll();
    applyTheme('system');
    setOpen(false);
    setText('');
    toast({ message: 'Đã xóa toàn bộ dữ liệu.' });
  };
  return (
    <Card title="Xóa toàn bộ dữ liệu" id="wipe">
      <p className="muted">Xóa mọi ghi chú, JD, phiên, câu chuyện và cài đặt trong trình duyệt này. Không hoàn tác được, hãy sao lưu trước.</p>
      <Button variant="danger" onClick={() => setOpen(true)}>Xóa toàn bộ</Button>
      {open && (
        <Dialog open onClose={() => setOpen(false)} title="Xóa toàn bộ dữ liệu?" footer={
          <>
            <Button onClick={() => setOpen(false)}>Hủy</Button>
            <Button variant="danger" disabled={text.normalize('NFC').trim() !== 'XÓA'} onClick={() => void wipe()}>Xóa vĩnh viễn</Button>
          </>
        }>
          <p>Gõ chữ <strong>XÓA</strong> để xác nhận.</p>
          <TextField label="Xác nhận" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
        </Dialog>
      )}
    </Card>
  );
}
