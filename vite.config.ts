import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// base tương đối: trang chạy được dưới mọi đường dẫn con, kể cả khi fork đổi tên repo.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: 'dist', emptyOutDir: true },
  server: { port: 5173, strictPort: true },
  // Chỉ quét trang web; interview/ có cấu hình riêng (alias @mock).
  optimizeDeps: { entries: ['index.html'] },
  preview: { port: 4173, strictPort: true },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
