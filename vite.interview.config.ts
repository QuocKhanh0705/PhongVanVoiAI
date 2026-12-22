import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

/** Đổi tên index.html thành interview.html trong bản build. */
function renameHtml(name: string): Plugin {
  return {
    name: 'rename-html',
    enforce: 'post',
    generateBundle(_opts, bundle) {
      const html = bundle['index.html'];
      if (html) {
        html.fileName = name;
      }
    },
  };
}

// Phần A: TypeScript thuần, build thành MỘT file HTML, không minify (Claude cần đọc hết file trước khi đăng).
// mode 'production' (mặc định khi build): MockAI bị thay bằng bản rỗng, không lọt vào artifact.
// mode 'e2e': build kèm MockAI ra artifact/.test/ để Playwright mở file như người dùng.
export default defineConfig(({ command, mode }) => {
  const withMock = command === 'serve' || mode === 'e2e';
  return {
    root: here('./interview'),
    base: './',
    resolve: {
      alias: {
        '@mock': here(withMock ? './interview/src/mockAI.ts' : './interview/src/mockAI.stub.ts'),
      },
    },
    server: { port: 5174, strictPort: true, fs: { allow: [here('.')] } },
    preview: { port: 4174, strictPort: true },
    plugins: [viteSingleFile({ removeViteModuleLoader: true }), renameHtml('interview.html')],
    build: {
      outDir: here(mode === 'e2e' ? './artifact/.test' : './artifact'),
      emptyOutDir: false,
      minify: false,
      cssMinify: false,
      sourcemap: false,
      modulePreload: false,
      reportCompressedSize: false,
    },
  };
});
