// Twilight Duel — the shell around the simulation: screens, the fixed-step
// loop, sound wiring, mouse buttons, and the ?shot= staging mode that
// renders one deterministic frame for a screenshot.
import { FIELD, STEP, BEST_KEY } from './config.js';
import { World, PHASE, EVENT_HIT, EVENT_BLOCKED, EVENT_KO, EVENT_PROJECTILE, EVENT_CLASH, EVENT_JUMP, EVENT_LAND, EVENT_MATCH_OVER, EVENT_ROUND_OVER } from './world.js';
import { Renderer } from './render.js';
import { Input, P1_KEYS, P2_KEYS } from './input.js';
import { SoundBank } from './audio.js';
import { stageShot } from './shots.js';
import { ROUND } from './config.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

const world = new World(seed);
const renderer = new Renderer(canvas);
const input = new Input();
const sounds = new SoundBank();

input.attach(canvas);
renderer.resize();
window.addEventListener('resize', () => renderer.resize());

const ui = {
  mouse: input.mouse,
  paused: false,
  showHelp: false,
  startButton: null,
  helpButton: null,
  rematchButton: null,
};

let screen = 'title';
let lastStatus = '';

function inRect(rect) {
  return rect && ui.mouse.x >= rect.x && ui.mouse.x <= rect.x + rect.w && ui.mouse.y >= rect.y && ui.mouse.y <= rect.y + rect.h;
}

function setStatus(text) {
  if (text === lastStatus) return;
  lastStatus = text;
  statusEl.textContent = text;
}

/** The ghost (white) health bar eases toward the real health. */
function easeHealthBars() {
  for (const f of [world.p1, world.p2]) {
    if (f._shownHp === undefined) f._shownHp = f.hp;
    f._shownHp += (f.hp - f._shownHp) * 0.06;
    if (Math.abs(f._shownHp - f.hp) < 0.2) f._shownHp = f.hp;
  }
}

function playEvents(events) {
  if (events & EVENT_HIT) sounds.punch();
  if (events & EVENT_BLOCKED) sounds.block();
  if (events & EVENT_PROJECTILE) sounds.cast();
  if (events & EVENT_CLASH) sounds.clash();
  if (events & EVENT_JUMP) sounds.jump();
  if (events & EVENT_LAND) sounds.land();
  if (events & EVENT_KO) sounds.ko();
  if (events & EVENT_ROUND_OVER && world.phase === PHASE.INTRO) sounds.bell();
  if (events & EVENT_MATCH_OVER) sounds.win();
}

function startFight() {
  sounds.unlock();
  sounds.stopMusic();
  sounds.bell();
  world.round = 1;
  world.p1.wins = 0;
  world.p2.wins = 0;
  world.winner = null;
  world.startRound();
  screen = 'fight';
}

function backToTitle() {
  world.reset();
  screen = 'title';
  sounds.startMusic();
}

function frame() {
  // Title screen.
  if (screen === 'title') {
    world.elapsed += STEP;
    world.updateParticles(STEP);
    if (ui.showHelp) {
      if (input.mouse.clicked || input.enterPressed) ui.showHelp = false;
    } else if (input.enterPressed || (input.mouse.clicked && inRect(ui.startButton))) {
      startFight();
    } else if (input.mouse.clicked && inRect(ui.helpButton)) {
      ui.showHelp = true;
      sounds.unlock();
    }
    if (input.mutePressed) sounds.toggleMute();
    setStatus('Twilight Duel. Two player fighting game. Press Enter or click Start Fight to begin. Player 1 uses A D W S and F G H C. Player 2 uses the arrow keys and J K L N.');
    renderer.draw(world, screen, ui);
    input.endFrame();
    return;
  }

  // Fight screen.
  if (input.pausePressed) ui.paused = !ui.paused;
  if (input.mutePressed) sounds.toggleMute();
  if (!ui.paused) {
    const events = world.step(STEP, input.player(P1_KEYS), input.player(P2_KEYS));
    playEvents(events);
    if (world.phase === PHASE.ROUND_END && world.phaseT >= ROUND.endSeconds) world.advance();
    if (world.phase === PHASE.MATCH_END && world.phaseT >= ROUND.endSeconds + 1.2) {
      screen = 'end';
      try {
        const best = JSON.parse(window.localStorage.getItem(BEST_KEY) || 'null');
        const record = { winner: world.winner?.def.name, score: `${world.p1.wins}-${world.p2.wins}`, at: Date.now() };
        if (!best || best.winner !== record.winner) window.localStorage.setItem(BEST_KEY, JSON.stringify(record));
      } catch { /* storage unavailable; the game plays on */ }
    }
  }
  if (screen === 'end') {
    if (input.rematchPressed || (input.mouse.clicked && inRect(ui.rematchButton))) startFight();
    else if (input.anyPressed(['Escape'])) backToTitle();
    setStatus(`${world.winner ? world.winner.def.name : 'Nobody'} won the duel. Press R or click Rematch to fight again, or Escape for the title screen.`);
  } else if (world.phase === PHASE.MATCH_END) {
    setStatus(`${world.winner?.def.name} wins the duel!`);
  } else if (world.phase === PHASE.ROUND_END) {
    setStatus(world.announce);
  } else if (world.phase === PHASE.INTRO) {
    setStatus(`${world.announce}. Get ready.`);
  } else {
    setStatus(`Round ${world.round}. ${world.p1.def.name} ${Math.ceil(world.p1.hp)} health, ${world.p2.def.name} ${Math.ceil(world.p2.hp)} health, ${Math.ceil(world.timer)} seconds left.`);
  }
  easeHealthBars();
  renderer.draw(world, screen, ui);
  input.endFrame();
}

if (shotName) {
  // Screenshot mode: stage one deterministic frame and draw it once.
  // No loop, no sound, no input — the pixels are the staged game state.
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  easeHealthBars();
  renderer.resize();
  renderer.draw(world, screen, ui);
  setStatus(`Twilight Duel screenshot: ${shotName}.`);
} else {
  sounds.startMusic();
  const loop = () => { frame(); window.requestAnimationFrame(loop); };
  window.requestAnimationFrame(loop);
}
