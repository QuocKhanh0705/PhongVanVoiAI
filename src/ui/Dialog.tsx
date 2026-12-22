// Hộp thoại và ngăn bên dựa trên thẻ <dialog>: giữ focus bên trong, Esc để đóng, trả focus về nút đã mở.
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button } from './components';

interface DialogProps {
  open: boolean;
  /** Gọi khi người dùng muốn đóng (Esc, nút Đóng, bấm nền). Trả false để giữ mở. */
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  variant?: 'dialog' | 'drawer';
  /** Cho bấm ra ngoài để đóng. */
  closeOnBackdrop?: boolean;
}

export function Dialog({ open, onClose, title, children, footer, variant = 'dialog', closeOnBackdrop = true }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      opener.current = document.activeElement as HTMLElement | null;
      d.showModal();
    } else if (!open && d.open) {
      d.close();
      const back = opener.current;
      if (back && document.contains(back)) back.focus();
    }
  }, [open]);

  useEffect(() => {
    const d = ref.current;
    return () => {
      if (d?.open) d.close();
      const back = opener.current;
      if (back && document.contains(back)) back.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={variant}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onCloseRef.current();
      }}
      onClick={(e) => {
        if (closeOnBackdrop && e.target === ref.current) {
          const r = ref.current.getBoundingClientRect();
          const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
          if (!inside) onCloseRef.current();
        }
      }}
    >
      {open && (
        <>
          <div className={`${variant}-head`}>
            <h2 id={titleId}>{title}</h2>
            <Button variant="ghost" aria-label="Đóng" onClick={() => onCloseRef.current()}>✕</Button>
          </div>
          <div className={`${variant}-body`}>{children}</div>
          {footer && <div className="dialog-foot">{footer}</div>}
        </>
      )}
    </dialog>
  );
}

// ---------- Hộp thoại xác nhận dạng Promise ----------

interface ConfirmOptions {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  /** Các lựa chọn thêm, ví dụ Thay thế / Bỏ qua. Trả về value của nút được bấm. */
  choices?: { value: string; label: string; variant?: 'primary' | 'default' | 'danger' }[];
}

type ConfirmFn = (o: ConfirmOptions) => Promise<string | null>;
const ConfirmCtx = createContext<ConfirmFn | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<(ConfirmOptions & { resolve: (v: string | null) => void }) | null>(null);
  const confirm = useCallback<ConfirmFn>((o) => new Promise((resolve) => setState({ ...o, resolve })), []);
  const done = (v: string | null) => {
    state?.resolve(v);
    setState(null);
  };
  const choices = state?.choices ?? [
    { value: 'ok', label: state?.confirmLabel ?? 'Đồng ý', variant: state?.danger ? 'danger' : 'primary' },
  ];
  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      <Dialog
        open={state !== null}
        onClose={() => done(null)}
        title={state?.title ?? ''}
        footer={
          <>
            <Button onClick={() => done(null)}>{state?.cancelLabel ?? 'Hủy'}</Button>
            {choices.map((c, i) => (
              <Button key={c.value} variant={c.variant ?? 'default'} onClick={() => done(c.value)} autoFocus={i === choices.length - 1}>
                {c.label}
              </Button>
            ))}
          </>
        }
      >
        {typeof state?.message === 'string' ? <p>{state.message}</p> : state?.message}
      </Dialog>
    </ConfirmCtx.Provider>
  );
}

/** Hỏi xác nhận. Trả về value của lựa chọn, hoặc null khi hủy. Không có choices thì 'ok' nghĩa là đồng ý. */
export function useConfirm(): ConfirmFn {
  const c = useContext(ConfirmCtx);
  if (!c) throw new Error('Thiếu ConfirmProvider');
  return c;
}
