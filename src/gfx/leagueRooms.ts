/**
 * Mesures des salles de la Ligue, en gros pixels (1 = 3 pixels du dessin). Dessins : `room_<n>` et `hroom_<n>` (Hardcore),
 * sprites/neo/, faits par scripts/dessins/salles.py (1-5 : Kanto) et salles2.py (6-25 : les autres régions, et le Hardcore).
 */
export const ROOM_W = 143;
export const ROOM_H = 66;
/** Salle d'un Maître de la Ligue : plus haute. */
export const MASTER_H = 80;
/** Hauteur du mur du fond ; l'estrade du boss est juste devant. */
export const ROOM_WALL = 24;
export const ROOM_DAIS_DY = 6;
/** Couleur des braises de chaque salle en Hardcore. */
export const ROOM_EMBER = [0x4cc8ff, 0xffc83c, 0xff6a1c, 0xd04cff, 0xffa42c, 0x9cf02c, 0x5cf0a0, 0xb84cff, 0x3ca0ff, 0xff8a3c, 0xff4c8c, 0x4cb8ff, 0xc03cff, 0xff5a14, 0xff4cb0, 0xffb02c, 0x4cf0c0, 0x8a6cff, 0xff8a1c, 0x4c9cff, 0x4ce0ff, 0xffc83c, 0xff6a1c, 0x4cd8ff, 0xff4c1c];
