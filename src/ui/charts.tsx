// Biểu đồ Chart.js. Màu đọc từ biến CSS và vẽ lại khi đổi sáng/tối.
import { useEffect, useRef } from 'react';
import {
  Chart, Filler, Legend, LineController, LineElement, LinearScale, CategoryScale, PointElement,
  RadarController, RadialLinearScale, Tooltip, type ChartConfiguration,
} from 'chart.js';
import { cssVar, useResolvedTheme } from './theme';

Chart.register(RadarController, LineController, RadialLinearScale, LinearScale, CategoryScale, PointElement, LineElement, Filler, Tooltip, Legend);

function palette() {
  return {
    text: cssVar('--text'),
    muted: cssVar('--muted'),
    grid: cssVar('--border'),
    accent: cssVar('--accent'),
    series2: cssVar('--series-2'),
    surface: cssVar('--surface'),
    font: cssVar('--font'),
  };
}

export type Palette = ReturnType<typeof palette>;

/** Chart.js trên canvas. config tạo lại mỗi khi dữ liệu hoặc chế độ màu đổi. */
export function ChartCanvas({ label, build, deps, height = 300 }: {
  label: string; build: (p: Palette) => ChartConfiguration; deps: unknown[]; height?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const theme = useResolvedTheme();
  useEffect(() => {
    if (!ref.current) return;
    const p = palette();
    Chart.defaults.font.family = p.font;
    Chart.defaults.color = p.muted;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const config = build(p);
    config.options = { ...config.options, animation: reduced ? false : { duration: 180 }, responsive: true, maintainAspectRatio: false };
    const chart = new Chart(ref.current, config);
    ref.current.dataset.seriesColor = p.accent;
    return () => chart.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, ...deps]);
  return (
    <div style={{ position: 'relative', height, width: '100%' }}>
      <canvas ref={ref} role="img" aria-label={label} />
    </div>
  );
}
