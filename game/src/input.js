// Keyboard and mouse input. Two players share one keyboard:
// P1 on WASD + F/G/H/C, P2 on the arrow keys + J/K/L/N.
// The game also takes mouse clicks on its on-screen buttons.
export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS',
  punch: 'KeyF', kick: 'KeyG', special: 'KeyH', sweep: 'KeyC',
};
export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown',
  punch: 'KeyJ', kick: 'KeyK', special: 'KeyL', sweep: 'KeyN',
};

export function emptyInput() {
  return { left: false, right: false, up: false, down: false, punch: false, kick: false, special: false, sweep: false };
}

export class Input {
  constructor() {
    this.held = new Set();
    this.pressed = new Set(); // edge-triggered: consumed once per frame
    this.mouse = { x: 0, y: 0, clicked: false };
    this.onKeyDown = (event) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
      if (!event.repeat) this.pressed.add(event.code);
      this.held.add(event.code);
    };
    this.onKeyUp = (event) => this.held.delete(event.code);
    this.onMouseMove = (event) => {
      const rect = event.target.getBoundingClientRect();
      this.mouse.x = (event.clientX - rect.left) * (1280 / rect.width);
      this.mouse.y = (event.clientY - rect.top) * (720 / rect.height);
    };
    this.onMouseDown = (event) => {
      this.onMouseMove(event);
      this.mouse.clicked = true;
    };
  }

  attach(canvas) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    canvas.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('mousedown', this.onMouseDown);
  }

  /** Snapshot of one player's held keys plus this frame's presses. */
  player(map) {
    const held = (code) => this.held.has(code);
    const hit = (code) => this.pressed.has(code);
    return {
      left: held(map.left),
      right: held(map.right),
      up: hit(map.up),
      down: held(map.down),
      punch: hit(map.punch),
      kick: hit(map.kick),
      special: hit(map.special),
      sweep: hit(map.sweep),
    };
  }

  /** Was any of these codes pressed this frame? */
  anyPressed(codes) {
    return codes.some((c) => this.pressed.has(c));
  }

  get enterPressed() { return this.anyPressed(['Enter', 'Space']); }
  get rematchPressed() { return this.anyPressed(['KeyR']); }
  get pausePressed() { return this.anyPressed(['KeyP', 'Escape']); }
  get mutePressed() { return this.anyPressed(['KeyM']); }

  /** End of frame: forget this frame's presses and mouse click. */
  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}
