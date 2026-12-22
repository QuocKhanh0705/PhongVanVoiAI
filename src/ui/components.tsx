// Thành phần dùng chung: nút, ô nhập, nhãn keyword, thẻ.
import {
  useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode,
  type SelectHTMLAttributes, type TextareaHTMLAttributes, type KeyboardEvent,
} from 'react';

type BtnVariant = 'primary' | 'default' | 'ghost' | 'danger';

export function Button({
  variant = 'default', size, className = '', type = 'button', ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' }) {
  const cls = ['btn', variant !== 'default' ? `btn-${variant}` : '', size ? `btn-${size}` : '', className].filter(Boolean).join(' ');
  return <button type={type} className={cls} {...rest} />;
}

export function Card({ title, children, className = '', headingLevel = 2, actions, id }: {
  title?: ReactNode; children: ReactNode; className?: string; headingLevel?: 2 | 3; actions?: ReactNode; id?: string;
}) {
  const H = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <section className={`card ${className}`} aria-labelledby={title ? `${id ?? ''}h` : undefined} id={id}>
      {(title || actions) && (
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 'var(--space-3)' }}>
          {title && <H id={`${id ?? ''}h`} style={{ margin: 0 }}>{title}</H>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

interface FieldBase { label: ReactNode; error?: string | undefined; hint?: ReactNode }

function useFieldIds(error?: string, hint?: ReactNode) {
  const id = useId();
  const errId = `${id}-err`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errId : '', hint ? hintId : ''].filter(Boolean).join(' ') || undefined;
  return { id, errId, hintId, describedBy };
}

function FieldWrap({ id, label, error, hint, errId, hintId, children }: FieldBase & { id: string; errId: string; hintId: string; children: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && <span id={hintId} className="field-hint">{hint}</span>}
      {error && <span id={errId} className="field-error" role="alert">{error}</span>}
    </div>
  );
}

export function TextField({ label, error, hint, ...rest }: FieldBase & InputHTMLAttributes<HTMLInputElement>) {
  const ids = useFieldIds(error, hint);
  return (
    <FieldWrap label={label} error={error} hint={hint} {...ids}>
      <input id={ids.id} className="input" aria-invalid={error ? true : undefined} aria-describedby={ids.describedBy} {...rest} />
    </FieldWrap>
  );
}

export function TextArea({ label, error, hint, ...rest }: FieldBase & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ids = useFieldIds(error, hint);
  return (
    <FieldWrap label={label} error={error} hint={hint} {...ids}>
      <textarea id={ids.id} className="textarea" aria-invalid={error ? true : undefined} aria-describedby={ids.describedBy} {...rest} />
    </FieldWrap>
  );
}

export function SelectField({ label, error, hint, options, ...rest }: FieldBase & SelectHTMLAttributes<HTMLSelectElement> & {
  options: readonly { value: string; label: string }[];
}) {
  const ids = useFieldIds(error, hint);
  return (
    <FieldWrap label={label} error={error} hint={hint} {...ids}>
      <select id={ids.id} className="select" aria-invalid={error ? true : undefined} aria-describedby={ids.describedBy} {...rest}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </FieldWrap>
  );
}

/** Nhóm lựa chọn dạng viên thuốc (radio). */
export function Choices<T extends string>({ legend, name, value, options, onChange }: {
  legend: string; name: string; value: T | ''; options: readonly { value: T; label: string }[]; onChange: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="choice-row">
        {options.map((o) => (
          <label key={o.value} className="choice">
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function KeywordChip({ name, onRemove }: { name: string; onRemove?: () => void }) {
  return (
    <span className="kw">
      {name}
      {onRemove && (
        <button type="button" aria-label={`Bỏ keyword ${name}`} onClick={onRemove}>×</button>
      )}
    </span>
  );
}

/** Ô nhập keyword: Enter hoặc dấu phẩy để thêm, có gợi ý từ keyword đã dùng (B1-02). */
export function KeywordInput({ label, value, onChange, suggestions, error, max = 8, hint }: {
  label: string; value: string[]; onChange: (v: string[]) => void; suggestions: readonly string[];
  error?: string | undefined; max?: number; hint?: ReactNode;
}) {
  const [text, setText] = useState('');
  const ids = useFieldIds(error, hint);
  const listId = `${ids.id}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const norm = (s: string) => s.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');
  const add = (raw: string) => {
    const v = raw.trim().replace(/\s+/g, ' ');
    if (!v || value.some((x) => norm(x) === norm(v)) || value.length >= max) {
      setText('');
      return;
    }
    onChange([...value, v]);
    setText('');
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      if (text.trim()) {
        e.preventDefault();
        add(text);
      } else if (e.key === 'Enter') e.preventDefault();
    } else if (e.key === 'Backspace' && !text && value.length) {
      onChange(value.slice(0, -1));
    }
  };
  const filtered = suggestions.filter((s) => !value.some((v) => norm(v) === norm(s)));
  return (
    <div className="field">
      <label htmlFor={ids.id}>{label}</label>
      {value.length > 0 && (
        <div className="chips" style={{ marginBottom: 'var(--space-1)' }}>
          {value.map((k) => <KeywordChip key={k} name={k} onRemove={() => onChange(value.filter((x) => x !== k))} />)}
        </div>
      )}
      <input
        ref={inputRef}
        id={ids.id}
        className="input"
        list={listId}
        value={text}
        onChange={(e) => {
          const v = e.target.value;
          // Chọn từ danh sách gợi ý thì thêm luôn.
          if (filtered.some((s) => s === v)) add(v);
          else if (v.endsWith(',')) add(v.slice(0, -1));
          else setText(v);
        }}
        onKeyDown={onKey}
        onBlur={() => text.trim() && add(text)}
        aria-invalid={error ? true : undefined}
        aria-describedby={ids.describedBy}
        placeholder={value.length >= max ? `Đã đủ ${max} keyword` : 'Gõ keyword rồi nhấn Enter'}
        disabled={value.length >= max}
      />
      <datalist id={listId}>
        {filtered.slice(0, 50).map((s) => <option key={s} value={s} />)}
      </datalist>
      {hint && <span id={ids.hintId} className="field-hint">{hint}</span>}
      {error && <span id={ids.errId} className="field-error" role="alert">{error}</span>}
    </div>
  );
}

export function Badge({ tone, children }: { tone?: 'good' | 'review' | 'accent' | 'solid-review'; children: ReactNode }) {
  return <span className={`badge${tone ? ` badge-${tone}` : ''}`}>{children}</span>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="card empty">{children}</div>;
}

/** Sao chép chữ vào clipboard. Trả về false nếu trình duyệt từ chối. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/** Tải một file về máy, không cần máy chủ. */
export function downloadFile(filename: string, content: string, type = 'text/plain;charset=utf-8'): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
