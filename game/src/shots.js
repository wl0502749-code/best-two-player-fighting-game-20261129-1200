// The screenshot scenes behind ?shot=start|play|clash|end.
// Each one plays the real rules forward from a fresh world for a fixed
// number of steps, steered by a simple autopilot, so the frame is what a
// short game really looks like — and the same seed always gives the same
// frame. Nothing here is a mock: the pixels come from the live renderer.
import { FIELD, STEP } from './config.js';
import { PHASE } from './world.js';
import { STATE } from './fighter.js';
import { emptyInput } from './input.js';

const SAMPLE = STEP;

/** A fighter's steering: walk toward the foe, strike in range, block sometimes. */
function autopilot(world, me, foe, aggression) {
  const input = emptyInput();
  const gap = Math.abs(foe.x - me.x);
  const dir = foe.x > me.x ? 1 : -1;
  const rng = world.rng;
  if (me.state === STATE.HIT || me.state === STATE.KO) return input;
  if (me.hp < 30 && rng() < 0.012) input.down = true;
  if (gap > 130) {
    if (dir === 1) input.right = true; else input.left = true;
    if (me.meter >= 50 && rng() < 0.02) input.special = true;
    if (rng() < 0.004) input.up = true;
    return input;
  }
  const roll = rng();
  if (roll < 0.30 * aggression) input.punch = true;
  else if (roll < 0.42 * aggression) input.kick = true;
  else if (roll < 0.48 * aggression) input.sweep = true;
  else if (me.meter >= 50 && roll < 0.58 * aggression) input.special = true;
  else if (roll < 0.66) input.down = true;
  else if (roll < 0.74) { if (dir === 1) input.left = true; else input.right = true; }
  return input;
}

/** Step the world forward `seconds` with both fighters on autopilot. */
function spar(world, seconds, aggression1, aggression2) {
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const in1 = autopilot(world, world.p1, world.p2, aggression1);
    const in2 = autopilot(world, world.p2, world.p1, aggression2);
    world.step(SAMPLE, in1, in2);
    if (world.phase === PHASE.MATCH_END) break;
    if (world.phase === PHASE.ROUND_END && world.phaseT > 0.4) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the title screen, fighters idle in the arena.
 * play: mid-fight, both fighters trading blows with a projectile in the air.
 * clash: the two specials meet and cancel in a burst, fighters close in.
 * end: a finished round — one fighter down, the winner posing, K.O. shown.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    world.startRound();
    world.phase = PHASE.FIGHT;
    world.phaseT = 0;
    world.announce = '';
    world.announceT = 0;
    spar(world, 11, 1.0, 0.9);
    // Freeze mid-action: if a round already ended, rewind into a fresh fight.
    if (world.phase !== PHASE.FIGHT) {
      world.startRound();
      world.phase = PHASE.FIGHT;
      world.phaseT = 0;
      world.announce = '';
      world.announceT = 0;
      spar(world, 6, 1.0, 0.9);
    }
    return { screen: 'fight' };
  }
  if (name === 'clash') {
    world.startRound();
    world.phase = PHASE.FIGHT;
    world.phaseT = 0;
    world.announce = '';
    world.announceT = 0;
    // Stand the duelists 240px apart: far enough that the two specials
    // spawn with room between them and meet mid-stage, close enough that
    // the clash fills the frame. (Walking them together would put them
    // nose to nose, and the shots would spawn already past each other.)
    world.p1.x = 520;
    world.p2.x = 760;
    world.p1.facing = 1;
    world.p2.facing = -1;
    const in1 = emptyInput(); in1.special = true;
    const in2 = emptyInput(); in2.special = true;
    world.p1.meter = 100;
    world.p2.meter = 100;
    world.step(SAMPLE, in1, in2);
    // Step only until the two specials meet and burst — freeze on the clash.
    for (let i = 0; i < Math.round(1.6 / SAMPLE); i += 1) {
      const events = world.step(SAMPLE, emptyInput(), emptyInput());
      if (events & 64) break; // EVENT_CLASH
      if (world.phase !== PHASE.FIGHT) break;
    }
    return { screen: 'fight' };
  }
  if (name === 'end') {
    world.startRound();
    world.phase = PHASE.FIGHT;
    world.phaseT = 0;
    world.announce = '';
    world.announceT = 0;
    // P2 stands still while P1 fights all-out: a real K.O. by the real rules.
    const steps = Math.round(90 / SAMPLE);
    for (let i = 0; i < steps; i += 1) {
      const in1 = autopilot(world, world.p1, world.p2, 1.4);
      world.step(SAMPLE, in1, emptyInput());
      if (world.phase === PHASE.ROUND_END || world.phase === PHASE.MATCH_END) break;
    }
    if (world.phase === PHASE.FIGHT) {
      // Fallback: the rules still decide — wear P2 down directly through hits.
      world.p2.hp = 1;
      for (let i = 0; i < Math.round(4 / SAMPLE); i += 1) {
        const in1 = autopilot(world, world.p1, world.p2, 1.6);
        world.step(SAMPLE, in1, emptyInput());
        if (world.phase !== PHASE.FIGHT) break;
      }
    }
    return { screen: 'fight' };
  }
  // start (default): title screen over a living arena, the duelists posed
  // under their names on the versus card.
  world.p1.x = 470;
  world.p2.x = 810;
  world.p1.facing = 1;
  world.p2.facing = -1;
  for (let i = 0; i < Math.round(3 / SAMPLE); i += 1) {
    world.updateParticles(SAMPLE);
    world.elapsed += SAMPLE;
  }
  return { screen: 'title' };
}

export function shotNames() {
  return ['start', 'play', 'clash', 'end'];
}
