import { NavLink, Outlet, Link } from 'react-router';
import { icons } from './icons';
import { applyTheme, useResolvedTheme } from './theme';
import { repo } from '../db';
import { useLive } from './useLive';
import { Button } from './components';

const NAV = [
  { to: '/', label: 'Dashboard', icon: icons.dashboard, end: true },
  { to: '/notes', label: 'Ghi chú', icon: icons.notes },
  { to: '/jobs', label: 'Quét JD', icon: icons.jobs },
  { to: '/review', label: 'Ôn tập', icon: icons.review },
  { to: '/settings', label: 'Cài đặt', icon: icons.settings },
] as const;

export function Layout() {
  const theme = useResolvedTheme();
  const remind = useLive(() => repo.needsBackupReminder(), []);
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    void repo.updateSettings({ theme: next }).catch(() => undefined);
  };
  return (
    <div className="app">
      <a className="skip-link" href="#main" onClick={(e) => {
        e.preventDefault();
        document.getElementById('main')?.focus();
      }}>Bỏ qua điều hướng</a>
      <nav className="nav" aria-label="Điều hướng chính">
        <div className="nav-brand">Interview Coach</div>
        <ul className="nav-list">
          {NAV.map((n) => (
            <li key={n.to}>
              <NavLink to={n.to} end={'end' in n ? n.end : false} className="nav-link">
                {n.icon}
                <span>{n.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="nav-footer">
          <Button variant="ghost" onClick={toggle} aria-label={theme === 'dark' ? 'Đổi sang chế độ sáng' : 'Đổi sang chế độ tối'} className="nav-link" style={{ width: '100%', justifyContent: 'flex-start' }}>
            {theme === 'dark' ? icons.sun : icons.moon}
            <span className="theme-label">{theme === 'dark' ? 'Chế độ sáng' : 'Chế độ tối'}</span>
          </Button>
        </div>
      </nav>
      <div className="main-wrap">
        <main id="main" className="main" tabIndex={-1}>
          {remind && (
            <div className="banner" role="status">
              <span>Dữ liệu chỉ nằm trong trình duyệt này. Đã 7 ngày bạn chưa sao lưu.</span>
              <Link className="btn btn-sm" to="/settings#backup">Sao lưu ngay</Link>
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
