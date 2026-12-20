import Phaser from 'phaser';
import { toCss } from './color';

/**
 * Icônes pixel art du menu de l'écran titre (14×14 « gros pixels », dessinées au démarrage, pas de fichier).
 * Chaque pixel d'icône fait 3 pixels de texture, affichée à l'échelle ½ : 21 px de mise en page,
 * soit des pixels entiers et nets à l'écran (caméra ×2).
 */
export type MenuIcon = 'adventure' | 'survival' | 'dex' | 'booster' | 'training' | 'achievements' | 'settings';

const PAL: Record<string, number> = {
  k: 0x0b0e16,
  w: 0xffffff,
  r: 0xe53935,
  R: 0xa31616,
  g: 0x5cc85a,
  G: 0x2f8a3a,
  b: 0x4a86e8,
  B: 0x2a4fa8,
  y: 0xffcb05,
  Y: 0xc79100,
  s: 0xc9d3ea,
  S: 0x6c7896,
  o: 0xff8a1f,
  n: 0x9a6232,
  c: 0xfff3b0,
  p: 0xb06bd8,
};

const ICONS: Record<MenuIcon, string[]> = {
  adventure: [
    '..............',
    '..kkkk........',
    '..knrrkk......',
    '..knrrrrkk....',
    '..knrrrrrrk...',
    '..knrRRrkk....',
    '..knrrkk......',
    '..knkk....kk..',
    '..kn.....kggk.',
    '..kn....kgwggk',
    '.kknkk.kgggGGk',
    'kGGGGGkggGGGGk',
    'kGGGGGGGGGGGGk',
    'kkkkkkkkkkkkkk',
  ],
  survival: [
    '......k.......',
    '.....kok......',
    '.....kook..k..',
    '....kooook.ok.',
    '...koooyook.k.',
    '..kooyyyyook..',
    '..koyyccyyook.',
    '.kooyccccyook.',
    '.koyycwwcyyok.',
    '.koyccwwccyok.',
    '.kooycwwcyook.',
    '..kooyccyook..',
    '...kkooook....',
    '.....kkkk.....',
  ],
  dex: [
    '....kkkkkk....',
    '..kkrrrrrrkk..',
    '.krrwwrrrrrRk.',
    '.krwwrrrrrrRk.',
    'krrrrrrrrrrrRk',
    'krrrrkkkkrrRRk',
    'kkkkkwwwwkkkkk',
    'kkkkkwwwwkkkkk',
    'kwwwwkkkkwwwsk',
    'kwwwwwwwwwwwsk',
    '.kwwwwwwwwwssk',
    '.ksswwwwwwsssk',
    '..kksssssskk..',
    '....kkkkkk....',
  ],
  booster: [
    '..kkkkkkkkkk..',
    '..kSsSsSsSsk..',
    '..kkkkkkkkkk..',
    '..kbbbbbbbbk..',
    '..kbbbbkbbBk..',
    '..kbbbkykbBk..',
    '..kbbkyyykBk..',
    '..kbkyyyyykk..',
    '..kbbkyyykBk..',
    '..kbbbkykbBk..',
    '..kbbbbkbbBk..',
    '..kkkkkkkkkk..',
    '..kSsSsSsSsk..',
    '..kkkkkkkkkk..',
  ],
  training: [
    '..............',
    '..............',
    '.kkk......kkk.',
    'kwsSk....kwsSk',
    'kwsSk....kwsSk',
    'kwsSkkkkkkwsSk',
    'kwsSnnnnnnwsSk',
    'kwsSnnnnnnwsSk',
    'kwsSkkkkkkwsSk',
    'kwsSk....kwsSk',
    'kwsSk....kwsSk',
    '.kkk......kkk.',
    '..............',
    '..............',
  ],
  achievements: [
    '..kkkkkkkkkk..',
    'kkkcyyyyyyYkkk',
    'kykcyyyyyyYkyk',
    'kykcyyyyyyYkyk',
    'kykkcyyyyYYkyk',
    '.kyykcyyyYkyk.',
    '..kkkcyyyYkk..',
    '....kkyyYkk...',
    '.....kyyYk....',
    '....kkyyYkk...',
    '...knnnnnnnk..',
    '...knyyyyynk..',
    '...knnnnnnnk..',
    '...kkkkkkkkk..',
  ],
  settings: [
    '.....kkkk.....',
    '..kk.kssk.kk..',
    '.kssksssskssk.',
    '.ksssssssssSk.',
    '..kssskksssk..',
    'kkssskSSkssSkk',
    'ksssk....kssSk',
    'ksssk....kSSSk',
    'kkssskssksSSkk',
    '..ksssSSsSSk..',
    '.kssSSSSSSSSk.',
    '.kSSkSSSSkSSk.',
    '..kk.kSSk.kk..',
    '.....kkkk.....',
  ],
};

const PX = 3;

export const menuIconKey = (icon: MenuIcon): string => `menu_icon_${icon}`;

export function generateMenuIcons(scene: Phaser.Scene): void {
  for (const [name, rows] of Object.entries(ICONS) as [MenuIcon, string[]][]) {
    const key = menuIconKey(name);
    if (scene.textures.exists(key)) continue;
    const tex = scene.textures.createCanvas(key, rows[0].length * PX, rows.length * PX);
    if (!tex) continue;
    const ctx = tex.getContext();
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const c = PAL[row[x]];
        if (c === undefined) continue;
        ctx.fillStyle = toCss(c);
        ctx.fillRect(x * PX, y * PX, PX, PX);
      }
    });
    tex.refresh();
  }
}
