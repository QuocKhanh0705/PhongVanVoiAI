// So CV với JD (B2-10). CV chỉ nằm trong bộ nhớ của trang: không ghi vào IndexedDB, localStorage, URL hay file sao lưu.
import { useState } from 'react';
import cvTemplate from '../../../prompts/cv-jd.txt?raw';
import { Button, Card, TextArea, copyText } from '../../ui/components';
import { useToast } from '../../ui/Toast';
import { buildCvPrompt, cvLengthError } from '../../core/jd';

export function CvCompare({ jd }: { jd: string }) {
  const [cv, setCv] = useState('');
  const [prompt, setPrompt] = useState('');
  const [error, setError] = useState('');
  const toast = useToast();

  const make = () => {
    const e = cvLengthError(cv);
    setError(e ?? '');
    setPrompt(e ? '' : buildCvPrompt(cvTemplate, jd, cv));
  };
  const clear = () => {
    setCv('');
    setPrompt('');
    setError('');
  };

  return (
    <Card title="So CV với JD" id="cv">
      <div className="stack" style={{ gap: 'var(--space-3)' }}>
        <p className="muted" style={{ margin: 0 }}>
          Dán CV để tạo prompt so với JD này, rồi chạy ở Claude hoặc ChatGPT. App không lưu CV: tải lại hay rời trang là CV mất.
          Hãy xóa số điện thoại, địa chỉ, email trước khi dán.
        </p>
        <TextArea label="CV của bạn" value={cv} rows={6} autoComplete="off" spellCheck={false} error={error || undefined}
          onChange={(e) => {
            setCv(e.target.value);
            setPrompt('');
          }} />
        <div className="row">
          <Button variant="primary" onClick={make}>Tạo prompt so CV</Button>
          {(cv || prompt) && <Button onClick={clear}>Xóa CV</Button>}
        </div>
        {prompt && (
          <>
            <TextArea label="Prompt so CV với JD" value={prompt} readOnly rows={6} />
            <div className="row">
              <Button variant="primary" onClick={() => void copyText(prompt).then((ok) => toast(ok
                ? { message: 'Đã sao chép prompt. Dán vào Claude hoặc ChatGPT, kết quả đọc ngay ở đó.' }
                : { message: 'Trình duyệt chặn sao chép. Hãy chọn chữ trong ô và sao chép tay.', tone: 'error' }))}>
                Sao chép prompt so CV
              </Button>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
