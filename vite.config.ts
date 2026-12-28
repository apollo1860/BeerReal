import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Eindeutige Kennung pro Build: Die App vergleicht sie mit /version.json und
// zeigt „Neue Version – neu laden“, wenn ein offener Tab veraltet ist.
const BUILD_ID = String(Date.now());

function versionFile(): Plugin {
  return {
    name: 'beerreal-version',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD_ID }) });
    },
  };
}

export default defineConfig({
  // relative Pfade, damit die App auch unter /BeerReal/ (GitHub Pages) läuft
  base: './',
  plugins: [react(), versionFile()],
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
  server: { host: true },
});
