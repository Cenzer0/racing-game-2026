// EMBER CIRCUIT — staged screenshots. One job: put the race into a named,
// reproducible state so a screenshot is a real render of the game's own
// code at its best: title, mid-race, drift, finish. The play page reads
// ?shot=<name>&seed=<n>; a seed always gives the same frame.

import { TOTAL_LAPS } from './config.js';
import { TRACK_LENGTH, pointAt } from './track.js';
import { PHASE, startRace } from './race.js';
import { advanceProgress } from './car.js';

function moveCarToS(car, s, lateral, speed) {
  const p = pointAt(s);
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  car.x = p.x + nx * lateral;
  car.y = p.y + ny * lateral;
  car.angle = p.angle;
  car.speed = speed;
  car.lateral = 0;
  car.trackS = s;
  car.totalProgress = s;
  car._prevS = s;
  car.lap = Math.floor(s / TRACK_LENGTH) + 1;
  car.finished = false;
  car.finishTimeMs = null;
}

function placeField(race, playerS, spread) {
  // Player at playerS; the five AI cars spread just ahead and behind so the
  // frame shows a real fight, not an empty road.
  race.cars.forEach((car, i) => {
    const s = playerS + spread[i];
    moveCarToS(car, ((s % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH, (i % 2 === 0 ? -34 : 34) + (i * 7) % 20, 0);
  });
  race.cars.forEach((car) => advanceProgress(car, TRACK_LENGTH));
}

// Bake a drift: lay skid marks along the hairpin behind the player and
// slide the car sideways, as if it just threw the tail out.
function bakeDrift(race, player) {
  const hairpinS = 6520; // the sharpest corner: the final kink onto the start straight
  moveCarToS(player, hairpinS, 10, 560);
  player.lateral = 260;
  player.drifting = true;
  player.angle += 0.32;
  const p = pointAt(hairpinS);
  for (let k = 0; k < 46; k++) {
    const q = pointAt(hairpinS - 420 + k * 9);
    const nx = Math.cos(q.angle + Math.PI / 2);
    const ny = Math.sin(q.angle + Math.PI / 2);
    const dx = Math.cos(q.angle);
    const dy = Math.sin(q.angle);
    race.skidMarks.push({ x: q.x + nx * 24, y: q.y + ny * 24, dx, dy, born: race.raceTimeMs - 1000 });
    race.skidMarks.push({ x: q.x + nx * 6, y: q.y + ny * 6, dx, dy, born: race.raceTimeMs - 1000 });
  }
  // moveCarToS reset the lap bookkeeping; the drift happens on lap 2.
  player.lap = 2;
  player.totalProgress = TRACK_LENGTH + hairpinS;
  player._prevS = hairpinS;
  void p;
}

export function stageShot(race, name) {
  // Every staged shot is mid-race unless it is the title or the finish.
  if (name === 'title') {
    race.phase = PHASE.TITLE;
    race.cars.forEach((car, i) => {
      const p = pointAt(-i * 55);
      const nx = Math.cos(p.angle + Math.PI / 2);
      const ny = Math.sin(p.angle + Math.PI / 2);
      const side = i % 2 === 0 ? -38 : 38;
      car.x = p.x + nx * side;
      car.y = p.y + ny * side;
      car.angle = p.angle;
      car.speed = 0;
      car.lateral = 0;
      car.trackS = 0;
      car.totalProgress = -i * 55;
      car._prevS = 0;
      car.lap = 1;
    });
    return 'title';
  }

  startRace(race);
  race.phase = PHASE.RACING;
  race.countdownLeftMs = 0;
  race.raceTimeMs = 74200;

  if (name === 'race') {
    // Lap 2, flat out on the start straight, field nose to tail.
    placeField(race, 500, [0, 150, -120, 260, -240, 380]);
    race.cars.forEach((car, i) => {
      car.speed = 640 + i * 18;
      car.lap = 2;
      car.totalProgress = TRACK_LENGTH + car.trackS;
    });
    race.player.lap = 2;
    race.lastLapCounted = 2;
    race.lapStartMs = 38000;
    race.bestLapMs = 61234;
    race.message = { text: 'LAP 2 / 3', untilMs: 76000 };
    return 'race';
  }

  if (name === 'drift') {
    // Lap 2, hairpin, tail out, rivals closing in behind.
    placeField(race, 6520, [0, -160, -300, 210, -420, 90]);
    race.cars.forEach((car, i) => {
      car.speed = 480 + i * 22;
      car.lap = 2;
      car.totalProgress = TRACK_LENGTH + car.trackS;
    });
    race.player.lap = 2;
    race.lastLapCounted = 2;
    race.lapStartMs = 41000;
    race.bestLapMs = 61234;
    bakeDrift(race, race.player);
    race.message = null;
    return 'drift';
  }

  if (name === 'finish') {
    // Race over: the player wins by a nose, results table up.
    race.phase = PHASE.FINISHED;
    race.raceTimeMs = 187432;
    race.cars.forEach((car, i) => {
      const s = TRACK_LENGTH * 3 - i * 40;
      moveCarToS(car, s % TRACK_LENGTH, i % 2 === 0 ? -30 : 30, 0);
      car.lap = 4;
      car.totalProgress = s;
      car.finished = true;
      car.finishTimeMs = 187432 + i * 1830;
    });
    race.results = [...race.cars];
    race.player.finishTimeMs = 187432;
    race.bestLapMs = 59871;
    race.lapTimes = [62410, 61234, 59871];
    return 'finish';
  }

  return null;
}

export { TOTAL_LAPS };
