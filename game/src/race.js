// EMBER CIRCUIT — the race. One job: own the race state machine
// (title → countdown → racing → paused → finished), the lap and position
// math, skid marks and dust, and the results table. Physics lives in
// car.js, driving decisions in ai.js, drawing in render.js.

import {
  CAR_DEFS, TOTAL_LAPS, COUNTDOWN_MS, SKID_MARK_LIFE_MS,
  PLAYER_TOP_SPEED, AI_TOP_SPEEDS,
} from './config.js';
import { TRACK_LENGTH, pointAt } from './track.js';
import { makeCar, placeOnGrid, driveCar, advanceProgress, initProgress, speedKmh } from './car.js';
import { makeAiDriver, driveAi } from './ai.js';
import { makeRng } from './rng.js';

export const PHASE = {
  TITLE: 'title',
  COUNTDOWN: 'countdown',
  RACING: 'racing',
  PAUSED: 'paused',
  FINISHED: 'finished',
};

export function createRace(seed) {
  const rng = makeRng(seed);
  const cars = CAR_DEFS.map((def, i) => makeCar(def, i, i === 0 ? PLAYER_TOP_SPEED : AI_TOP_SPEEDS[i - 1]));
  const drivers = cars.map((car, i) => (i === 0 ? null : makeAiDriver(car, 0.96 + rng() * 0.07)));
  const race = {
    seed,
    phase: PHASE.TITLE,
    cars,
    drivers,
    player: cars[0],
    countdownLeftMs: COUNTDOWN_MS,
    countdownStep: 3,
    raceTimeMs: 0,
    lapTimes: [],
    lapStartMs: 0,
    bestLapMs: null,
    lastLapCounted: 1,
    skidMarks: [],   // {x1,y1,x2,y2, born}
    particles: [],   // {x,y,vx,vy,life,maxLife,color,size}
    results: [],     // finished cars in finish order
    message: null,   // transient centre-screen toast {text, untilMs}
    muted: false,
    _rng: rng,
  };
  resetGrid(race);
  return race;
}

export function resetGrid(race) {
  race.cars.forEach((car, i) => {
    placeOnGrid(car, i, 55);
    initProgress(car, TRACK_LENGTH);
  });
  race.skidMarks = [];
  race.particles = [];
  race.results = [];
  race.raceTimeMs = 0;
  race.lapTimes = [];
  race.lapStartMs = 0;
  race.bestLapMs = null;
  race.lastLapCounted = 1;
  race.countdownLeftMs = COUNTDOWN_MS;
  race.countdownStep = 3;
}

export function startRace(race) {
  resetGrid(race);
  race.phase = PHASE.COUNTDOWN;
  race.countdownLeftMs = COUNTDOWN_MS;
  race.countdownStep = 3;
}

function toast(race, text, ms) {
  race.message = { text, untilMs: race.raceTimeMs + ms };
}

function addSkid(race, car) {
  const rear = 16;
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const px = -fy;
  const py = fx;
  for (const side of [-9, 9]) {
    const x = car.x - fx * rear + px * side;
    const y = car.y - fy * rear + py * side;
    race.skidMarks.push({ x, y, dx: fx, dy: fy, born: race.raceTimeMs });
  }
  if (race.skidMarks.length > 900) race.skidMarks.splice(0, race.skidMarks.length - 900);
}

function addDust(race, car) {
  const rng = race._rng;
  for (let i = 0; i < 2; i++) {
    race.particles.push({
      x: car.x - Math.cos(car.angle) * 18 + (rng() - 0.5) * 20,
      y: car.y - Math.sin(car.angle) * 18 + (rng() - 0.5) * 20,
      vx: (rng() - 0.5) * 40,
      vy: (rng() - 0.5) * 40,
      life: 500, maxLife: 500,
      color: car.offTrack ? '#c9b18a' : '#cfd6dd',
      size: 5 + rng() * 6,
    });
  }
  if (race.particles.length > 260) race.particles.splice(0, race.particles.length - 260);
}

function positions(race) {
  return [...race.cars].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finished && b.finished) return a.finishTimeMs - b.finishTimeMs;
    return b.totalProgress - a.totalProgress;
  });
}

export function playerPosition(race) {
  return positions(race).indexOf(race.player) + 1;
}

function finishCar(race, car) {
  car.finished = true;
  car.finishTimeMs = race.raceTimeMs;
  race.results.push(car);
  if (car === race.player) {
    race.phase = PHASE.FINISHED;
  }
}

function updateCar(race, car, ctl, dt, audio) {
  const events = driveCar(car, ctl, dt);
  advanceProgress(car, TRACK_LENGTH);
  if (events.skid) addSkid(race, car);
  if (car.offTrack && Math.abs(car.speed) > 200) addDust(race, car);
  if (events.scrape && car === race.player && audio) audio.scrape();
  // Lap bookkeeping for the player only: chime, lap time, finish.
  if (car === race.player && !car.finished) {
    if (car.lap > race.lastLapCounted) {
      const lapMs = race.raceTimeMs - race.lapStartMs;
      race.lapTimes.push(lapMs);
      if (!race.bestLapMs || lapMs < race.bestLapMs) race.bestLapMs = lapMs;
      race.lapStartMs = race.raceTimeMs;
      race.lastLapCounted = car.lap;
      if (audio) audio.lapBeep();
      if (car.lap > TOTAL_LAPS) {
        finishCar(race, car);
        if (audio) audio.finishJingle();
      } else {
        toast(race, `LAP ${car.lap} / ${TOTAL_LAPS}`, 1800);
      }
    }
  }
  if (car !== race.player && !car.finished && car.lap > TOTAL_LAPS) {
    finishCar(race, car);
  }
}

// Simple circle-vs-circle bump so cars cannot pass through each other.
function resolveBumps(race) {
  const cars = race.cars;
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 44;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const avg = (a.speed + b.speed) / 2;
        a.speed = avg * 0.92;
        b.speed = avg * 0.92;
      }
    }
  }
}

export function updateRace(race, input, audio, dt) {
  const edges = input.consumeEdges();
  const click = input.consumeClick();

  if (edges.mute && audio) race.muted = audio.toggleMute();
  if (edges.restart && (race.phase === PHASE.RACING || race.phase === PHASE.PAUSED || race.phase === PHASE.FINISHED)) {
    startRace(race);
    return;
  }

  if (race.phase === PHASE.TITLE) {
    // Title screen idles the cars on the grid; a click or Enter starts.
    if (click === 'start' || edges.confirm) {
      audio.unlock();
      startRace(race);
    }
    return;
  }

  if (race.phase === PHASE.COUNTDOWN) {
    race.countdownLeftMs -= dt * 1000;
    const step = Math.ceil(race.countdownLeftMs / 1000);
    if (step !== race.countdownStep && step >= 1) {
      race.countdownStep = step;
      if (audio) audio.countBeep(false);
    }
    if (race.countdownLeftMs <= 0) {
      race.phase = PHASE.RACING;
      race.raceTimeMs = 0;
      race.lapStartMs = 0;
      if (audio) audio.countBeep(true);
    }
    return;
  }

  if (race.phase === PHASE.RACING) {
    if (edges.paused || click === 'pause') {
      race.phase = PHASE.PAUSED;
      if (audio) audio.silence();
      return;
    }
    race.raceTimeMs += dt * 1000;
    const ctl = input.readControls();
    updateCar(race, race.player, ctl, dt, audio);
    for (let i = 1; i < race.cars.length; i++) {
      const car = race.cars[i];
      if (car.finished) continue;
      const aiCtl = driveAi(race.drivers[i], race.player.totalProgress, dt, race._rng);
      updateCar(race, car, aiCtl, dt, null);
    }
    resolveBumps(race);
    if (audio) {
      audio.update(Math.abs(race.player.speed) / PLAYER_TOP_SPEED, race.player.drifting);
    }
    // Age skid marks and dust.
    const now = race.raceTimeMs;
    race.skidMarks = race.skidMarks.filter((m) => now - m.born < SKID_MARK_LIFE_MS);
    for (const p of race.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt * 1000;
    }
    race.particles = race.particles.filter((p) => p.life > 0);
    return;
  }

  if (race.phase === PHASE.PAUSED) {
    if (edges.paused || click === 'resume') race.phase = PHASE.RACING;
    else if (click === 'restart') startRace(race);
    else if (click === 'title') race.phase = PHASE.TITLE;
    return;
  }

  if (race.phase === PHASE.FINISHED) {
    if (audio) audio.silence();
    if (click === 'restart' || edges.confirm) startRace(race);
    else if (click === 'title') race.phase = PHASE.TITLE;
  }
}

export function formatTime(ms) {
  if (ms == null) return '--:--.---';
  const total = Math.floor(ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const t = total % 1000;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(t).padStart(3, '0')}`;
}

export { speedKmh, positions, pointAt };
