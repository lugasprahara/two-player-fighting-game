// Stormforge Duel — boot and the game loop. The simulation runs on a fixed step (config.STEP)
// fed by an accumulator, so the duel plays the same on any display; rendering happens once per
// animation frame. With ?shot=<name> in the URL the game instead stages a screenshot scene
// (shots.js) and holds it, alive but frozen, for the maker's screenshots.

import { PLAYER_ONE_KEYS, PLAYER_TWO_KEYS, STEP, VIEW } from './config.js';
import { Keyboard, PlayerControls } from './input.js';
import { SoundBank } from './audio.js';
import { Effects } from './effects.js';
import { Match } from './match.js';
import { maintainShotScene, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusElement = document.getElementById('status');

const sound = new SoundBank();
const effects = new Effects();
const match = new Match(sound, effects);
const keyboard = new Keyboard();
const controlsOne = new PlayerControls(keyboard, PLAYER_ONE_KEYS);
const controlsTwo = new PlayerControls(keyboard, PLAYER_TWO_KEYS);

window.addEventListener('keydown', () => sound.unlock(), { passive: true });
window.addEventListener('pointerdown', () => sound.unlock());

// A handle for automated play-testing: the live match, readable from the console or a driver.
window.stormforge = { match, sound, effects };

/** Fit the canvas backing store to the window, keeping the 1280×800 stage letterboxed whole. */
function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function drawFrame(time) {
  const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  const offsetX = (canvas.width - VIEW.width * scale) / 2;
  const offsetY = (canvas.height - VIEW.height * scale) / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b0e18';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  match.draw(ctx, time);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

let lastStatus = '';
function publishStatus() {
  if (match.statusMessage !== lastStatus) {
    lastStatus = match.statusMessage;
    if (statusElement !== null) statusElement.textContent = lastStatus;
  }
}

const shotName = new URLSearchParams(window.location.search).get('shot');

if (shotName !== null) {
  // Screenshot mode: stage the scene and keep it breathing, but never advance the duel.
  const anchor = stageShot(shotName, match, effects);
  let frame = 0;
  const shotLoop = (now) => {
    const time = now / 1000;
    frame += 1;
    match.kael.animTime += 1 / 60;
    match.bruna.animTime += 1 / 60;
    effects.update(1 / 60);
    maintainShotScene(shotName, anchor, match, effects, frame);
    drawFrame(time);
    requestAnimationFrame(shotLoop);
  };
  requestAnimationFrame(shotLoop);
} else {
  let previous = performance.now();
  let accumulator = 0;
  const loop = (now) => {
    const elapsed = Math.min(0.1, (now - previous) / 1000);
    previous = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      const one = controlsOne.snapshot(match.kael.facing);
      const two = controlsTwo.snapshot(match.bruna.facing);
      match.update(one, two, keyboard);
      keyboard.endStep();
      accumulator -= STEP;
    }
    publishStatus();
    drawFrame(now / 1000);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
