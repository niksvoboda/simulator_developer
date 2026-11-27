import { defineConfig } from 'vite';

// base: './' — работает и на GitHub Pages в подпапке /repo/, и локально.
// Роутинг на хеше, поэтому относительные пути безопасны.
export default defineConfig({
  base: './',
  server: { host: true, port: 5173 },
  build: { target: 'es2020' },
});
