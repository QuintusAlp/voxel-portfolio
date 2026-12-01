import { defineConfig } from 'vite';

// base './' makes the build work from any sub-path (e.g. GitHub Pages /portfolio/).
// three.js alone is ~500 kB minified (~130 kB gzipped), so raise the warning limit.
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 700 } });
