// Twilight Duel — every tuning number and colour in one place.
// The arena is a fixed 1280x720 logical stage; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 600, leftWall: 56, rightWall: 1224 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const FIGHTER = {
  width: 64,
  height: 118,
  walkSpeed: 300,
  jumpSpeed: 760,
  gravity: 2100,
  maxHp: 100,
  maxMeter: 100,
  specialCost: 50,
  blockDamage: 1,
};

/**
 * One move, in seconds. `activeAt`/`activeUntil` are the window inside the
 * move when its hitbox is live; `range` is how far past the attacker's front
 * the hitbox reaches; `reach` is the attack's vertical span.
 */
export const MOVES = {
  punch: { duration: 0.30, activeAt: 0.08, activeUntil: 0.16, range: 82, damage: 6, hitstun: 0.30, knockback: 120, meterGain: 8, whiff: 0.10 },
  kick: { duration: 0.46, activeAt: 0.14, activeUntil: 0.26, range: 112, damage: 10, hitstun: 0.42, knockback: 260, meterGain: 10, whiff: 0.16 },
  special: { duration: 0.52, activeAt: 0.20, activeUntil: 0.24, range: 0, damage: 12, hitstun: 0.45, knockback: 200, meterGain: 0, whiff: 0.20 },
  sweep: { duration: 0.52, activeAt: 0.16, activeUntil: 0.28, range: 96, damage: 8, hitstun: 0.38, knockback: 200, meterGain: 8, whiff: 0.16 },
};

export const PROJECTILE = { speed: 560, width: 34, height: 26, damage: 12, lifetime: 2.2 };

export const ROUND = { time: 60, winsNeeded: 2, introSeconds: 2.1, endSeconds: 2.6, koSlowmo: 1.1 };

export const PALETTE = {
  skyTop: '#1b1035',
  skyMid: '#4a2358',
  skyLow: '#c65a3c',
  moon: '#f6e3b4',
  moonGlow: 'rgba(246, 227, 180, 0.35)',
  mountainFar: '#2c1c46',
  mountainNear: '#1d1230',
  pagoda: '#140d24',
  floorTop: '#6b4a2f',
  floorDark: '#4a2f1d',
  floorLine: '#3a2413',
  lantern: '#ff9d45',
  lanternGlow: 'rgba(255, 157, 69, 0.30)',
  text: '#f5ead6',
  muted: '#b9a58c',
  panel: 'rgba(20, 12, 32, 0.72)',
  panelEdge: '#8a6a45',
  ember: '#ff7a2e',
  emberHot: '#ffc23d',
  frost: '#59d8ff',
  frostCold: '#c9f4ff',
  hpBack: '#2a1420',
  hpHigh: '#7ee081',
  hpMid: '#ffc23d',
  hpLow: '#ff5a4e',
  hpGhost: 'rgba(255, 255, 255, 0.85)',
  meter: '#ffd23d',
  meterBack: '#241a30',
  ko: '#ff4d3d',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const DISPLAY_FONT = '"Palatino Linotype", "Book Antiqua", Georgia, serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'twilight-duel.best';
