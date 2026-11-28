// Construit une version « une seule page » du jeu, publiable comme Artifact sur claude.ai.
// Phaser est chargé depuis jsDelivr (seuls quelques CDN sont autorisés dans un Artifact),
// le code du jeu est intégré dans la page. Résultats : dist-artifact/poke-survivor.html (version publiée,
// sans outils de debug) et dist-artifact/poke-survivor-debug.html (avec le panneau « ⚙ DEBUG »).
import { build } from 'vite';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { convertEditorGrid } from './spriteGrid.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'dist-artifact');
const phaserVersion = JSON.parse(readFileSync(resolve(root, 'node_modules/phaser/package.json'), 'utf8')).version;

// Réglages de la grille d'éditeur, lus dans game.config.ts (même conversion que le jeu).
const gameCfg = readFileSync(resolve(root, 'src/config/game.config.ts'), 'utf8');
const gridMatch = gameCfg.match(/editorGrid:\s*\{\s*block:\s*(\d+),\s*gridColors:\s*\[([^\]]*)\]/);
const editorGrid = { block: Number(gridMatch[1]), gridColors: gridMatch[2].split(',').map((x) => Number(x.trim())) };

// Sprites des Pokémon intégrés à la page (un Artifact ne peut pas charger d'images externes).
// Les captures d'éditeur des Pokémon sont converties à l'avance (voir spriteGrid.mjs) :
// sans perte, et la page reste bien sous la limite de 16 Mo.
let gain = 0;
const sprites = Object.fromEntries(
  ['pokemon', 'items', 'attacks', 'fx'].flatMap((folder) => {
    const dir = resolve(root, 'public/sprites', folder);
    return readdirSync(dir)
      .filter((f) => f.endsWith('.png'))
      .map((f) => {
        let buf = readFileSync(resolve(dir, f));
        if (folder === 'pokemon') {
          const small = convertEditorGrid(buf, editorGrid);
          if (small && small.length < buf.length) {
            gain += buf.length - small.length;
            buf = small;
          }
        }
        return [`sprites/${folder}/${f}`, `data:image/png;base64,${buf.toString('base64')}`];
      });
  }),
);
/** Code du jeu en un seul script (avec ou sans outils de debug). */
async function gameCode(debug) {
  await build({
    root,
    configFile: false,
    logLevel: 'warn',
    define: { 'import.meta.env.VITE_SANS_SPRITES': '"1"', 'import.meta.env.VITE_DEBUG': debug ? '"1"' : '"0"' },
    build: {
      outDir,
      emptyOutDir: false,
      lib: { entry: resolve(root, 'src/main.ts'), formats: ['iife'], name: 'PokeSurvivor', fileName: () => 'jeu.js' },
      rollupOptions: { external: ['phaser'], output: { globals: { phaser: 'Phaser' } } },
    },
  });
  const file = resolve(outDir, 'jeu.js');
  const code = readFileSync(file, 'utf8').replace(/<\/script/gi, '<\\/script');
  rmSync(file);
  return code;
}

const page = (code) => `<title>Poké Survivor</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@400;600;700&display=swap">
<link rel="stylesheet" crossorigin="anonymous" href="https://fonts.googleapis.com/css2?family=Jersey+10&text=0123456789&display=swap">
<link rel="stylesheet" crossorigin="anonymous" href="https://fonts.googleapis.com/css2?family=VT323&text=C&display=swap">
<style>
  /* Écran de jeu plein cadre, un seul thème sombre (choix délibéré). */
  :root { --fond: #0d0f14; --texte: #c9d3ea; --alerte: #ff6b6b; color-scheme: dark; }
  html, body { height: 100%; }
  body { margin: 0; background: var(--fond); color: var(--texte); overflow: hidden; font: 15px "Trebuchet MS", Verdana, sans-serif; }
  #jeu { width: 100%; height: 100%; }
  #jeu canvas { image-rendering: auto; outline: none; }
  #erreur { padding: 24px 16px; color: var(--alerte); }
</style>
<div id="jeu"></div>
<p id="erreur" hidden>Le moteur du jeu (Phaser) n'a pas pu être chargé. Vérifie ta connexion puis recharge la page.</p>
<script src="https://cdn.jsdelivr.net/npm/phaser@${phaserVersion}/dist/phaser.min.js"></script>
<script>window.__SPRITES__ = ${JSON.stringify(sprites)};</script>
<script>
if (!window.Phaser) { document.getElementById('erreur').hidden = false; } else {
${code}
}
</script>
`;
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
for (const [name, debug] of [['poke-survivor-debug.html', true], ['poke-survivor.html', false]]) {
  writeFileSync(resolve(outDir, name), page(await gameCode(debug)));
}
const html = readFileSync(resolve(outDir, 'poke-survivor.html'), 'utf8');
console.log(`dist-artifact/poke-survivor.html + poke-survivor-debug.html (${Math.round(html.length / 1024)} Ko dont ${Object.keys(sprites).length} sprites, ${Math.round(gain / 1024)} Ko gagnés par la conversion, Phaser ${phaserVersion} via jsDelivr)`);
