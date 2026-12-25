// Browser entry: canvas, input, and the game loop.
import { Game } from './game.js';
import { drawGame } from './render.js';
import { createUI } from './ui.js';
import { setMusicEnabled, isMusicEnabled, playMusic } from './music.js';
import { unlockSfx, setSfxEnabled, isSfxEnabled } from './sfx.js';
import { ROOM_LAYOUTS } from './rooms.js';

const MAX_DT = 0.05; // seconds

const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');

// Contract #5: filled here, read by updatePlayer (Member 1)
const input = {
  keys: new Set(), // KeyboardEvent.code values held right now, e.g. 'KeyW'
  aim: { x: canvas.width / 2, y: canvas.height / 2 },
  firing: false,
  beamHeld: false,
};

// Convert screen (CSS) pixels to canvas pixels, in case the canvas is scaled
function updateAim(event) {
  const rect = canvas.getBoundingClientRect();
  input.aim.x = (event.clientX - rect.left) * (canvas.width / rect.width);
  input.aim.y = (event.clientY - rect.top) * (canvas.height / rect.height);
}

// Holding Z fires too, aimed at the mouse like a left-click.
// Track the mouse and Z separately so releasing one does not cancel the other.
let mouseFiring = false;
let zFiring = false;
function syncFiring() {
  input.firing = mouseFiring || zFiring;
}

canvas.addEventListener('pointermove', updateAim);
canvas.addEventListener('pointerdown', (event) => {
  unlockSfx();
  updateAim(event);
  if (event.button === 0) { mouseFiring = true; syncFiring(); }
  if (event.button === 2) input.beamHeld = true;
});
// Release each button independently, including outside the canvas.
window.addEventListener('mouseup', (event) => {
  if (event.button === 0) { mouseFiring = false; syncFiring(); }
  if (event.button === 2) input.beamHeld = false;
});
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

window.addEventListener('keydown', (event) => {
  unlockSfx();
  input.keys.add(event.code);
  if (event.code === 'KeyZ') { zFiring = true; syncFiring(); }
});
window.addEventListener('keyup', (event) => {
  input.keys.delete(event.code);
  if (event.code === 'KeyZ') { zFiring = false; syncFiring(); }
});
// M: music on/off. Music defaults ON (common rules §7); M turns it off. Turning it on
// starts the current room's track; game.js switches tracks on room change.
// E reads a nearby teacher's record or closes it; Esc also closes it (#8).
// event.repeat is skipped so holding E does not open and close over and over.
window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  if (event.code === 'KeyE') game.interact();
  else if (event.code === 'Escape') game.closeLog();
});

window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  if (event.code === 'KeyN') { setSfxEnabled(!isSfxEnabled()); return; }
  if (event.code !== 'KeyM') return;
  const on = !isMusicEnabled();
  setMusicEnabled(on);
});
// Alt+Tab while holding a key means keyup never arrives; clear everything
window.addEventListener('blur', () => {
  input.keys.clear();
  mouseFiring = false;
  zFiring = false;
  syncFiring();
  input.beamHeld = false;
});

const game = new Game();
const ui = createUI(game);

let previous = performance.now();

function frame(now) {
  // max(0, …): the first rAF timestamp can be slightly earlier than `previous`
  const dt = Math.min(MAX_DT, Math.max(0, (now - previous) / 1000));
  previous = now;

  game.update(dt, input);
  drawGame(ctx, game);
  ui.update();

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
