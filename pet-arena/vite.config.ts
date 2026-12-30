import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { port: 5173, strictPort: true },
  // 不自动清空 dist：沙箱环境会拦截 rmSync；旧 hash 资源由 tools/clean_dist.py 清理
  build: { outDir: 'dist', emptyOutDir: false, target: 'chrome120' }
});
