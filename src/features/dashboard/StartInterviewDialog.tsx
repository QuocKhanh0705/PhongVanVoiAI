// Hộp thoại Bắt đầu phỏng vấn: mở artifact, hoặc phỏng vấn trong khung chat bằng hai prompt (B3-13).
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import chatInterviewTpl from '../../../prompts/chat-interview.txt?raw';
import chatScoreTpl from '../../../prompts/chat-score.txt?raw';
import { Dialog } from '../../ui/Dialog';
import { Button, Choices, copyText, SelectField, TextArea, TextField } from '../../ui/components';
import { useToast } from '../../ui/Toast';
import { repo } from '../../db';
import { useLive } from '../../ui/useLive';
import { LEVELS, type Level } from '../../core/schemas';
import {
  buildChatInterviewPrompt, buildChatScorePrompt, DEFAULT_SETUP, parseKeywordLines, QUESTION_COUNTS, setupSchema,
} from '../../core/interviewSetup';
import { STYLE_LABELS, type InterviewStyle } from '../../core/prompt';

export function StartInterviewDialog({ onClose, onPaste }: { onClose: () => void; onPaste: () => void }) {
  const settings = useLive(() => repo.getSettings(), []);
  const toast = useToast();
  const [mode, setMode] = useState<'artifact' | 'chat'>('artifact');
  const [form, setForm] = useState(DEFAULT_SETUP);
  const [kwText, setKwText] = useState('');
  const [shown, setShown] = useState<'interview' | 'score' | null>(null);

  const parsed = useMemo(() => setupSchema.safeParse({ ...form, keywords: parseKeywordLines(kwText) }), [form, kwText]);
  const prompts = useMemo(() => (parsed.success ? {
    interview: buildChatInterviewPrompt(chatInterviewTpl, parsed.data),
    score: buildChatScorePrompt(chatScoreTpl, parsed.data),
  } : null), [parsed]);

  const copy = async (which: 'interview' | 'score') => {
    if (!prompts) return;
    setShown(which);
    const ok = await copyText(prompts[which]);
    toast(ok ? { message: which === 'interview' ? 'Đã sao chép prompt phỏng vấn.' : 'Đã sao chép prompt chấm điểm.' } : { message: 'Trình duyệt chặn sao chép. Hãy chọn chữ trong ô bên dưới và sao chép tay.', tone: 'error' });
  };

  return (
    <Dialog open onClose={onClose} title="Bắt đầu phỏng vấn">
      <div className="stack">
        <Choices<'artifact' | 'chat'>
          legend="Cách phỏng vấn"
          name="mode"
          value={mode}
          onChange={setMode}
          options={[{ value: 'artifact', label: 'Phòng phỏng vấn (artifact)' }, { value: 'chat', label: 'Trong khung chat' }]}
        />
        {mode === 'artifact' ? (
          <div className="stack" style={{ gap: 'var(--space-2)' }}>
            <p style={{ margin: 0 }}>Phòng phỏng vấn chạy trong tài khoản Claude của bạn, tính vào lượt miễn phí. Cuối buổi tải file <code>.md</code> rồi nạp vào Dashboard.</p>
            {settings?.artifactUrl ? (
              <div><a className="btn btn-primary" href={settings.artifactUrl} target="_blank" rel="noopener noreferrer">Mở phòng phỏng vấn</a></div>
            ) : (
              <p className="banner" style={{ margin: 0 }}>
                <span>Chưa có link phòng phỏng vấn. Đăng artifact theo file <code>artifact/HUONG-DAN-DANG.md</code>, rồi dán link vào <Link to="/settings#artifact" onClick={onClose}>Cài đặt</Link>.</span>
              </p>
            )}
            <p className="small muted" style={{ margin: 0 }}>Nếu artifact không gọi được Claude, chọn "Trong khung chat".</p>
          </div>
        ) : (
          <div className="stack">
            <div className="form-grid cols-2">
              <TextField label="Ngành" value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} error={form.industry.trim() ? undefined : 'Hãy nhập ngành.'} />
              <TextField label="Vị trí" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} error={form.role.trim() ? undefined : 'Hãy nhập vị trí.'} />
              <SelectField label="Cấp độ" value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value as Level | '' })}
                options={[{ value: '', label: 'Chọn cấp độ' }, ...LEVELS.map((l) => ({ value: l, label: l }))]} />
              <SelectField label="Số câu" value={String(form.totalQuestions)} onChange={(e) => setForm({ ...form, totalQuestions: Number(e.target.value) as 5 | 10 | 15 })}
                options={QUESTION_COUNTS.map((n) => ({ value: String(n), label: `${n} câu` }))} />
              <SelectField label="Ngôn ngữ" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value as 'vi' | 'en' })}
                options={[{ value: 'vi', label: 'Tiếng Việt' }, { value: 'en', label: 'English' }]} />
              <SelectField label="Phong cách" value={form.style} onChange={(e) => setForm({ ...form, style: e.target.value as InterviewStyle })}
                options={(Object.keys(STYLE_LABELS) as InterviewStyle[]).map((s) => ({ value: s, label: STYLE_LABELS[s] }))} />
            </div>
            <TextArea label="Keyword ưu tiên (không bắt buộc)" hint="Mỗi dòng một keyword. Có thể dán từ JD hoặc Dashboard." value={kwText} onChange={(e) => setKwText(e.target.value)} rows={3} />
            <ol style={{ margin: 0, paddingLeft: 'var(--space-5)' }}>
              <li>Sao chép prompt phỏng vấn, dán vào khung chat mới của Claude hoặc ChatGPT.</li>
              <li>Trả lời từng câu. Gõ <strong>BỎ QUA</strong> để sang câu, <strong>DỪNG</strong> để kết thúc sớm.</li>
              <li>Sao chép prompt chấm điểm, dán vào cùng khung chat đó.</li>
              <li>Sao chép toàn bộ câu trả lời của AI, bấm "Dán kết quả" để nạp.</li>
            </ol>
            {!parsed.success && <p className="field-error" role="status" style={{ margin: 0 }}>{form.level ? 'Hãy điền đủ thông tin.' : 'Hãy chọn cấp độ.'}</p>}
            <div className="row">
              <Button variant="primary" disabled={!prompts} onClick={() => void copy('interview')}>Sao chép prompt phỏng vấn</Button>
              <Button disabled={!prompts} onClick={() => void copy('score')}>Sao chép prompt chấm điểm</Button>
              <Button variant="ghost" onClick={() => { onClose(); onPaste(); }}>Dán kết quả</Button>
            </div>
            {shown && prompts && (
              <TextArea label={shown === 'interview' ? 'Prompt phỏng vấn' : 'Prompt chấm điểm'} value={prompts[shown]} readOnly rows={6} />
            )}
          </div>
        )}
      </div>
    </Dialog>
  );
}
