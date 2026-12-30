// Construit une version « une seule page » du jeu, publiable comme Artifact sur claude.ai.
// Phaser est chargé depuis jsDelivr (seuls quelques CDN sont autorisés dans un Artifact),
// le code du jeu est intégré dans la page. Résultats : dist-artifact/poke-survivor.html (version publiée,
// sans outils de debug) et dist-artifact/poke-survivor-debug.html (avec le panneau « ⚙ DEBUG »).
// Version téléphone : dist-artifact/telephone/ (index.html + planches de sprites sprites-N-<empreinte>.png). Les sprites n'y sont
// pas intégrés un par un en data: (des centaines d'images dans la page empêchent de la partager hors de l'organisation) :
// ils sont regroupés en quelques planches, découpées par la page au chargement.
import { build } from 'vite';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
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
const spriteFiles = Object.fromEntries(
  ['pokemon', 'items', 'attacks', 'fx', 'neo'].flatMap((folder) => {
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
        return [`sprites/${folder}/${f}`, buf];
      });
  }),
);
const dataUris = Object.fromEntries(Object.entries(spriteFiles).map(([path, buf]) => [path, `data:image/png;base64,${buf.toString('base64')}`]));

/**
 * Grands dessins (cartes des mondes, mers, terrains, salles de la Ligue) : le jeu ne les charge que quand il en a besoin (src/gfx/neo.ts).
 * Version téléphone : ils restent des fichiers à part, à côté de la page, avec une empreinte dans le nom.
 */
const BIG = /^sprites\/neo\/(h?(monde|mer|ground|decor|room)|cendre)_/;

/**
 * Planches de sprites (version téléphone) : rangement en étagères, du plus haut au plus bas, dans des planches
 * de 1280 px de large (2048 de haut au plus), 1 px d'écart. Renvoie les PNG et la position de chaque sprite.
 */
function packAtlas(files) {
  const W = 1280;
  const MAX_H = 2048;
  const items = Object.entries(files)
    .map(([path, buf]) => ({ path, png: PNG.sync.read(buf) }))
    .sort((a, b) => b.png.height - a.png.height || b.png.width - a.png.width);
  const sheets = [];
  const frames = {};
  let sheet = null;
  let x = 0, y = 0, rowH = 0;
  const place = () => {
    sheet = { items: [], height: 0 };
    sheets.push(sheet);
    x = 0; y = 0; rowH = 0;
  };
  place();
  for (const it of items) {
    const { width: w, height: h } = it.png;
    if (x + w > W) { x = 0; y += rowH + 1; rowH = 0; }
    if (y + h > MAX_H) place();
    sheet.items.push({ it, x, y });
    frames[it.path] = [sheets.length - 1, x, y, w, h];
    x += w + 1;
    rowH = Math.max(rowH, h);
    sheet.height = Math.max(sheet.height, y + h);
  }
  const pngs = sheets.map((s) => {
    const out = new PNG({ width: W, height: s.height });
    for (const { it, x: sx, y: sy } of s.items) PNG.bitblt(it.png, out, 0, 0, it.png.width, it.png.height, sx, sy);
    // sans filtre, le pixel art se compresse souvent mieux : on garde le plus léger
    return [0, -1].map((filterType) => PNG.sync.write(out, { deflateLevel: 9, filterType })).sort((x, y) => x.length - y.length)[0];
  });
  return { pngs, frames };
}
/** Date de construction (heure de Paris), affichée en petit sur l'écran d'accueil : on voit si l'appli est à jour. */
const BUILD = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
  .format(new Date())
  .replace(' ', ' à ')
  .replace(':', 'h');

/** Code du jeu en un seul script (avec ou sans outils de debug ; version ordinateur ou téléphone). */
async function gameCode(debug, phone = false) {
  await build({
    root,
    configFile: false,
    logLevel: 'warn',
    define: { 'import.meta.env.VITE_BUILD': JSON.stringify(BUILD), 'import.meta.env.VITE_SANS_SPRITES': '"1"', 'import.meta.env.VITE_DEBUG': debug ? '"1"' : '"0"', 'import.meta.env.VITE_PHONE': phone ? '"1"' : '"0"' },
    build: {
      outDir,
      emptyOutDir: false,
      // anciens téléphones aussi : Safari 13 (iOS 13, iPhone 6s et plus récents), Chrome 80 (Android)
      target: ['es2019', 'safari13', 'chrome80'],
      lib: { entry: resolve(root, 'src/main.ts'), formats: ['iife'], name: 'PokeSurvivor', fileName: () => 'jeu.js' },
      rollupOptions: { external: ['phaser'], output: { globals: { phaser: 'Phaser' } } },
    },
  });
  const file = resolve(outDir, 'jeu.js');
  const code = readFileSync(file, 'utf8').replace(/<\/script/gi, '<\\/script');
  rmSync(file);
  return code;
}

/**
 * Page du jeu. `sprites` : les images intégrées (data:) ; sinon `atlas` : les planches (fichiers à côté de la page)
 * et la position de chaque sprite, découpés en images au chargement, avant de lancer le jeu.
 */
const PHASER_URL = `https://cdn.jsdelivr.net/npm/phaser@${phaserVersion}/dist/phaser.min.js`;

/** En-tête de l'appli (GitHub Pages) : icône, nom, plein écran sur l'écran d'accueil, mode hors connexion. */
const PWA_HEAD = `<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icone-192.png">
<link rel="apple-touch-icon" href="icone-180.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Poké Survivor">
<meta name="theme-color" content="#0d0f14">
<script>if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {}));</script>`;

const page = (code, { sprites, atlas, title = 'Poké Survivor', pwa = false }) => `<meta charset="utf-8">
<title>${title}</title>${pwa ? `\n${PWA_HEAD}` : ''}
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@400;600;700&display=swap">
<link rel="stylesheet" crossorigin="anonymous" href="https://fonts.googleapis.com/css2?family=Jersey+10&text=0123456789&display=swap">
<link rel="stylesheet" crossorigin="anonymous" href="https://fonts.googleapis.com/css2?family=VT323&text=C&display=swap">
<style>
  /* Écran de jeu plein cadre, un seul thème sombre (choix délibéré). */
  :root { --fond: #0d0f14; --texte: #c9d3ea; --alerte: #ff6b6b; color-scheme: dark; }
  html, body { height: 100%; }
  body { margin: 0; background: var(--fond); color: var(--texte); overflow: hidden; font: 15px "Trebuchet MS", Verdana, sans-serif; }
  /* encoche et barre d'accueil de l'iPhone (appli plein écran) : le jeu reste dans la zone visible */
  body { box-sizing: border-box; padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); }
  #jeu { width: 100%; height: 100%; }
  #jeu canvas { image-rendering: auto; outline: none; }
  #erreur { padding: 24px 16px; color: var(--alerte); }
</style>
<div id="jeu"></div>
<p id="erreur" hidden>Le moteur du jeu (Phaser) n'a pas pu être chargé. Vérifie ta connexion puis recharge la page.</p>
<script src="${PHASER_URL}"></script>
${
  sprites
    ? `<script>window.__SPRITES__ = ${JSON.stringify(sprites)};</script>
<script>
if (!window.Phaser) { document.getElementById('erreur').hidden = false; } else {
${code}
}
</script>`
    : `<script>
window.__ATLAS__ = ${JSON.stringify(atlas)};
(async () => {
  if (!window.Phaser) throw new Error('phaser');
  // planches de sprites -> une image par sprite (comme la version ordinateur, mais sans les intégrer à la page)
  const A = window.__ATLAS__;
  const load = (src) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });
  // juste après une mise à jour, une planche peut mettre quelques secondes à être en ligne : on réessaie
  const retry = (src, n) => load(src).catch((e) => { if (!n) throw e; return new Promise((r) => setTimeout(r, 1500)).then(() => retry(src, n - 1)); });
  const sheets = await Promise.all(A.sheets.map((src) => retry(src, 6)));
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  const S = { ...A.files };
  for (const [path, [s, x, y, w, h]] of Object.entries(A.frames)) {
    c.width = w;
    c.height = h;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(sheets[s], x, y, w, h, 0, 0, w, h);
    S[path] = c.toDataURL();
  }
  // les planches ne servent plus : le téléphone peut libérer leur mémoire
  sheets.length = 0;
  c.width = c.height = 0;
  window.__SPRITES__ = S;
${code}
})().catch(() => { document.getElementById('erreur').hidden = false; });
</script>`
}
`;
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
for (const [name, debug] of [['poke-survivor-debug.html', true], ['poke-survivor.html', false]]) {
  writeFileSync(resolve(outDir, name), page(await gameCode(debug), { sprites: dataUris }));
}
const html = readFileSync(resolve(outDir, 'poke-survivor.html'), 'utf8');
console.log(`dist-artifact/poke-survivor.html + poke-survivor-debug.html (${Math.round(html.length / 1024)} Ko dont ${Object.keys(spriteFiles).length} sprites, ${Math.round(gain / 1024)} Ko gagnés par la conversion, Phaser ${phaserVersion} via jsDelivr)`);

// version téléphone : page + planches de sprites
const phoneDir = resolve(outDir, 'telephone');
mkdirSync(phoneDir, { recursive: true });
const { pngs, frames } = packAtlas(Object.fromEntries(Object.entries(spriteFiles).filter(([path]) => !BIG.test(path))));
const bigFiles = Object.fromEntries(
  Object.entries(spriteFiles)
    .filter(([path]) => BIG.test(path))
    .map(([path, buf]) => {
      const name = `${path.slice(path.lastIndexOf('/') + 1, -4)}-${createHash('sha256').update(buf).digest('hex').slice(0, 8)}.png`;
      mkdirSync(resolve(phoneDir, 'cartes'), { recursive: true });
      writeFileSync(resolve(phoneDir, 'cartes', name), buf);
      return [path, `cartes/${name}`];
    }),
);
const sheetNames = pngs.map((png, i) => {
  // Empreinte du contenu dans le nom : la page et ses planches vont toujours ensemble. Avec un nom fixe, l'appli ouvrait
  // la nouvelle page avec l'ancienne planche gardée en mémoire, et tous les Pokémon étaient mal découpés.
  const name = `sprites-${i}-${createHash('sha256').update(png).digest('hex').slice(0, 10)}.png`;
  writeFileSync(resolve(phoneDir, name), png);
  return name;
});
const phoneCode = await gameCode(false, true);
const phoneHtml = page(phoneCode, { atlas: { sheets: sheetNames, frames, files: bigFiles }, title: 'Poké Survivor Téléphone' });
writeFileSync(resolve(phoneDir, 'index.html'), phoneHtml);

// appli (GitHub Pages, dossier dist-pages/) : la version téléphone + icônes, manifeste et mode hors connexion
const pagesDir = resolve(root, 'dist-pages');
rmSync(pagesDir, { recursive: true, force: true });
mkdirSync(pagesDir, { recursive: true });
const appHtml = page(phoneCode, { atlas: { sheets: sheetNames, frames, files: bigFiles }, pwa: true });
writeFileSync(resolve(pagesDir, 'index.html'), appHtml);
mkdirSync(resolve(pagesDir, 'cartes'), { recursive: true });
for (const name of [...sheetNames, ...Object.values(bigFiles)]) copyFileSync(resolve(phoneDir, name), resolve(pagesDir, name));
const appFiles = ['manifest.webmanifest', 'icone-180.png', 'icone-192.png', 'icone-512.png'];
for (const name of appFiles) copyFileSync(resolve(root, 'appli', name), resolve(pagesDir, name));
const version = createHash('sha256').update(appHtml).update(pngs.map((p) => p.toString('base64')).join('')).digest('hex').slice(0, 12);
const sw = readFileSync(resolve(root, 'appli/sw.js'), 'utf8')
  .replace('__VERSION__', version)
  .replace('__FILES__', JSON.stringify(['./', 'index.html', ...sheetNames, ...appFiles]))
  .replace('__MAPS__', JSON.stringify(Object.values(bigFiles)))
  .replace('__PHASER__', JSON.stringify(PHASER_URL));
writeFileSync(resolve(pagesDir, 'sw.js'), sw);
// pas de traitement Jekyll sur GitHub Pages
writeFileSync(resolve(pagesDir, '.nojekyll'), '');
console.log(`dist-pages/ (appli GitHub Pages, version ${version})`);
console.log(`dist-artifact/telephone/ (page ${Math.round(phoneHtml.length / 1024)} Ko, ${sheetNames.length} planches de sprites, ${Object.keys(bigFiles).length} cartes, ${Math.round(pngs.reduce((t, p) => t + p.length, 0) / 1024)} Ko)`);
