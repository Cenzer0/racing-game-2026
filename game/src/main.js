// EMBER CIRCUIT — bootstrap. One job: wire the canvas, the race, the
// input and the audio together and run the frame loop. Staged screenshots
// (?shot=title|race|drift|finish) render one frozen frame instead.

import { VIEW_W, VIEW_H } from './config.js';
import { createRace, updateRace, PHASE } from './race.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { renderFrame } from './render.js';
import { stageShot } from './shots.js';
import { makeRng } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '20261203');
const shot = params.get('shot');
const race = createRace(seed);
const input = makeInput(canvas);
const audio = makeAudio();
const frameRng = makeRng(seed ^ 0x9e3779b9);

// Expose a little state for automated playtests: no page error, lap and
// speed move, pause works. The game itself never reads this.
window.__ember = {
  race,
  get phase() { return race.phase; },
  get lap() { return race.player.lap; },
  get speedKmh() { return Math.round(Math.abs(race.player.speed) * 0.32); },
  get position() {
    const sorted = [...race.cars].sort((a, b) => b.totalProgress - a.totalProgress);
    return sorted.indexOf(race.player) + 1;
  },
};

if (shot) {
  const staged = stageShot(race, shot);
  if (staged) {
    // One frozen frame: the staged state, no animation, no drift in time.
    input.state.buttons = [];
    renderFrame(ctx, race, input, frameRng);
    document.title = `EMBER CIRCUIT — ${staged}`;
  } else {
    document.title = 'EMBER CIRCUIT';
  }
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    updateRace(race, input, audio, dt);
    renderFrame(ctx, race, input, Math.random);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  // A click anywhere also unlocks audio (browsers gate AudioContext on a
  // gesture); the title button does the same on START RACE.
  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
}
