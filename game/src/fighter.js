// One fighter: position, health, meter, and the move state machine.
// A fighter is plain data; `world.js` owns the rules that change it, and
// `render.js` owns how each state looks.
import { FIELD, FIGHTER, MOVES } from './config.js';

/** The two original duelists. Nothing here copies a commercial character. */
export const DUELISTS = {
  ignis: {
    id: 'ignis',
    name: 'IGNIS',
    title: 'Ember Brawler',
    skin: '#e07840',
    gi: '#c93b2a',
    giDark: '#7e1f16',
    trim: '#ffc23d',
    hair: '#ff7a2e',
    aura: '#ff7a2e',
    projectile: 'ember',
  },
  nix: {
    id: 'nix',
    name: 'NIX',
    title: 'Frost Duelist',
    skin: '#cfe8f2',
    gi: '#2a7fa8',
    giDark: '#174a66',
    trim: '#c9f4ff',
    hair: '#59d8ff',
    aura: '#59d8ff',
    projectile: 'frost',
  },
};

export const STATE = {
  IDLE: 'idle',
  WALK: 'walk',
  JUMP: 'jump',
  CROUCH: 'crouch',
  BLOCK: 'block',
  PUNCH: 'punch',
  KICK: 'kick',
  SPECIAL: 'special',
  SWEEP: 'sweep',
  HIT: 'hit',
  KO: 'ko',
  WIN: 'win',
};

const ATTACK_STATE = { punch: STATE.PUNCH, kick: STATE.KICK, special: STATE.SPECIAL, sweep: STATE.SWEEP };

export function makeFighter(def, x, facing) {
  return {
    def,
    x,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing, // 1 = faces right, -1 = faces left
    width: FIGHTER.width,
    height: FIGHTER.height,
    hp: FIGHTER.maxHp,
    meter: 0,
    wins: 0,
    state: STATE.IDLE,
    stateT: 0, // seconds spent in the current state
    walkPhase: 0,
    attack: null, // { kind, hasHit, hasSpawned } while an attack is live
    blocking: false,
    crouching: false,
    onGround: true,
    flashT: 0, // white hit-flash timer
    koT: 0,
  };
}

/** Can this fighter start a new action right now? */
export function canAct(f) {
  return f.state === STATE.IDLE || f.state === STATE.WALK || f.state === STATE.CROUCH || f.state === STATE.BLOCK;
}

/** Is the fighter in the middle of an attack move? */
export function isAttacking(f) {
  return f.state === STATE.PUNCH || f.state === STATE.KICK || f.state === STATE.SPECIAL || f.state === STATE.SWEEP;
}

/** The move data of the attack currently running, or null. */
export function currentMove(f) {
  if (!f.attack) return null;
  return MOVES[f.attack.kind];
}

/** Start an attack. Returns false when it cannot start (busy, or no meter). */
export function startAttack(f, kind) {
  if (!canAct(f)) return false;
  if (kind === 'special' && f.meter < FIGHTER.specialCost) return false;
  if (kind === 'special') f.meter -= FIGHTER.specialCost;
  f.state = ATTACK_STATE[kind];
  f.stateT = 0;
  f.vx = 0;
  f.attack = { kind, hasHit: false, hasSpawned: false };
  return true;
}

/** Put the fighter into hitstun; `knockback` shoves them away from the attacker. */
export function takeHit(f, move, fromX) {
  f.state = STATE.HIT;
  f.stateT = 0;
  f.flashT = 0.12;
  f.vx = (f.x >= fromX ? 1 : -1) * move.knockback;
  f.attack = null;
}

/** Knock the fighter out: they fall and stay down for the round. */
export function knockOut(f) {
  f.hp = 0;
  f.state = STATE.KO;
  f.stateT = 0;
  f.koT = 0;
  f.attack = null;
  f.vx = 0;
}

/** The fighter's hurt box, as { left, right, top, bottom } in stage space. */
export function hurtBox(f) {
  const crouch = f.state === STATE.CROUCH || f.state === STATE.SWEEP;
  const height = f.state === STATE.KO ? 34 : crouch ? f.height * 0.68 : f.height;
  return {
    left: f.x - f.width / 2,
    right: f.x + f.width / 2,
    top: f.y - height,
    bottom: f.y,
  };
}

/** The attack's live hitbox, or null when the move is not in its active window. */
export function attackBox(f) {
  if (!isAttacking(f) || !f.attack) return null;
  const move = MOVES[f.attack.kind];
  if (f.attack.kind === 'special') return null; // the projectile carries the hit
  if (f.stateT < move.activeAt || f.stateT > move.activeUntil) return null;
  const box = hurtBox(f);
  const front = f.facing === 1 ? box.right : box.left;
  const low = f.attack.kind === 'sweep';
  return {
    left: f.facing === 1 ? front : front - move.range,
    right: f.facing === 1 ? front + move.range : front,
    top: low ? box.bottom - 34 : box.top + 18,
    bottom: box.bottom,
  };
}

/** Gain meter, capped at the maximum. */
export function gainMeter(f, amount) {
  f.meter = Math.min(FIGHTER.maxMeter, f.meter + amount);
}
