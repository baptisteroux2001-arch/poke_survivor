import { defineConfig, type Plugin } from 'vite';
import { readdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const SPRITES_DIR = resolve(__dirname, 'public/sprites');

function listerSprites(): string[] {
  if (!existsSync(SPRITES_DIR)) return [];
  return readdirSync(SPRITES_DIR).filter((f) => f.toLowerCase().endsWith('.png'));
}

/**
 * Sert `sprites/manifest.json` : la liste des PNG présents dans public/sprites/.
 * Le jeu ne charge que ces images (pas de requêtes 404 pour les placeholders).
 * Ajouter une image puis recharger la page suffit, pas besoin de relancer le serveur.
 */
function manifesteSprites(): Plugin {
  return {
    name: 'manifeste-sprites',
    configureServer(server) {
      server.middlewares.use('/sprites/manifest.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(listerSprites()));
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'sprites/manifest.json', source: JSON.stringify(listerSprites()) });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [manifesteSprites()],
  server: { port: 5173, open: true },
  build: { chunkSizeWarningLimit: 2000 },
});
