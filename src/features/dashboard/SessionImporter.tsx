// Nạp phiên từ file .md: chọn nhiều file, kéo thả vào trang, hoặc dán nội dung (B3-01 đến B3-03).
import { useCallback, useEffect, useRef, useState } from 'react';
import { repo } from '../../db';
import { Button, TextArea, TextField } from '../../ui/components';
import { Dialog, useConfirm } from '../../ui/Dialog';
import { prepareSession } from '../../core/sessions';
import { toLocalDate } from '../../core/dates';

interface Outcome {
  name: string;
  status: 'added' | 'replaced' | 'skipped' | 'error';
  message: string;
}

const STATUS_LABEL: Record<Outcome['status'], string> = { added: 'Đã nạp', replaced: 'Đã thay thế', skipped: 'Bỏ qua', error: 'Lỗi' };

export function useSessionImporter() {
  const confirm = useConfirm();
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [busy, setBusy] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [dateAsk, setDateAsk] = useState<{ name: string; resolve: (d: string | null) => void } | null>(null);

  const askDate = (name: string) => new Promise<string | null>((resolve) => setDateAsk({ name, resolve }));

  const importOne = async (name: string, text: string, size?: number): Promise<Outcome> => {
    const r = await prepareSession(text, size);
    if (!r.ok) return { name, status: 'error', message: r.error };
    const { id, data, needsDate } = r.value;
    let date = data.startedAt;
    if (needsDate) {
      date = await askDate(name);
      if (!date) return { name, status: 'skipped', message: 'Chưa chọn ngày phỏng vấn.' };
    }
    const existing = await repo.getSession(id);
    let status: Outcome['status'] = 'added';
    if (existing) {
      const choice = await confirm({
        title: 'Phiên này đã được nạp',
        message: `"${name}" trùng với phiên ngày ${(existing.date ?? '').slice(0, 10)}. Thay thế bản cũ hay bỏ qua?`,
        choices: [{ value: 'skip', label: 'Bỏ qua' }, { value: 'replace', label: 'Thay thế', variant: 'primary' }],
      });
      if (choice !== 'replace') return { name, status: 'skipped', message: 'Đã có phiên này, giữ bản cũ.' };
      status = 'replaced';
    }
    try {
      await repo.putSession({ sessionId: id, date: date!, data, rawMarkdown: text, importedAt: new Date().toISOString(), isSample: false });
    } catch (e) {
      return { name, status: 'error', message: e instanceof Error ? e.message : 'Không lưu được.' };
    }
    return { name, status, message: `${data.role} ${data.level}, ${data.overallScore} điểm.` };
  };

  const run = async (items: { name: string; read: () => Promise<string>; size?: number }[]) => {
    setBusy(true);
    const results: Outcome[] = [];
    for (const it of items) {
      try {
        results.push(await importOne(it.name, await it.read(), it.size));
      } catch {
        results.push({ name: it.name, status: 'error', message: 'Không đọc được file này.' });
      }
      setOutcomes([...results]);
    }
    setBusy(false);
  };

  const importFiles = (files: FileList | File[]) =>
    run([...files].map((f) => ({ name: f.name, size: f.size, read: () => f.text() })));
  const importText = (text: string) => run([{ name: 'Nội dung đã dán', read: async () => text }]);

  const dateDialog = dateAsk && (
    <DateDialog
      name={dateAsk.name}
      onDone={(d) => {
        dateAsk.resolve(d);
        setDateAsk(null);
      }}
    />
  );
  return { importFiles, importText, outcomes, clearOutcomes: () => setOutcomes([]), busy, dateDialog, pasteOpen, setPasteOpen };
}

function DateDialog({ name, onDone }: { name: string; onDone: (d: string | null) => void }) {
  const [date, setDate] = useState(toLocalDate());
  return (
    <Dialog open onClose={() => onDone(null)} title="Ngày phỏng vấn" footer={
      <>
        <Button onClick={() => onDone(null)}>Bỏ qua file này</Button>
        <Button variant="primary" onClick={() => onDone(date || null)} disabled={!date}>Nạp</Button>
      </>
    }>
      <p>"{name}" được tạo trong khung chat nên không có giờ. Buổi phỏng vấn diễn ra ngày nào?</p>
      <TextField label="Ngày phỏng vấn" type="date" value={date} max={toLocalDate()} onChange={(e) => setDate(e.target.value)} />
    </Dialog>
  );
}

/** Nút Nạp file và Dán nội dung, kèm kết quả nạp. Kéo file vào bất kỳ đâu trên trang đều nạp được. */
export function SessionImporter({ importer }: { importer: ReturnType<typeof useSessionImporter> }) {
  const { importFiles, outcomes, clearOutcomes, dateDialog, pasteOpen, setPasteOpen } = importer;
  const input = useRef<HTMLInputElement>(null);
  const importRef = useRef(importFiles);
  useEffect(() => {
    importRef.current = importFiles;
  });

  const onDrop = useCallback((e: DragEvent) => {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    document.body.classList.remove('dropzone-active');
    const files = [...(e.dataTransfer.files ?? [])];
    if (files.length) void importRef.current(files);
  }, []);

  useEffect(() => {
    let depth = 0;
    const over = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
    };
    const enter = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      depth++;
      document.body.classList.add('dropzone-active');
    };
    const leave = () => {
      depth = Math.max(0, depth - 1);
      if (!depth) document.body.classList.remove('dropzone-active');
    };
    const drop = (e: DragEvent) => {
      depth = 0;
      onDrop(e);
    };
    window.addEventListener('dragover', over);
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
      document.body.classList.remove('dropzone-active');
    };
  }, [onDrop]);

  return (
    <>
      <input
        ref={input}
        type="file"
        accept=".md,.markdown,.txt,text/markdown,text/plain"
        multiple
        hidden
        aria-label="Chọn file .md"
        data-testid="session-file-input"
        onChange={(e) => {
          if (e.target.files?.length) void importFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <Button onClick={() => input.current?.click()}>Nạp file</Button>
      <Button variant="ghost" onClick={() => setPasteOpen(true)}>Dán nội dung</Button>
      {pasteOpen && <PasteDialog onClose={() => setPasteOpen(false)} onImport={(t) => void importer.importText(t)} />}
      {dateDialog}
      {outcomes.length > 0 && (
        <div className="card" role="status" aria-label="Kết quả nạp" style={{ flexBasis: '100%' }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h2 style={{ margin: 0, fontSize: 18 }}>Kết quả nạp</h2>
            <Button size="sm" variant="ghost" onClick={clearOutcomes}>Đóng</Button>
          </div>
          <ul style={{ margin: 'var(--space-2) 0 0', paddingLeft: 'var(--space-5)' }}>
            {outcomes.map((o, i) => (
              <li key={i} data-status={o.status}>
                <strong>{o.name}</strong>: <span className={o.status === 'error' ? 'field-error' : ''}>{STATUS_LABEL[o.status]}.</span> {o.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function PasteDialog({ onClose, onImport }: { onClose: () => void; onImport: (text: string) => void }) {
  const [text, setText] = useState('');
  return (
    <Dialog open onClose={onClose} title="Dán nội dung file .md" footer={
      <>
        <Button onClick={onClose}>Hủy</Button>
        <Button variant="primary" disabled={!text.trim()} onClick={() => {
          onClose();
          onImport(text);
        }}>Nạp</Button>
      </>
    }>
      <TextArea label="Nội dung" value={text} onChange={(e) => setText(e.target.value)} rows={10}
        hint="Dán toàn bộ câu trả lời của AI, gồm cả khối dữ liệu JSON ở cuối." />
    </Dialog>
  );
}
