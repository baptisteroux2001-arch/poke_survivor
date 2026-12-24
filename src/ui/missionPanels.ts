import Phaser from 'phaser';
import { DAILY_COUNT, LOGIN_DAYS, MAX_RANK, MONTH, WEEK_COUNT, dailyBonus, dailyReward, loginReward, missionDef, monthPrize, rewardShort, weekBonus, weekReward, type Reward } from '../config/missions.config';
import { menuIconKey } from '../gfx/menuIcons';
import { fmtNum } from '../config/achievements.config';
import { sfx } from '../gfx/sfx';
import { drawBarFill, UI } from '../gfx/uiKit';
import {
  claimDaily,
  claimLogin,
  claimMonth,
  claimWeek,
  loginPending,
  missionDone,
  missions,
  monthDone,
  monthEndsIn,
  rewardRank,
  weekOpensIn,
  weekPending,
  type Granted,
  type MissionSeries,
} from '../meta/missions';
import { Button } from './Button';
import { badge, DARK, fit, openModal, SOFT, type Modal } from './modal';
import { rewardIcon, rewardRow, showGranted } from './rewards';
import { label } from './text';

const ROW = 46;

const days = (n: number): string => `${n} jour${n > 1 ? 's' : ''}`;

/** Bouton « Récupérer » qui respire. */
function claimButton(scene: Phaser.Scene, c: Phaser.GameObjects.Container, x: number, y: number, w: number, onClick: () => void): void {
  const b = new Button(scene, x, y, 'Récupérer', onClick, w, 30, 'gold');
  c.add(b);
  scene.tweens.add({ targets: b, scale: 1.05, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
}

interface RowInfo {
  icon: string;
  text: string;
  got: number;
  target: number;
  rewards: Reward[];
  claimed: boolean;
  /** Ligne du bonus de la série complète. */
  bonus?: boolean;
  onClaim: () => void;
}

/** Ligne de mission : icône, texte, barre de progression, récompense, bouton. */
function missionRow(scene: Phaser.Scene, c: Phaser.GameObjects.Container, x: number, y: number, w: number, r: RowInfo): void {
  const done = r.got >= r.target;
  const g = scene.add.graphics();
  g.fillStyle(done && !r.claimed ? 0xfff0b8 : r.bonus ? 0xe4ecff : 0xffffff, 0.9).fillRoundedRect(x, y, w, ROW - 5, 6);
  g.lineStyle(1, r.bonus ? 0x8fa8dc : 0xc9c2a6).strokeRoundedRect(x, y, w, ROW - 5, 6);
  c.add(g);
  const cy = y + (ROW - 5) / 2;
  c.add(scene.add.image(x + 22, cy, menuIconKey(r.icon as Parameters<typeof menuIconKey>[0])).setScale(0.6));
  const barX = x + w - 380;
  c.add(fit(label(scene, x + 44, cy, r.text, 13, UI.textDark, DARK).setOrigin(0, 0.5), barX - x - 56));
  const bw = 104;
  g.fillStyle(UI.ink).fillRect(barX - 2, cy - 8, bw + 4, 16);
  g.fillStyle(0x3a4060).fillRect(barX, cy - 6, bw, 12);
  drawBarFill(g, barX, cy - 6, bw, 12, r.got / r.target, done ? UI.gold : 0x48b050);
  c.add(fit(label(scene, barX + bw / 2, cy - 1, `${fmtNum(r.got)} / ${fmtNum(r.target)}`, 11, '#ffffff', { strokeThickness: 3 }).setOrigin(0.5), bw - 4));
  c.add(rewardRow(scene, barX + bw + 14, cy, r.rewards, 150).setAlpha(r.claimed ? 0.45 : 1));
  if (r.claimed) c.add(label(scene, x + w - 52, cy, '✓', 20, '#2e9e44', DARK).setOrigin(0.5));
  else if (done) claimButton(scene, c, x + w - 52, cy, 94, r.onClaim);
}

function seriesRows(series: MissionSeries, reward: (i: number) => Reward[], bonus: Reward[], bonusText: string, count: number, claim: (slot: number | 'bonus') => void): RowInfo[] {
  const finished = series.list.filter(missionDone).length;
  return [
    ...series.list.map((m, i): RowInfo => {
      const d = missionDef(m.id);
      return { icon: d?.icon ?? 'star', text: d?.text(m.target) ?? m.id, got: m.got, target: m.target, rewards: reward(i), claimed: !!m.claimed, onClaim: () => claim(i) };
    }),
    { icon: 'login', text: bonusText, got: finished, target: count, rewards: bonus, claimed: !!series.bonus, bonus: true, onClaim: () => claim('bonus') },
  ];
}

/** Rang de récompenses, en bas des fenêtres. */
function rankLine(scene: Phaser.Scene, m: Modal, x: number, y: number, w: number): void {
  m.body.add(fit(label(scene, x, y, `Rang de récompenses ${rewardRank()}/${MAX_RANK} : avance dans l'Aventure pour l'augmenter (voir Succès, Divers).`, 11, SOFT, DARK).setOrigin(0.5), w));
}

function redraw(m: Modal, draw: () => void): void {
  m.body.removeAll(true);
  draw();
}

// ---------------------------------------------------------------- 7 jours

export function openLoginPanel(scene: Phaser.Scene, onChange: () => void, onClose: () => void): void {
  const W = 780;
  const H = 318;
  const m = openModal(scene, `RÉCOMPENSES ${LOGIN_DAYS} JOURS`, W, H, onClose);
  const { body: c, x, y } = m;
  const draw = () => {
    const st = missions();
    const rank = rewardRank();
    const pending = loginPending(st);
    c.add(label(scene, x + W / 2, y + 56, 'Un cadeau par jour de connexion. Si tu rates un jour, la série repart au jour 1.', 13, UI.textDark, DARK).setOrigin(0.5));
    const cw = (W - 36) / LOGIN_DAYS;
    for (let d = 1; d <= LOGIN_DAYS; d++) {
      const cx = x + 18 + cw * (d - 0.5);
      const top = y + 78;
      const got = st.login.claimed.includes(d);
      const ready = pending.includes(d);
      const today = d === st.login.step;
      const g = scene.add.graphics();
      g.fillStyle(ready ? 0xfff0b8 : got ? 0xdcf2d6 : d === LOGIN_DAYS ? 0xe4ecff : 0xffffff, 0.95).fillRoundedRect(cx - cw / 2 + 4, top, cw - 8, 184, 8);
      g.lineStyle(today ? 4 : 2, today ? 0xe53935 : 0xc9c2a6).strokeRoundedRect(cx - cw / 2 + 4, top, cw - 8, 184, 8);
      c.add(g);
      c.add(label(scene, cx, top + 17, `JOUR ${d}`, 14, today ? '#c62828' : UI.textDark, DARK).setOrigin(0.5));
      const list = loginReward(d, rank);
      const step = 98 / list.length;
      list.forEach((r, i) => {
        const cy = top + 32 + step * (i + 0.5);
        const small = list.length > 1;
        c.add(rewardIcon(scene, cx, cy - (small ? 8 : 12), r, r.kind === 'booster' ? (small ? 34 : 50) : small ? 28 : 42).setAlpha(got ? 0.5 : 1));
        const text = r.kind === 'training' ? 'Entraîn. gratuit' : rewardShort(r);
        c.add(fit(label(scene, cx, cy + (small ? 17 : 26), text, 12, '#7a5200', DARK).setOrigin(0.5), cw - 18));
      });
      const by = top + 160;
      if (ready)
        claimButton(scene, c, cx, by, cw - 18, () => {
          const r = claimLogin(d);
          if (!r.length) return;
          redraw(m, draw);
          onChange();
          showGranted(scene, r);
        });
      else c.add(label(scene, cx, by, got ? '✓' : d === st.login.step + 1 ? 'Demain' : 'À venir', got ? 22 : 12, got ? '#2e9e44' : SOFT, DARK).setOrigin(0.5));
    }
    rankLine(scene, m, x + W / 2, y + H - 26, W - 40);
  };
  draw();
}

// ---------------------------------------------------------------- missions du jour

export function openDailyPanel(scene: Phaser.Scene, onChange: () => void, onClose: () => void): void {
  const W = 800;
  const H = 100 + (DAILY_COUNT + 1) * ROW + 40;
  const m = openModal(scene, 'MISSIONS DU JOUR', W, H, onClose);
  const { body: c, x, y } = m;
  const draw = () => {
    const st = missions();
    const rank = rewardRank();
    const now = new Date();
    const left = 24 * 60 - now.getHours() * 60 - now.getMinutes();
    c.add(label(scene, x + W / 2, y + 56, `${DAILY_COUNT} nouvelles missions chaque jour à minuit : encore ${left >= 60 ? `${Math.floor(left / 60)} h ${String(left % 60).padStart(2, '0')}` : `${left} min`}.`, 13, UI.textDark, DARK).setOrigin(0.5));
    seriesRows(st.daily, (i) => dailyReward(i, rank), dailyBonus(rank), `Bonus : les ${DAILY_COUNT} missions terminées`, DAILY_COUNT, (slot) => {
      const r = claimDaily(slot);
      if (!r.length) return;
      redraw(m, draw);
      onChange();
      showGranted(scene, r);
    }).forEach((r, i) => missionRow(scene, c, x + 18, y + 78 + i * ROW, W - 36, r));
    rankLine(scene, m, x + W / 2, y + H - 26, W - 40);
  };
  draw();
}

// ---------------------------------------------------------------- missions des 30 jours

export function openMonthPanel(scene: Phaser.Scene, onChange: () => void, onClose: () => void): void {
  const W = 800;
  const H = 508;
  const m = openModal(scene, `MISSIONS ${MONTH.days} JOURS`, W, H, onClose);
  const { body: c, x, y } = m;
  const first = missions();
  // la plus ancienne semaine avec une récompense à prendre, sinon la semaine en cours
  let view = first.month.weeks.findIndex((w) => weekPending(w) > 0) + 1 || first.month.weeks.length;
  const after = (r: Granted[]) => {
    if (!r.length) return;
    redraw(m, draw);
    onChange();
    showGranted(scene, r);
  };
  function draw(): void {
    const st = missions();
    const rank = rewardRank();
    c.add(fit(label(scene, x + W / 2, y + 52, `Les semaines passées restent faisables. Fin de la série dans ${days(monthEndsIn(st))}, puis tout repart à zéro.`, 13, UI.textDark, DARK).setOrigin(0.5), W - 40));
    // onglets des semaines
    const tw = (W - 36) / MONTH.weeks;
    for (let k = 1; k <= MONTH.weeks; k++) {
      const w = st.month.weeks[k - 1];
      const tx = x + 18 + tw * (k - 0.5);
      const text = w ? `Semaine ${k} · ${w.list.filter(missionDone).length}/${WEEK_COUNT}` : `Semaine ${k} : dans ${days(weekOpensIn(k, st))}`;
      const b = new Button(scene, tx, y + 84, text, () => {
        if (!w || view === k) return;
        sfx.pick();
        view = k;
        redraw(m, draw);
      }, tw - 8, 34, k === view ? 'gold' : w ? 'blue' : 'dark');
      if (!w) b.setAlpha(0.65);
      c.add(b);
      if (w && weekPending(w)) c.add(badge(scene, tx + tw / 2 - 10, y + 70, weekPending(w)));
    }
    const week = st.month.weeks[view - 1];
    if (week)
      seriesRows(week, (i) => weekReward(view, i, rank), weekBonus(view, rank), `Bonus : la semaine ${view} terminée`, WEEK_COUNT, (slot) => after(claimWeek(view, slot))).forEach((r, i) =>
        missionRow(scene, c, x + 18, y + 110 + i * ROW, W - 36, r),
      );
    // grand prix : les 4 semaines
    const py = y + 110 + (WEEK_COUNT + 1) * ROW + 4;
    const total = MONTH.weeks * WEEK_COUNT;
    const n = st.month.weeks.reduce((s, w) => s + w.list.filter(missionDone).length, 0);
    const g = scene.add.graphics();
    g.fillStyle(monthDone(st) && !st.month.prize ? 0xffe27a : 0x283150).fillRoundedRect(x + 18, py, W - 36, 64, 8);
    g.lineStyle(3, UI.gold).strokeRoundedRect(x + 18, py, W - 36, 64, 8);
    c.add(g);
    const dark = monthDone(st) && !st.month.prize;
    c.add(label(scene, x + 34, py + 9, `GRAND PRIX · ${n}/${total} missions`, 15, dark ? '#7a3000' : '#ffcb05', dark ? DARK : {}));
    c.add(label(scene, x + 34, py + 35, 'Les 4 semaines terminées', 12, dark ? '#7a3000' : '#dfe6f7', dark ? DARK : { strokeThickness: 2 }));
    // fond clair sous les récompenses : même lecture que dans les lignes
    g.fillStyle(0xf8f6ea).fillRoundedRect(x + 288, py + 12, 380, 40, 6);
    c.add(rewardRow(scene, x + 300, py + 32, monthPrize(rank), 356, 24).setAlpha(st.month.prize ? 0.45 : 1));
    if (st.month.prize) c.add(label(scene, x + W - 70, py + 32, '✓', 22, '#69f08a').setOrigin(0.5));
    else if (dark) claimButton(scene, c, x + W - 70, py + 32, 92, () => after(claimMonth()));
    rankLine(scene, m, x + W / 2, y + H - 22, W - 40);
  }
  draw();
}
