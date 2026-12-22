import { Card, Choices } from '../../ui/components';
import { applyTheme, storedTheme } from '../../ui/theme';
import { repo } from '../../db';
import { useState } from 'react';
import { KeywordManager } from './KeywordManager';
import type { Theme } from '../../core/schemas';

export function SettingsPage() {
  const [theme, setTheme] = useState<Theme>(storedTheme());
  return (
    <>
      <div className="page-head"><h1>Cài đặt</h1></div>
      <div className="stack">
        <Card title="Giao diện" id="theme">
          <Choices<Theme>
            legend="Chế độ màu"
            name="theme"
            value={theme}
            options={[{ value: 'system', label: 'Theo hệ điều hành' }, { value: 'light', label: 'Sáng' }, { value: 'dark', label: 'Tối' }]}
            onChange={(t) => {
              setTheme(t);
              applyTheme(t);
              void repo.updateSettings({ theme: t }).catch(() => undefined);
            }}
          />
        </Card>
        <KeywordManager />
      </div>
    </>
  );
}
