// The fight itself: fixed-step simulation, no DOM, no rendering.
// `World` owns the two fighters, projectiles, particles, the round timer and
// the round/match flow, and reports what happened as event flags so the
// shell (main.js) and the screenshot stager (shots.js) can react.
import { FIELD, FIGHTER, MOVES, PROJECTILE, ROUND, STEP } from './config.js';
import { mulberry32, range } from './random.js';
import {
  DUELISTS, STATE, attackBox, canAct, currentMove, gainMeter, hurtBox,
  knockOut, makeFighter, startAttack, takeHit,
} from './fighter.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCKED = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND_OVER = 8;
export const EVENT_MATCH_OVER = 16;
export const EVENT_PROJECTILE = 32;
export const EVENT_CLASH = 64;
export const EVENT_JUMP = 128;
export const EVENT_LAND = 256;

export const PHASE = {
  INTRO: 'intro',
  FIGHT: 'fight',
  ROUND_END: 'round_end',
  MATCH_END: 'match_end',
};

const SPAWN_LEFT = 380;
const SPAWN_RIGHT = 900;

export class World {
  constructor(seed = 1) {
    this.seed = seed;
    this.rng = mulberry32(seed);
    this.reset();
  }

  reset() {
    this.rng = mulberry32(this.seed);
    this.p1 = makeFighter(DUELISTS.ignis, SPAWN_LEFT, 1);
    this.p2 = makeFighter(DUELISTS.nix, SPAWN_RIGHT, -1);
    this.projectiles = [];
    this.particles = [];
    this.announce = '';
    this.announceT = 0;
    this.round = 1;
    this.timer = ROUND.time;
    this.phase = PHASE.INTRO;
    this.phaseT = 0;
    this.timeScale = 1;
    this.slowmoT = 0;
    this.shake = 0;
    this.hitstopT = 0;
    this.winner = null;
    this.roundWinner = null;
    this.events = 0;
    this.elapsed = 0;
    this.spawnAmbient();
  }

  /** Start a fresh round (or the match) after the intro banner. */
  startRound() {
    this.p1.hp = FIGHTER.maxHp;
    this.p2.hp = FIGHTER.maxHp;
    this.p1.meter = 0;
    this.p2.meter = 0;
    this.p1.x = SPAWN_LEFT;
    this.p2.x = SPAWN_RIGHT;
    for (const f of [this.p1, this.p2]) {
      f.state = STATE.IDLE;
      f.stateT = 0;
      f.vx = 0;
      f.vy = 0;
      f.y = FIELD.groundY;
      f.attack = null;
      f.onGround = true;
    }
    this.projectiles = [];
    this.timer = ROUND.time;
    this.phase = PHASE.INTRO;
    this.phaseT = 0;
    this.announce = `ROUND ${this.round}`;
    this.announceT = ROUND.introSeconds;
    this.timeScale = 1;
    this.slowmoT = 0;
    this.roundWinner = null;
  }

  /**
   * One fixed step. `in1`/`in2` are input snapshots { left, right, up, down,
   * punch, kick, special, sweep } for each fighter. Returns the event flags.
   */
  step(dt, in1, in2) {
    this.events = 0;
    this.elapsed += dt;
    if (this.hitstopT > 0) {
      this.hitstopT -= dt;
      this.updateParticles(dt);
      return this.events;
    }
    const scaled = dt * this.timeScale;
    if (this.slowmoT > 0) {
      this.slowmoT -= dt;
      if (this.slowmoT <= 0) this.timeScale = 1;
    }
    this.phaseT += scaled;

    if (this.phase === PHASE.INTRO) {
      if (this.phaseT >= ROUND.introSeconds) {
        this.phase = PHASE.FIGHT;
        this.phaseT = 0;
        this.announce = 'FIGHT!';
        this.announceT = 0.7;
      }
      this.updateParticles(scaled);
      return this.events;
    }
    if (this.phase === PHASE.ROUND_END || this.phase === PHASE.MATCH_END) {
      this.updateFighters(scaled, { left: false, right: false, up: false, down: false, punch: false, kick: false, special: false, sweep: false }, { left: false, right: false, up: false, down: false, punch: false, kick: false, special: false, sweep: false });
      this.updateProjectiles(scaled);
      this.updateParticles(scaled);
      if (this.announceT > 0) this.announceT -= scaled;
      return this.events;
    }

    // FIGHT phase.
    this.timer -= scaled;
    if (this.announceT > 0) this.announceT -= scaled;
    if (this.timer <= 0) {
      this.timer = 0;
      this.endRoundByTime();
      return this.events;
    }
    this.updateFighters(scaled, in1, in2);
    this.resolveHits();
    this.updateProjectiles(scaled);
    this.updateParticles(scaled);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - scaled * 26);
    return this.events;
  }

  updateFighters(dt, in1, in2) {
    this.updateFighter(this.p1, in1, this.p2, dt);
    this.updateFighter(this.p2, in2, this.p1, dt);
    // Fighters face each other and never pass through one another.
    for (const f of [this.p1, this.p2]) {
      if (f.state !== STATE.KO && f.state !== STATE.WIN) {
        f.facing = f.x < (f === this.p1 ? this.p2.x : this.p1.x) ? 1 : -1;
      }
    }
    const a = this.p1;
    const b = this.p2;
    const overlap = (a.width / 2 + b.width / 2) - Math.abs(a.x - b.x);
    if (overlap > 0 && a.y === FIELD.groundY && b.y === FIELD.groundY && a.state !== STATE.KO && b.state !== STATE.KO) {
      const push = overlap / 2;
      const dir = a.x < b.x ? -1 : 1;
      a.x = Math.max(FIELD.leftWall, Math.min(FIELD.rightWall, a.x + dir * push));
      b.x = Math.max(FIELD.leftWall, Math.min(FIELD.rightWall, b.x - dir * push));
    }
  }

  updateFighter(f, input, foe, dt) {
    f.stateT += dt;
    if (f.flashT > 0) f.flashT -= dt;
    const move = currentMove(f);

    if (f.state === STATE.KO || f.state === STATE.WIN) {
      f.vx = 0;
      this.applyPhysics(f, dt);
      return;
    }
    if (f.state === STATE.HIT) {
      if (f.stateT >= (move ? move.hitstun : 0.3)) {
        f.state = STATE.IDLE;
        f.stateT = 0;
        f.vx = 0;
      }
      this.applyPhysics(f, dt);
      return;
    }
    if (move) {
      if (f.stateT >= move.duration) {
        f.state = STATE.IDLE;
        f.stateT = 0;
        f.attack = null;
      } else if (f.attack.kind === 'special' && !f.attack.hasSpawned && f.stateT >= move.activeAt) {
        f.attack.hasSpawned = true;
        this.spawnProjectile(f);
      }
      this.applyPhysics(f, dt);
      return;
    }

    // Standing / moving / blocking.
    const wantBlock = input.down && f.onGround;
    const wantCrouch = input.down && f.onGround && !wantBlock;
    f.blocking = wantBlock;
    f.crouching = wantCrouch;
    if (!f.onGround) {
      f.state = STATE.JUMP;
    } else if (wantBlock) {
      f.state = STATE.BLOCK;
    } else if (wantCrouch) {
      f.state = STATE.CROUCH;
    } else if (input.left || input.right) {
      f.state = STATE.WALK;
      const dir = input.left ? -1 : 1;
      f.vx = dir * FIGHTER.walkSpeed;
      f.walkPhase += dt * 11;
    } else {
      f.state = STATE.IDLE;
      f.vx = 0;
    }

    if (input.up && f.onGround && canAct(f)) {
      f.vy = -FIGHTER.jumpSpeed;
      f.onGround = false;
      f.state = STATE.JUMP;
      f.stateT = 0;
      this.events |= EVENT_JUMP;
      this.burst(f.x, FIELD.groundY, 6, '#d8c9a8', 90);
    }
    if (input.sweep && f.onGround && canAct(f)) {
      if (startAttack(f, 'sweep')) this.events |= EVENT_PROJECTILE;
    } else if (input.punch && canAct(f)) {
      startAttack(f, 'punch');
    } else if (input.kick && canAct(f)) {
      startAttack(f, 'kick');
    } else if (input.special && canAct(f)) {
      if (startAttack(f, 'special')) this.events |= EVENT_PROJECTILE;
    }

    this.applyPhysics(f, dt);
  }

  applyPhysics(f, dt) {
    if (!f.onGround) f.vy += FIGHTER.gravity * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (f.y >= FIELD.groundY) {
      if (!f.onGround && f.vy > 300) {
        this.events |= EVENT_LAND;
        this.burst(f.x, FIELD.groundY, 5, '#d8c9a8', 70);
      }
      f.y = FIELD.groundY;
      f.vy = 0;
      f.onGround = true;
    }
    if (f.onGround && f.state !== STATE.HIT) f.vx *= Math.pow(0.0001, dt);
    f.x = Math.max(FIELD.leftWall, Math.min(FIELD.rightWall, f.x));
  }

  resolveHits() {
    for (const [attacker, defender] of [[this.p1, this.p2], [this.p2, this.p1]]) {
      if (!attacker.attack || attacker.attack.hasHit) continue;
      const box = attackBox(attacker);
      if (!box) continue;
      const target = hurtBox(defender);
      if (defender.state === STATE.KO) continue;
      const overlaps = box.left < target.right && box.right > target.left && box.top < target.bottom && box.bottom > target.top;
      if (!overlaps) continue;
      attacker.attack.hasHit = true;
      const move = MOVES[attacker.attack.kind];
      this.applyDamage(attacker, defender, move);
    }
  }

  applyDamage(attacker, defender, move) {
    const blocked = defender.blocking && defender.onGround && defender.facing === -attacker.facing;
    const cx = (Math.max(attackBox(attacker)?.left ?? defender.x, hurtBox(defender).left) + Math.min(attackBox(attacker)?.right ?? defender.x, hurtBox(defender).right)) / 2;
    const cy = hurtBox(defender).top + 40;
    if (blocked) {
      defender.hp = Math.max(1, defender.hp - FIGHTER.blockDamage);
      defender.vx = (defender.x >= attacker.x ? 1 : -1) * 90;
      gainMeter(attacker, 3);
      gainMeter(defender, 4);
      this.events |= EVENT_BLOCKED;
      this.burst(cx, cy, 8, '#9fd8ff', 160);
      this.hitstopT = 0.05;
      return;
    }
    defender.hp -= move.damage;
    gainMeter(attacker, move.meterGain);
    gainMeter(defender, 5);
    this.events |= EVENT_HIT;
    this.hitstopT = move.damage >= 10 ? 0.09 : 0.06;
    this.shake = move.damage >= 10 ? 9 : 5;
    this.burst(cx, cy, move.damage >= 10 ? 18 : 12, attacker.def.aura, 260);
    this.burst(cx, cy, 6, '#ffffff', 200);
    if (defender.hp <= 0) {
      this.finishRound(attacker, defender);
    } else {
      takeHit(defender, move, attacker.x);
    }
  }

  spawnProjectile(f) {
    this.projectiles.push({
      x: f.x + f.facing * 52,
      y: f.y - 78,
      vx: f.facing * PROJECTILE.speed,
      owner: f,
      kind: f.def.projectile,
      age: 0,
    });
    this.events |= EVENT_PROJECTILE;
  }

  updateProjectiles(dt) {
    // First pass: move every projectile and find the ones that meet
    // head-on. Two opposing projectiles that touch cancel each other.
    const clashed = new Set();
    for (const p of this.projectiles) {
      p.age += dt;
      p.x += p.vx * dt;
      for (const q of this.projectiles) {
        if (q === p || q.owner === p.owner) continue;
        if (Math.abs(q.x - p.x) < 30 && Math.abs(q.y - p.y) < 30) {
          clashed.add(p);
          clashed.add(q);
        }
      }
    }
    if (clashed.size > 0) {
      let bx = 0;
      let by = 0;
      for (const p of clashed) { bx += p.x; by += p.y; }
      bx /= clashed.size;
      by /= clashed.size;
      this.burst(bx, by, 22, '#ffffff', 300);
      this.burst(bx, by, 12, '#ff7a2e', 220);
      this.burst(bx, by, 12, '#59d8ff', 220);
      this.events |= EVENT_CLASH;
      this.shake = Math.max(this.shake, 7);
      this.hitstopT = Math.max(this.hitstopT, 0.07);
    }
    const kept = [];
    for (const p of this.projectiles) {
      if (clashed.has(p)) continue;
      const foe = p.owner === this.p1 ? this.p2 : this.p1;
      const box = hurtBox(foe);
      if (foe.state !== STATE.KO && p.x > box.left - 12 && p.x < box.right + 12 && p.y > box.top && p.y < box.bottom) {
        this.burst(p.x, p.y, 14, p.owner.def.aura, 240);
        this.applyDamage(p.owner, foe, { ...MOVES.special, damage: PROJECTILE.damage });
        continue;
      }
      if (p.age < PROJECTILE.lifetime && p.x > FIELD.leftWall - 40 && p.x < FIELD.rightWall + 40) kept.push(p);
    }
    this.projectiles = kept;
    for (const p of this.projectiles) {
      if (this.rng() < 0.6) {
        this.particles.push({
          x: p.x, y: p.y + range(this.rng, -8, 8),
          vx: range(this.rng, -30, 30), vy: range(this.rng, -30, 30),
          life: 0.35, maxLife: 0.35, size: range(this.rng, 3, 7),
          color: p.kind === 'ember' ? '#ff9d45' : '#9fe8ff',
        });
      }
    }
  }

  burst(x, y, count, color, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = this.rng() * Math.PI * 2;
      const v = range(this.rng, speed * 0.3, speed);
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 60,
        life: range(this.rng, 0.25, 0.6),
        maxLife: 0.6,
        size: range(this.rng, 2, 6),
        color,
      });
    }
  }

  spawnAmbient() {
    this.ambient = [];
    for (let i = 0; i < 46; i += 1) {
      this.ambient.push({
        x: range(this.rng, 0, FIELD.width),
        y: range(this.rng, 0, FIELD.height),
        vy: range(this.rng, 12, 34),
        vx: range(this.rng, -8, 8),
        size: range(this.rng, 1.5, 3.5),
        ember: this.rng() < 0.5,
        phase: range(this.rng, 0, Math.PI * 2),
      });
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const a of this.ambient) {
      a.y += a.vy * dt;
      a.x += a.vx * dt + Math.sin(this.elapsed * 0.7 + a.phase) * 6 * dt;
      if (a.y > FIELD.height) { a.y = -4; a.x = range(this.rng, 0, FIELD.width); }
    }
  }

  finishRound(winner, loser) {
    knockOut(loser);
    winner.wins += 1;
    winner.state = STATE.WIN;
    winner.stateT = 0;
    this.roundWinner = winner;
    this.events |= EVENT_KO | EVENT_ROUND_OVER;
    this.timeScale = 0.25;
    this.slowmoT = ROUND.koSlowmo;
    this.shake = 14;
    this.announce = 'K.O.!';
    this.announceT = ROUND.endSeconds;
    this.phase = PHASE.ROUND_END;
    this.phaseT = 0;
    this.burst(loser.x, loser.y - 60, 30, winner.def.aura, 320);
    if (winner.wins >= ROUND.winsNeeded) {
      this.winner = winner;
      this.phase = PHASE.MATCH_END;
      this.events |= EVENT_MATCH_OVER;
      this.announce = `${winner.def.name} WINS!`;
    }
  }

  endRoundByTime() {
    const winner = this.p1.hp === this.p2.hp ? null : this.p1.hp > this.p2.hp ? this.p1 : this.p2;
    if (!winner) {
      this.announce = 'DRAW — ROUND AGAIN';
      this.announceT = ROUND.endSeconds;
      this.phase = PHASE.ROUND_END;
      this.phaseT = 0;
      this.roundWinner = null;
      this.events |= EVENT_ROUND_OVER;
      return;
    }
    const loser = winner === this.p1 ? this.p2 : this.p1;
    knockOut(loser);
    winner.wins += 1;
    winner.state = STATE.WIN;
    winner.stateT = 0;
    this.roundWinner = winner;
    this.announce = 'TIME UP!';
    this.announceT = ROUND.endSeconds;
    this.phase = PHASE.ROUND_END;
    this.phaseT = 0;
    this.events |= EVENT_ROUND_OVER;
    if (winner.wins >= ROUND.winsNeeded) {
      this.winner = winner;
      this.phase = PHASE.MATCH_END;
      this.events |= EVENT_MATCH_OVER;
      this.announce = `${winner.def.name} WINS!`;
    }
  }

  /** Advance to the next round, or restart the match after a win. */
  advance() {
    if (this.phase === PHASE.MATCH_END) {
      this.round = 1;
      this.p1.wins = 0;
      this.p2.wins = 0;
      this.winner = null;
      this.startRound();
      return;
    }
    if (this.roundWinner) this.round += 1;
    this.startRound();
  }
}
