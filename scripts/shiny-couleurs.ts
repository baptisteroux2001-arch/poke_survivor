// Couleurs shiny des Pokémon du jeu : `npx vite-node scripts/shiny-couleurs.ts`
//
// Pour chaque Pokémon, on compare pixel par pixel ses sprites officiels normal et shiny (base PokeAPI/sprites)
// pour savoir en quelle couleur shiny devient chaque couleur normale ; puis chaque couleur de NOTRE dessin
// (public/sprites/pokemon/<id>.png) prend la couleur shiny de la couleur officielle la plus proche,
// avec le même écart de luminosité (les ombres et reflets du dessin sont gardés).
// Résultat : src/config/shiny.data.ts (couleur normale → couleur shiny, seulement les couleurs qui changent).
// Les sprites officiels téléchargés sont gardés dans scripts/.cache-shiny/ (pas dans le dépôt).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { ROSTER } from '../src/config/roster';
import { GAME } from '../src/config/game.config';
// @ts-expect-error module JavaScript sans types
import { convertEditorGrid } from './spriteGrid.mjs';

const root = resolve(import.meta.dirname, '..');
const cache = resolve(root, 'scripts/.cache-shiny');
mkdirSync(cache, { recursive: true });
const BASE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';

type RGB = [number, number, number];
const key = (c: RGB) => (c[0] << 16) | (c[1] << 8) | c[2];
const rgb = (k: number): RGB => [(k >> 16) & 255, (k >> 8) & 255, k & 255];
const lum = (c: RGB) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
const hex = (k: number) => k.toString(16).padStart(6, '0');

function official(dex: number, shiny: boolean): PNG {
  const file = resolve(cache, `${shiny ? 'shiny-' : ''}${dex}.png`);
  if (!existsSync(file)) execFileSync('curl', ['-sf', '--retry', '3', '-o', file, `${BASE}/${shiny ? 'shiny/' : ''}${dex}.png`]);
  return PNG.sync.read(readFileSync(file));
}

function ours(id: string): PNG {
  const raw = readFileSync(resolve(root, 'public/sprites/pokemon', `${id}.png`));
  const conv = convertEditorGrid(raw, GAME.sprites.editorGrid) as Buffer | null;
  return PNG.sync.read(conv ?? raw);
}

/** Couleur officielle normale → couleur shiny la plus fréquente au même endroit (et nombre de pixels). */
function officialMap(dex: number): Map<number, { to: number; n: number }> {
  const a = official(dex, false);
  const b = official(dex, true);
  const pairs = new Map<number, Map<number, number>>();
  const w = Math.min(a.width, b.width);
  const h = Math.min(a.height, b.height);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * a.width + x) * 4;
      const j = (y * b.width + x) * 4;
      if (a.data[i + 3] < 128 || b.data[j + 3] < 128) continue;
      const ka = key([a.data[i], a.data[i + 1], a.data[i + 2]]);
      const kb = key([b.data[j], b.data[j + 1], b.data[j + 2]]);
      const m = pairs.get(ka) ?? new Map<number, number>();
      m.set(kb, (m.get(kb) ?? 0) + 1);
      pairs.set(ka, m);
    }
  const out = new Map<number, { to: number; n: number }>();
  for (const [ka, m] of pairs) {
    let best = 0;
    let bestN = -1;
    let n = 0;
    for (const [kb, c] of m) {
      n += c;
      if (c > bestN) {
        best = kb;
        bestN = c;
      }
    }
    out.set(ka, { to: best, n });
  }
  return out;
}

const result: Record<string, string> = {};
let done = 0;
for (const p of ROSTER) {
  const map = officialMap(p.dex);
  // couleurs officielles assez présentes (les pixels isolés de l'anticrénelage faussent la correspondance)
  const pal = [...map.entries()].filter(([, v]) => v.n >= 3).map(([k, v]) => ({ from: rgb(k), to: rgb(v.to), same: k === v.to }));
  const img = ours(p.id);
  const colors = new Set<number>();
  for (let i = 0; i < img.data.length; i += 4) if (img.data[i + 3] > 0) colors.add(key([img.data[i], img.data[i + 1], img.data[i + 2]]));
  let packed = '';
  for (const k of colors) {
    const c = rgb(k);
    let near = pal[0];
    let dist = Infinity;
    for (const q of pal) {
      const d = 2 * (q.from[0] - c[0]) ** 2 + 4 * (q.from[1] - c[1]) ** 2 + 3 * (q.from[2] - c[2]) ** 2;
      if (d < dist) {
        dist = d;
        near = q;
      }
    }
    if (!near || near.same) continue; // couleur qui ne change pas en shiny (contours, yeux…)
    const f = (lum(c) + 8) / (lum(near.from) + 8);
    const s: RGB = [0, 1, 2].map((i) => Math.max(0, Math.min(255, Math.round(near.to[i] * f)))) as RGB;
    if (key(s) !== k) packed += hex(k) + hex(key(s));
  }
  result[p.id] = packed;
  if (++done % 50 === 0) console.log(`${done}/${ROSTER.length}`);
}

const body = Object.entries(result)
  .map(([id, s]) => `  ${/^[a-z_][a-z0-9_]*$/.test(id) ? id : JSON.stringify(id)}: '${s}',`)
  .join('\n');
writeFileSync(
  resolve(root, 'src/config/shiny.data.ts'),
  `// Fichier généré par scripts/shiny-couleurs.ts : ne pas modifier à la main.
// Pour chaque Pokémon : suite de paires de couleurs (6 + 6 chiffres hexadécimaux), couleur de son dessin → couleur shiny.
export const SHINY_COLORS: Record<string, string> = {
${body}
};
`,
);
console.log(`src/config/shiny.data.ts : ${ROSTER.length} Pokémon`);
