// Builds the web UI (src/web) into dist/web as plain HTML, JS and CSS files,
// which `stayinlane ui` and `stayinlane site` serve. React and Vite are only
// needed for this build step: people who install stayinlane never download them.

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'src/web',
  // Relative asset paths, so the pages work from any folder or URL path
  // (for example https://you.github.io/your-repo/ on GitHub Pages).
  base: './',
  plugins: [react()],
  build: {
    outDir: '../../dist/web',
    // dist/web is outside src/web, so Vite only empties it when told to.
    emptyOutDir: true,
  },
});
