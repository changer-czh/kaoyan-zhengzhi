import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function injectSwVersionPlugin(): Plugin {
  return {
    name: 'inject-sw-version',
    closeBundle() {
      const distSwPath = path.resolve(__dirname, 'dist', 'sw.js');
      if (!fs.existsSync(distSwPath)) return;
      const version = `v-${new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)}`;
      const content = fs.readFileSync(distSwPath, 'utf8');
      fs.writeFileSync(distSwPath, content.replace(/__CACHE_VERSION__/g, version), 'utf8');
    },
  };
}

export default defineConfig({
  base: '/kaoyan-zhengzhi/',
  plugins: [react(), injectSwVersionPlugin()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
