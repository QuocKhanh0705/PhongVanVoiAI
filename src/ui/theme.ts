// Sáng/tối (C-01). Lựa chọn lưu ở localStorage (đọc trước khi vẽ trang, xem index.html) và Settings.
import { useSyncExternalStore } from 'react';
import type { Theme } from '../core/schemas';

export const THEME_KEY = 'ic-theme';
export const THEME_EVENT = 'ic-themechange';

export function storedTheme(): Theme {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === 'light' || t === 'dark' ? t : 'system';
  } catch {
    return 'system';
  }
}

const media = () => window.matchMedia?.('(prefers-color-scheme: dark)');

export function resolveTheme(t: Theme): 'light' | 'dark' {
  if (t !== 'system') return t;
  return media()?.matches ? 'dark' : 'light';
}

export function applyTheme(t: Theme): void {
  try {
    if (t === 'system') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, t);
  } catch {
    // Trình duyệt chặn localStorage: vẫn đổi được trong phiên này.
  }
  document.documentElement.setAttribute('data-theme', resolveTheme(t));
  window.dispatchEvent(new Event(THEME_EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(THEME_EVENT, cb);
  const m = media();
  const onMedia = () => {
    if (storedTheme() === 'system') {
      document.documentElement.setAttribute('data-theme', resolveTheme('system'));
      cb();
    }
  };
  m?.addEventListener('change', onMedia);
  return () => {
    window.removeEventListener(THEME_EVENT, cb);
    m?.removeEventListener('change', onMedia);
  };
}

/** Chế độ đang hiển thị: 'light' | 'dark'. */
export function useResolvedTheme(): 'light' | 'dark' {
  return useSyncExternalStore(subscribe, () => (document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'));
}

export function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
