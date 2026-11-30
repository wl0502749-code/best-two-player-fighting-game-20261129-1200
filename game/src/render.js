// All drawing: the twilight dojo, the two fighters, the HUD, particles and
// banners. Everything is vector shapes on one canvas — no image assets,
// so the game loads with zero network requests.
import { FIELD, FONT, DISPLAY_FONT, PALETTE, ROUND } from './config.js';
import { PHASE } from './world.js';
import { STATE, hurtBox } from './fighter.js';

const TAU = Math.PI * 2;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, font = FONT, align = 'center', weight = 'bold') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.time = 0;
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = this.canvas.clientWidth || FIELD.width;
    const h = this.canvas.clientHeight || FIELD.height;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.dpr = dpr;
  }

  /** Draw one frame of `world` for the given screen (title/fight/end). */
  draw(world, screen, ui) {
    const ctx = this.ctx;
    const scale = Math.min(this.canvas.width / FIELD.width, this.canvas.height / FIELD.height);
    // Centre the 1280x720 stage in the window: any spare space letterboxes
    // evenly instead of piling up on the right and bottom.
    const offsetX = (this.canvas.width - FIELD.width * scale) / 2;
    const offsetY = (this.canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    ctx.save();
    if (world.shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
    }
    this.drawSky(ctx, world);
    this.drawArena(ctx, world);
    this.drawFighters(ctx, world);
    this.drawProjectiles(ctx, world);
    this.drawParticles(ctx, world);
    ctx.restore();
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    if (screen !== 'title') this.drawHud(ctx, world);
    if (screen === 'title') this.drawTitle(ctx, world, ui);
    if (screen === 'fight' && world.phase === PHASE.INTRO) this.drawBanner(ctx, world.announce, '#ffffff');
    if (screen === 'fight' && world.announceT > 0 && world.phase === PHASE.FIGHT) this.drawBanner(ctx, world.announce, '#ffe9a8');
    if (screen === 'fight' && world.phase === PHASE.ROUND_END && world.announce) {
      this.drawBanner(ctx, world.announce, PALETTE.ko, 96);
      if (world.roundWinner) text(ctx, `${world.roundWinner.def.name} takes the round`, FIELD.width / 2, 430, 26, PALETTE.text, FONT, 'center', 'normal');
    }
    if (screen === 'end') this.drawMatchEnd(ctx, world, ui);
    if (ui.paused) {
      ctx.fillStyle = 'rgba(10, 6, 20, 0.66)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      text(ctx, 'PAUSED', FIELD.width / 2, 330, 64, PALETTE.text, DISPLAY_FONT);
      text(ctx, 'Press P to resume', FIELD.width / 2, 400, 22, PALETTE.muted, FONT, 'center', 'normal');
    }
    if (ui.showHelp) this.drawHelp(ctx);
  }

  // ---- scenery ----

  drawSky(ctx, world) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.55, PALETTE.skyMid);
    g.addColorStop(0.82, PALETTE.skyLow);
    g.addColorStop(1, '#3a1c22');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Moon with halo.
    ctx.save();
    ctx.shadowColor = PALETTE.moonGlow;
    ctx.shadowBlur = 60;
    ctx.fillStyle = PALETTE.moon;
    ctx.beginPath();
    ctx.arc(1050, 128, 58, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(214, 178, 140, 0.5)';
    ctx.beginPath(); ctx.arc(1032, 116, 10, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(1068, 142, 7, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(1058, 108, 5, 0, TAU); ctx.fill();
    // Stars.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    for (let i = 0; i < 40; i += 1) {
      const x = (i * 317) % FIELD.width;
      const y = (i * 173) % 210 + 8;
      ctx.globalAlpha = 0.25 + ((i * 7) % 10) / 16;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
    // Far and near mountain ridges.
    this.ridge(ctx, 0, 430, 150, PALETTE.mountainFar, 0);
    this.ridge(ctx, 0, 480, 110, PALETTE.mountainNear, 900);
    // Pagoda silhouette on the left ridge.
    ctx.fillStyle = PALETTE.pagoda;
    ctx.fillRect(88, 356, 116, 96);
    for (let i = 0; i < 3; i += 1) {
      const y = 356 - i * 26;
      const w = 150 - i * 26;
      ctx.beginPath();
      ctx.moveTo(146 - w / 2, y);
      ctx.lineTo(146 + w / 2, y);
      ctx.lineTo(146 + w / 2 - 14, y - 18);
      ctx.lineTo(146 - w / 2 + 14, y - 18);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillRect(132, 268, 28, 22);
    // Torii gate on the right ridge.
    ctx.fillStyle = PALETTE.pagoda;
    ctx.fillRect(1120, 400, 14, 84);
    ctx.fillRect(1206, 400, 14, 84);
    ctx.fillRect(1108, 386, 124, 12);
    ctx.fillRect(1122, 412, 96, 8);
    // Paper lanterns strung across the arena.
    for (let i = 0; i < 5; i += 1) {
      const x = 250 + i * 190;
      const sway = Math.sin(world.elapsed * 0.8 + i * 1.7) * 4;
      ctx.strokeStyle = 'rgba(20, 12, 32, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + sway, 52); ctx.stroke();
      ctx.save();
      ctx.shadowColor = PALETTE.lanternGlow;
      ctx.shadowBlur = 26;
      ctx.fillStyle = PALETTE.lantern;
      ctx.beginPath(); ctx.ellipse(x + sway, 74, 17, 23, 0, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#7e1f16';
      ctx.fillRect(x + sway - 17, 66, 34, 4);
      ctx.fillRect(x + sway - 17, 80, 34, 4);
    }
    // Drifting embers and snowflakes.
    for (const a of world.ambient) {
      ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(world.elapsed + a.phase));
      ctx.fillStyle = a.ember ? '#ffb066' : '#cfeeff';
      ctx.beginPath(); ctx.arc(a.x, a.y, a.size, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  ridge(ctx, x0, baseY, height, color, offset) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.height);
    ctx.lineTo(0, baseY);
    for (let x = 0; x <= FIELD.width; x += 80) {
      const h = ((Math.sin((x + offset) * 0.011) + 1) / 2) * height + ((Math.sin((x + offset) * 0.031) + 1) / 2) * height * 0.4;
      ctx.lineTo(x, baseY - h);
    }
    ctx.lineTo(FIELD.width, FIELD.height);
    ctx.closePath();
    ctx.fill();
  }

  drawArena(ctx, world) {
    // Wooden dojo floor with plank seams and a soft reflection strip.
    const g = ctx.createLinearGradient(0, FIELD.groundY, 0, FIELD.height);
    g.addColorStop(0, PALETTE.floorTop);
    g.addColorStop(1, PALETTE.floorDark);
    ctx.fillStyle = g;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.strokeStyle = PALETTE.floorLine;
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i += 1) {
      const y = FIELD.groundY + 14 + i * 13;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(FIELD.width, y); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    for (let x = 90; x < FIELD.width; x += 180) {
      ctx.beginPath(); ctx.moveTo(x, FIELD.groundY); ctx.lineTo(x - 24, FIELD.height); ctx.stroke();
    }
    // Centre emblem: a ring where the duel happens.
    ctx.strokeStyle = 'rgba(255, 194, 61, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(FIELD.width / 2, FIELD.groundY + 58, 250, 26, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 194, 61, 0.18)';
    ctx.beginPath(); ctx.ellipse(FIELD.width / 2, FIELD.groundY + 58, 300, 36, 0, 0, TAU); ctx.stroke();
    void world;
  }

  // ---- fighters ----

  drawFighters(ctx, world) {
    this.drawFighter(ctx, world.p1, world);
    this.drawFighter(ctx, world.p2, world);
  }

  drawFighter(ctx, f, world) {
    const d = f.def;
    const box = hurtBox(f);
    const cx = f.x;
    const ground = FIELD.groundY;
    const t = world.elapsed;
    ctx.save();
    // Ground shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, ground + 8, 44, 8, 0, 0, TAU);
    ctx.fill();
    // Aura glow.
    ctx.save();
    ctx.globalAlpha = 0.16 + 0.05 * Math.sin(t * 3 + (f === world.p1 ? 0 : 2));
    ctx.shadowColor = d.aura;
    ctx.shadowBlur = 30;
    ctx.fillStyle = d.aura;
    ctx.beginPath(); ctx.ellipse(cx, f.y - 60, 34, 56, 0, 0, TAU); ctx.fill();
    ctx.restore();

    const face = f.facing;
    const bob = f.state === STATE.IDLE ? Math.sin(t * 2.4 + (f === world.p1 ? 0 : 1.3)) * 2 : 0;
    const crouch = f.state === STATE.CROUCH || f.state === STATE.SWEEP;
    const ko = f.state === STATE.KO;
    const flash = f.flashT > 0;
    // Lean and fall rotate about the fighter's feet, in stage space.
    if (ko) {
      ctx.translate(cx, ground);
      ctx.rotate(face * -Math.PI / 2 * 0.92);
      ctx.translate(-cx, -ground);
    } else if (f.state === STATE.HIT) {
      ctx.translate(cx, ground);
      ctx.rotate(face * -0.12);
      ctx.translate(-cx, -ground);
    }
    if (flash) { ctx.filter = 'brightness(2.2)'; }

    const hipY = ko ? ground - 22 : f.y - 52 + bob + (crouch ? 22 : 0);
    const shoulderY = hipY - 34;
    const headY = shoulderY - 20;
    const legSwing = f.state === STATE.WALK ? Math.sin(f.walkPhase) * 14 : 0;
    const airTuck = f.state === STATE.JUMP ? 14 : 0;

    // Legs.
    ctx.strokeStyle = d.giDark;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, hipY); ctx.lineTo(cx - 12 + legSwing, ground - 2 - airTuck); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, hipY); ctx.lineTo(cx + 12 - legSwing, ground - 2 - airTuck); ctx.stroke();
    // Kick leg extended.
    if (f.state === STATE.KICK) {
      ctx.strokeStyle = d.gi;
      ctx.lineWidth = 12;
      ctx.beginPath(); ctx.moveTo(cx, hipY); ctx.lineTo(cx + face * 66, hipY - 6); ctx.stroke();
      ctx.fillStyle = d.trim;
      ctx.beginPath(); ctx.arc(cx + face * 70, hipY - 6, 7, 0, TAU); ctx.fill();
    }
    if (f.state === STATE.SWEEP) {
      ctx.strokeStyle = d.gi;
      ctx.lineWidth = 12;
      ctx.beginPath(); ctx.moveTo(cx, hipY); ctx.lineTo(cx + face * 58, ground - 6); ctx.stroke();
    }
    // Torso (gi).
    ctx.fillStyle = d.gi;
    ctx.beginPath();
    ctx.moveTo(cx - 20, hipY);
    ctx.lineTo(cx - 17, shoulderY);
    ctx.lineTo(cx + 17, shoulderY);
    ctx.lineTo(cx + 20, hipY);
    ctx.closePath();
    ctx.fill();
    // Belt and trim.
    ctx.fillStyle = d.trim;
    ctx.fillRect(cx - 21, hipY - 6, 42, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(cx - 17, shoulderY, 5, hipY - shoulderY - 6);
    // Arms — pose depends on state.
    ctx.strokeStyle = d.skin;
    ctx.lineWidth = 9;
    const guardX = cx + face * 16;
    const punchX = cx + face * 58;
    const punchY = shoulderY + 12;
    if (f.state === STATE.PUNCH) {
      ctx.beginPath(); ctx.moveTo(cx, shoulderY + 4); ctx.lineTo(punchX, punchY); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, shoulderY + 4); ctx.lineTo(cx - face * 10, shoulderY + 16); ctx.stroke();
      ctx.fillStyle = d.trim;
      ctx.beginPath(); ctx.arc(punchX, punchY, 7, 0, TAU); ctx.fill();
    } else if (f.state === STATE.SPECIAL) {
      const charge = 0.6 + 0.4 * Math.sin(t * 18);
      ctx.save();
      ctx.globalAlpha = charge;
      ctx.fillStyle = d.aura;
      ctx.beginPath(); ctx.arc(cx + face * 40, shoulderY + 10, 16, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.beginPath(); ctx.moveTo(cx, shoulderY + 4); ctx.lineTo(cx + face * 38, shoulderY + 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, shoulderY + 4); ctx.lineTo(cx + face * 30, shoulderY + 24); ctx.stroke();
    } else if (f.state === STATE.BLOCK) {
      ctx.beginPath(); ctx.moveTo(cx, shoulderY + 4); ctx.lineTo(guardX, shoulderY - 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, shoulderY + 4); ctx.lineTo(guardX, shoulderY + 22); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(guardX + face * 4, shoulderY - 12); ctx.lineTo(guardX + face * 4, shoulderY + 28); ctx.stroke();
    } else if (f.state === STATE.WIN) {
      const wave = Math.sin(t * 5) * 4;
      ctx.beginPath(); ctx.moveTo(cx, shoulderY + 4); ctx.lineTo(cx + face * 8, shoulderY - 34 + wave); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, shoulderY + 4); ctx.lineTo(cx - face * 14, shoulderY + 14); ctx.stroke();
    } else {
      // Guard: front fist raised, back fist low — reads as a fighting
      // stance instead of arms hanging straight down.
      const swing = f.state === STATE.WALK ? Math.sin(f.walkPhase) * 6 : Math.sin(t * 2.4) * 2;
      ctx.beginPath(); ctx.moveTo(cx, shoulderY + 4); ctx.lineTo(cx + face * 20, shoulderY - 2 + swing); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, shoulderY + 4); ctx.lineTo(cx - face * 8, shoulderY + 18 - swing); ctx.stroke();
    }
    // Head.
    ctx.fillStyle = d.skin;
    ctx.beginPath(); ctx.arc(cx, headY, 13, 0, TAU); ctx.fill();
    // Hair: Ignis gets spiky ember flames, Nix a sleek frost sweep.
    ctx.fillStyle = d.hair;
    if (d.id === 'ignis') {
      ctx.beginPath();
      ctx.moveTo(cx - 13, headY - 2);
      ctx.lineTo(cx - 16, headY - 20);
      ctx.lineTo(cx - 6, headY - 12);
      ctx.lineTo(cx - 2, headY - 24);
      ctx.lineTo(cx + 5, headY - 12);
      ctx.lineTo(cx + 12, headY - 20);
      ctx.lineTo(cx + 13, headY - 2);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(cx - 13, headY - 4);
      ctx.quadraticCurveTo(cx - 14, headY - 22, cx + 2, headY - 18);
      ctx.quadraticCurveTo(cx + 16, headY - 16, cx + 14, headY - 2);
      ctx.quadraticCurveTo(cx + 6, headY - 10, cx - 13, headY - 4);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(cx + face * 8, headY - 16, 3, 0, TAU); ctx.fill();
    }
    // Eyes (closed when KO'd).
    ctx.fillStyle = '#1d1230';
    if (ko) {
      ctx.fillRect(cx + face * 2 - 4, headY - 2, 8, 2);
    } else {
      ctx.beginPath(); ctx.arc(cx + face * 5, headY - 1, 2, 0, TAU); ctx.fill();
    }
    ctx.restore();
    // Floating name tag above the fighter.
    if (!ko) {
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(20, 12, 32, 0.6)';
      const w = ctx.measureText(f.def.name).width + 14;
      rr(ctx, cx - w / 2, box.top - 30, w, 18, 9);
      ctx.fill();
      ctx.fillStyle = d.aura;
      ctx.fillText(f.def.name, cx, box.top - 20);
    }
  }

  drawProjectiles(ctx, world) {
    for (const p of world.projectiles) {
      ctx.save();
      ctx.shadowColor = p.kind === 'ember' ? '#ff7a2e' : '#59d8ff';
      ctx.shadowBlur = 22;
      if (p.kind === 'ember') {
        ctx.fillStyle = '#ff7a2e';
        ctx.beginPath(); ctx.ellipse(p.x, p.y, 20, 13, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffc23d';
        ctx.beginPath(); ctx.ellipse(p.x + (p.vx > 0 ? 6 : -6), p.y, 11, 8, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff3c9';
        ctx.beginPath(); ctx.arc(p.x + (p.vx > 0 ? 9 : -9), p.y, 4, 0, TAU); ctx.fill();
      } else {
        ctx.fillStyle = '#59d8ff';
        ctx.beginPath();
        ctx.moveTo(p.x + (p.vx > 0 ? 22 : -22), p.y);
        ctx.lineTo(p.x - (p.vx > 0 ? 14 : -14), p.y - 10);
        ctx.lineTo(p.x - (p.vx > 0 ? 14 : -14), p.y + 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#eafcff';
        ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
  }

  drawParticles(ctx, world) {
    for (const p of world.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---- HUD ----

  drawHud(ctx, world) {
    const pad = 28;
    const barW = 470;
    const barH = 24;
    const y = 26;
    this.healthBar(ctx, pad, y, barW, barH, world.p1, false);
    this.healthBar(ctx, FIELD.width - pad - barW, y, barW, barH, world.p2, true);
    // Round pips under each bar.
    for (let i = 0; i < ROUND.winsNeeded; i += 1) {
      this.pip(ctx, pad + 8 + i * 22, y + barH + 14, i < world.p1.wins, world.p1.def.aura);
      this.pip(ctx, FIELD.width - pad - 8 - i * 22, y + barH + 14, i < world.p2.wins, world.p2.def.aura);
    }
    // Timer disc.
    ctx.save();
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(FIELD.width / 2, y + barH / 2 + 4, 32, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.restore();
    const t = Math.max(0, Math.ceil(world.timer));
    text(ctx, String(t), FIELD.width / 2, y + barH / 2 + 5, 30, t <= 10 ? PALETTE.ko : PALETTE.text, DISPLAY_FONT);
    text(ctx, `ROUND ${world.round}`, FIELD.width / 2, y + barH + 52, 15, PALETTE.muted, FONT, 'center', 'normal');
    // Meter bars.
    this.meterBar(ctx, pad, FIELD.height - 44, barW * 0.62, world.p1, false);
    this.meterBar(ctx, FIELD.width - pad - barW * 0.62, FIELD.height - 44, barW * 0.62, world.p2, true);
    // Control hints.
    text(ctx, 'P1: A/D move · W jump · S block · F punch · G kick · H fireball · C sweep', pad, FIELD.height - 14, 13, PALETTE.muted, FONT, 'left', 'normal');
    text(ctx, 'P2: ←/→ move · ↑ jump · ↓ block · J punch · K kick · L shard · N sweep', FIELD.width - pad, FIELD.height - 14, 13, PALETTE.muted, FONT, 'right', 'normal');
  }

  healthBar(ctx, x, y, w, h, f, flip) {
    ctx.save();
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, x - 4, y - 22, w + 8, h + 30, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.hpBack;
    rr(ctx, x, y, w, h, 5);
    ctx.fill();
    const frac = Math.max(0, f.hp / 100);
    const color = frac > 0.5 ? PALETTE.hpHigh : frac > 0.25 ? PALETTE.hpMid : PALETTE.hpLow;
    const shown = f._shownHp ?? f.hp;
    const ghostFrac = Math.max(0, shown / 100);
    ctx.fillStyle = PALETTE.hpGhost;
    if (flip) { rr(ctx, x + w * (1 - ghostFrac), y, w * ghostFrac, h, 5); } else { rr(ctx, x, y, w * ghostFrac, h, 5); }
    ctx.fill();
    ctx.fillStyle = color;
    if (flip) { rr(ctx, x + w * (1 - frac), y, w * frac, h, 5); } else { rr(ctx, x, y, w * frac, h, 5); }
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    rr(ctx, x, y, w, h, 5);
    ctx.stroke();
    const nameX = flip ? x + w : x;
    text(ctx, `${f.def.name} — ${f.def.title}`, nameX, y - 10, 14, f.def.aura, FONT, flip ? 'right' : 'left');
    text(ctx, `${Math.max(0, Math.ceil(f.hp))}`, flip ? x - 12 : x + w + 12, y + h / 2, 20, PALETTE.text, DISPLAY_FONT, flip ? 'right' : 'left');
    ctx.restore();
  }

  pip(ctx, x, y, won, color) {
    ctx.save();
    ctx.fillStyle = won ? color : 'rgba(255,255,255,0.18)';
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, 7, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  meterBar(ctx, x, y, w, f, flip) {
    const h = 12;
    ctx.save();
    ctx.fillStyle = PALETTE.meterBack;
    rr(ctx, x, y, w, h, 6);
    ctx.fill();
    const frac = f.meter / 100;
    ctx.fillStyle = f.meter >= 50 ? PALETTE.meter : 'rgba(255, 210, 61, 0.55)';
    if (frac > 0) {
      if (flip) { rr(ctx, x + w * (1 - frac), y, w * frac, h, 6); } else { rr(ctx, x, y, w * frac, h, 6); }
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1;
    rr(ctx, x, y, w, h, 6);
    ctx.stroke();
    const label = f.meter >= 50 ? 'SPECIAL READY' : 'METER';
    text(ctx, label, flip ? x + w : x, y - 8, 11, PALETTE.muted, FONT, flip ? 'right' : 'left');
    ctx.restore();
  }

  drawBanner(ctx, str, color, size = 84) {
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.font = `bold ${size}px ${DISPLAY_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 18;
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(20, 10, 30, 0.85)';
    ctx.strokeText(str, FIELD.width / 2, 300);
    ctx.fillStyle = color;
    ctx.fillText(str, FIELD.width / 2, 300);
    ctx.restore();
  }

  // ---- screens ----

  drawTitle(ctx, world, ui) {
    ctx.fillStyle = 'rgba(12, 6, 24, 0.34)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text(ctx, 'T W I L I G H T   D U E L', FIELD.width / 2, 168, 76, PALETTE.text, DISPLAY_FONT);
    text(ctx, 'Ember vs Frost — a two-player fighting game', FIELD.width / 2, 228, 24, PALETTE.lantern, FONT, 'center', 'normal');
    // The two duelists facing off.
    text(ctx, 'IGNIS', 470, 320, 30, '#ff7a2e', DISPLAY_FONT);
    text(ctx, 'the Ember Brawler', 470, 352, 16, PALETTE.muted, FONT, 'center', 'normal');
    text(ctx, 'VS', FIELD.width / 2, 336, 44, PALETTE.meter, DISPLAY_FONT);
    text(ctx, 'NIX', 810, 320, 30, '#59d8ff', DISPLAY_FONT);
    text(ctx, 'the Frost Duelist', 810, 352, 16, PALETTE.muted, FONT, 'center', 'normal');
    // Start button.
    const bx = FIELD.width / 2 - 130;
    const by = 420;
    const hover = ui.mouse.x >= bx && ui.mouse.x <= bx + 260 && ui.mouse.y >= by && ui.mouse.y <= by + 58;
    ctx.save();
    ctx.fillStyle = hover ? '#ffc23d' : '#ff7a2e';
    ctx.strokeStyle = '#fff3c9';
    ctx.lineWidth = 2;
    rr(ctx, bx, by, 260, 58, 12);
    ctx.fill();
    ctx.stroke();
    text(ctx, 'START FIGHT', FIELD.width / 2, by + 30, 26, '#241207', FONT);
    ctx.restore();
    ui.startButton = { x: bx, y: by, w: 260, h: 58 };
    text(ctx, 'Best of 3 rounds · 60 seconds · first to 2 round wins', FIELD.width / 2, 512, 17, PALETTE.text, FONT, 'center', 'normal');
    text(ctx, 'P1  A/D move · W jump · S block · F punch · G kick · H fireball · C sweep', FIELD.width / 2, 552, 15, PALETTE.muted, FONT, 'center', 'normal');
    text(ctx, 'P2  ←/→ move · ↑ jump · ↓ block · J punch · K kick · L ice shard · N sweep', FIELD.width / 2, 576, 15, PALETTE.muted, FONT, 'center', 'normal');
    text(ctx, 'Enter starts · P pauses · M mutes · click How to play for the full move list', FIELD.width / 2, 612, 14, PALETTE.muted, FONT, 'center', 'normal');
    const hx = FIELD.width / 2 - 70;
    const hy = 640;
    const hHover = ui.mouse.x >= hx && ui.mouse.x <= hx + 140 && ui.mouse.y >= hy && ui.mouse.y <= hy + 30;
    ctx.fillStyle = hHover ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.08)';
    rr(ctx, hx, hy, 140, 30, 8);
    ctx.fill();
    text(ctx, 'HOW TO PLAY', FIELD.width / 2, hy + 16, 14, PALETTE.text, FONT);
    ui.helpButton = { x: hx, y: hy, w: 140, h: 30 };
  }

  drawHelp(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 6, 20, 0.78)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    rr(ctx, 290, 110, 700, 470, 16);
    ctx.fill();
    ctx.stroke();
    text(ctx, 'HOW TO PLAY', FIELD.width / 2, 150, 34, PALETTE.text, DISPLAY_FONT);
    const lines = [
      ['Goal', 'Win 2 rounds. A round ends by K.O. or when the 60-second timer runs out — then the healthier fighter takes it.'],
      ['Punch (F / J)', 'Fast jab, short range, 6 damage. Safe to throw, builds meter.'],
      ['Kick (G / K)', 'Longer reach, 10 damage, big knockback. Slower — whiff and you are open.'],
      ['Sweep (C / N)', 'Low kick, 8 damage. Catches a standing blocker off guard.'],
      ['Special (H / L)', 'Fireball / ice shard, 12 damage, flies across the screen. Costs 50 meter. Two specials that meet cancel out.'],
      ['Block (hold S / ↓)', 'Blocks punches, kicks and specials for 1 chip damage. You cannot block while jumping.'],
      ['Jump (W / ↑)', 'Hop over a sweep or a low projectile. Landing is safe, attacking from the air is not a thing here.'],
      ['Meter', 'Builds when you hit, get hit, or block. At 50 or more, your special is ready.'],
    ];
    let y = 196;
    for (const [head, body] of lines) {
      text(ctx, head, 320, y, 16, PALETTE.meter, FONT, 'left');
      text(ctx, body, 320, y + 20, 14, PALETTE.text, FONT, 'left', 'normal');
      y += 46;
    }
    text(ctx, 'Click anywhere or press Enter to close', FIELD.width / 2, 552, 15, PALETTE.muted, FONT, 'center', 'normal');
    ctx.restore();
  }

  drawMatchEnd(ctx, world, ui) {
    ctx.fillStyle = 'rgba(12, 6, 24, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = world.winner;
    text(ctx, w ? `${w.def.name} WINS!` : 'DRAW', FIELD.width / 2, 220, 72, w ? w.def.aura : PALETTE.text, DISPLAY_FONT);
    text(ctx, w ? `${w.def.title} takes the twilight duel ${w.wins}–${w === world.p1 ? world.p2.wins : world.p1.wins}` : 'Evenly matched — no winner this time', FIELD.width / 2, 288, 22, PALETTE.text, FONT, 'center', 'normal');
    const bx = FIELD.width / 2 - 130;
    const by = 360;
    const hover = ui.mouse.x >= bx && ui.mouse.x <= bx + 260 && ui.mouse.y >= by && ui.mouse.y <= by + 58;
    ctx.save();
    ctx.fillStyle = hover ? '#ffc23d' : '#ff7a2e';
    ctx.strokeStyle = '#fff3c9';
    ctx.lineWidth = 2;
    rr(ctx, bx, by, 260, 58, 12);
    ctx.fill();
    ctx.stroke();
    text(ctx, 'REMATCH', FIELD.width / 2, by + 30, 26, '#241207', FONT);
    ctx.restore();
    ui.rematchButton = { x: bx, y: by, w: 260, h: 58 };
    text(ctx, 'Press R or click REMATCH to fight again', FIELD.width / 2, 452, 17, PALETTE.muted, FONT, 'center', 'normal');
  }
}
