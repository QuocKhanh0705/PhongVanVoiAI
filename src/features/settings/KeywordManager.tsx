// Quản lý keyword: đổi tên, tên đồng nghĩa, gộp, dọn keyword không dùng (B1-04, B1-05).
import { useMemo, useState } from 'react';
import { repo } from '../../db';
import { KeywordConflictError } from '../../db/repo';
import { useLive } from '../../ui/useLive';
import { Button, Card, KeywordChip, SelectField, TextArea, TextField } from '../../ui/components';
import { Dialog, useConfirm } from '../../ui/Dialog';
import { useToast } from '../../ui/Toast';
import { fold } from '../../core/text';
import type { Keyword } from '../../core/schemas';

type Mode = { kind: 'edit'; keyword: Keyword } | { kind: 'merge'; keyword: Keyword } | null;

export function KeywordManager() {
  const keywords = useLive(() => repo.listKeywords(), []);
  const notes = useLive(() => repo.listNotes(), []);
  const unused = useLive(() => repo.unusedKeywords(), []);
  const [mode, setMode] = useState<Mode>(null);
  const [q, setQ] = useState('');
  const confirm = useConfirm();
  const toast = useToast();

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const n of notes ?? []) for (const id of n.keywordIds) m.set(id, (m.get(id) ?? 0) + 1);
    return m;
  }, [notes]);
  const shown = useMemo(
    () => (keywords ?? [])
      .filter((k) => !q || fold([k.name, ...k.aliases].join(' ')).includes(fold(q)))
      .sort((a, b) => a.name.localeCompare(b.name, 'vi')),
    [keywords, q],
  );

  const cleanup = async () => {
    const n = unused?.length ?? 0;
    const r = await confirm({ title: `Dọn ${n} keyword không dùng?`, message: 'Các keyword này không còn ghi chú, JD hay câu chuyện nào dùng.', confirmLabel: 'Dọn', danger: true });
    if (r !== 'ok') return;
    const removed = await repo.deleteUnusedKeywords();
    toast({ message: `Đã dọn ${removed} keyword.` });
  };

  return (
    <Card title="Keyword" id="keywords">
      <p className="muted">Gộp các tên khác nhau của cùng một kỹ năng để điểm và ghi chú được tính chung.</p>
      <div className="row" style={{ alignItems: 'flex-end', marginBottom: 'var(--space-3)' }}>
        <div style={{ flex: '1 1 220px' }}>
          <TextField label="Tìm keyword" type="search" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Button onClick={() => void cleanup()} disabled={!unused?.length}>Dọn keyword không dùng ({unused?.length ?? 0})</Button>
      </div>
      {shown.length === 0 ? (
        <p className="muted">Chưa có keyword nào.</p>
      ) : (
        <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0, gap: 'var(--space-2)' }}>
          {shown.map((k) => (
            <li key={k.id} className="row" style={{ justifyContent: 'space-between', borderBottom: '1px solid var(--border)', paddingBottom: 'var(--space-2)' }}>
              <div style={{ minWidth: 0 }}>
                <KeywordChip name={k.name} />{' '}
                <span className="muted small">{counts.get(k.id) ?? 0} ghi chú</span>
                {k.aliases.length > 0 && <div className="small muted">Đồng nghĩa: {k.aliases.join(', ')}</div>}
              </div>
              <div className="row">
                <Button size="sm" onClick={() => setMode({ kind: 'edit', keyword: k })} aria-label={`Sửa keyword ${k.name}`}>Sửa</Button>
                <Button size="sm" onClick={() => setMode({ kind: 'merge', keyword: k })} aria-label={`Gộp keyword ${k.name}`}>Gộp</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {mode?.kind === 'edit' && (
        <EditKeywordDialog keyword={mode.keyword} onClose={() => setMode(null)} onMerge={(k) => setMode({ kind: 'merge', keyword: k })} />
      )}
      {mode?.kind === 'merge' && keywords && (
        <MergeDialog keyword={mode.keyword} keywords={keywords} onClose={() => setMode(null)} />
      )}
    </Card>
  );
}

function EditKeywordDialog({ keyword, onClose, onMerge }: { keyword: Keyword; onClose: () => void; onMerge: (k: Keyword) => void }) {
  const [name, setName] = useState(keyword.name);
  const [aliases, setAliases] = useState(keyword.aliases.join('\n'));
  const [error, setError] = useState<{ msg: string; other?: Keyword } | null>(null);
  const toast = useToast();
  const save = async () => {
    setError(null);
    if (!name.trim()) {
      setError({ msg: 'Tên keyword không được để trống.' });
      return;
    }
    try {
      const list = aliases.split(/\n|,/).map((s) => s.trim()).filter(Boolean);
      await repo.setAliases(keyword.id, list);
      if (name.trim() !== keyword.name) await repo.renameKeyword(keyword.id, name);
      toast({ message: 'Đã lưu keyword.' });
      onClose();
    } catch (e) {
      if (e instanceof KeywordConflictError) setError({ msg: e.message, other: e.other });
      else setError({ msg: e instanceof Error ? e.message : 'Không lưu được.' });
    }
  };
  return (
    <Dialog open onClose={onClose} title={`Sửa keyword "${keyword.name}"`} footer={
      <>
        <Button onClick={onClose}>Hủy</Button>
        <Button variant="primary" onClick={() => void save()}>Lưu</Button>
      </>
    }>
      <div className="form-grid">
        {error && (
          <div className="banner banner-error" role="alert">
            <span>{error.msg}</span>
            {error.other && <Button size="sm" onClick={() => onMerge(keyword)}>Gộp với "{error.other.name}"</Button>}
          </div>
        )}
        <TextField label="Tên chính" value={name} onChange={(e) => setName(e.target.value)} />
        <TextArea label="Tên đồng nghĩa" hint="Mỗi dòng một tên. Ví dụ: Kiểm thử hồi quy." value={aliases} onChange={(e) => setAliases(e.target.value)} rows={4} />
      </div>
    </Dialog>
  );
}

function MergeDialog({ keyword, keywords, onClose }: { keyword: Keyword; keywords: Keyword[]; onClose: () => void }) {
  const others = keywords.filter((k) => k.id !== keyword.id).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  const [target, setTarget] = useState(others[0]?.id ?? '');
  const [error, setError] = useState('');
  const toast = useToast();
  const merge = async () => {
    try {
      const merged = await repo.mergeKeywords(keyword.id, target);
      toast({ message: `Đã gộp "${keyword.name}" vào "${merged.name}".` });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không gộp được.');
    }
  };
  return (
    <Dialog open onClose={onClose} title={`Gộp "${keyword.name}"`} footer={
      <>
        <Button onClick={onClose}>Hủy</Button>
        <Button variant="primary" onClick={() => void merge()} disabled={!target}>Gộp</Button>
      </>
    }>
      {error && <div className="banner banner-error" role="alert">{error}</div>}
      {others.length === 0 ? <p>Chưa có keyword nào khác để gộp.</p> : (
        <>
          <p>"{keyword.name}" sẽ thành tên đồng nghĩa. Mọi ghi chú, JD và câu chuyện chuyển sang keyword được chọn.</p>
          <SelectField label="Gộp vào keyword" value={target} onChange={(e) => setTarget(e.target.value)}
            options={others.map((k) => ({ value: k.id, label: k.name }))} />
        </>
      )}
    </Dialog>
  );
}
