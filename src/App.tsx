import { HashRouter, Route, Routes } from 'react-router';
import { Layout } from './ui/Layout';
import { ToastProvider } from './ui/Toast';
import { ConfirmProvider } from './ui/Dialog';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { NotesPage } from './features/notes/NotesPage';
import { JobsPage } from './features/jobs/JobsPage';
import { JobDetailPage } from './features/jobs/JobDetailPage';
import { SessionDetailPage } from './features/dashboard/SessionDetailPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { ReviewPage } from './features/review/ReviewPage';

function NotFound() {
  return <div className="page-head"><h1>Không tìm thấy trang</h1></div>;
}

export function App() {
  return (
    <ToastProvider>
      <ConfirmProvider>
        <HashRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<DashboardPage />} />
              <Route path="notes" element={<NotesPage />} />
              <Route path="jobs" element={<JobsPage />} />
              <Route path="jobs/:id" element={<JobDetailPage />} />
              <Route path="sessions/:id" element={<SessionDetailPage />} />
              <Route path="review" element={<ReviewPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </HashRouter>
      </ConfirmProvider>
    </ToastProvider>
  );
}
