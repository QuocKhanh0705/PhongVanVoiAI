// Thông báo ngắn, có nút Hoàn tác trong 5 giây. Đọc qua aria-live.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from './components';

export interface ToastInput {
  message: string;
  actionLabel?: string;
  onAction?: () => void | Promise<void>;
  /** Mili giây. Mặc định 5000. */
  duration?: number;
  tone?: 'info' | 'error';
}

interface ToastItem extends ToastInput {
  id: number;
}

const Ctx = createContext<((t: ToastInput) => void) | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    setItems((xs) => xs.filter((x) => x.id !== id));
    const t = timers.current.get(id);
    if (t) clearTimeout(t);
    timers.current.delete(id);
  }, []);

  const show = useCallback((t: ToastInput) => {
    const id = nextId.current++;
    setItems((xs) => [...xs.slice(-2), { ...t, id }]);
    timers.current.set(id, setTimeout(() => dismiss(id), t.duration ?? 5000));
  }, [dismiss]);

  useEffect(() => {
    const map = timers.current;
    return () => map.forEach((t) => clearTimeout(t));
  }, []);

  return (
    <Ctx.Provider value={show}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast${t.tone === 'error' ? ' toast-error' : ''}`}>
            <span>{t.message}</span>
            <span className="row" style={{ flexWrap: 'nowrap' }}>
              {t.actionLabel && t.onAction && (
                <Button size="sm" onClick={() => {
                  dismiss(t.id);
                  void t.onAction?.();
                }}>{t.actionLabel}</Button>
              )}
              <Button size="sm" variant="ghost" aria-label="Đóng thông báo" style={{ color: 'inherit', background: 'transparent', borderColor: 'transparent' }} onClick={() => dismiss(t.id)}>✕</Button>
            </span>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useToast(): (t: ToastInput) => void {
  const c = useContext(Ctx);
  if (!c) throw new Error('Thiếu ToastProvider');
  return c;
}
