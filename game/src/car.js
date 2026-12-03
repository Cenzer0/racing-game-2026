// EMBER CIRCUIT — car physics. One job: move one car believably —
// accelerate, brake, steer, drift, slide off the road — and report what
// the renderer and the race logic need (speed, sliding, off-track).

import {
  ACCEL, BRAKE, REVERSE_TOP_SPEED, STEER_RATE, DRIFT_GRIP,
  OFFTRACK_MAX, TRACK_HALF_WIDTH as TRACK_HALF,
} from './config.js';
import { nearestOnTrack, pointAt } from './track.js';

export function makeCar(def, index, topSpeed) {
  return {
    def, index,
    x: 0, y: 0, angle: 0,
    speed: 0,           // forward speed along the car's heading, px/s
    lateral: 0,         // sideways slide speed, px/s (drift)
    steer: 0,           // smoothed steering input, -1..1
    trackIndex: 0,      // nearest centreline sample
    trackS: 0,          // distance along the loop
    totalProgress: 0,   // signed distance travelled along the loop
    lap: 1,
    finished: false,
    finishTimeMs: null,
    topSpeed,
    offTrack: false,
    drifting: false,
    throttle: 0,
    braking: false,
  };
}

export function placeOnGrid(car, gridSlot, gridGap) {
  const start = pointAt(-gridSlot * gridGap);
  const side = gridSlot % 2 === 0 ? -38 : 38;
  const nx = Math.cos(start.angle + Math.PI / 2);
  const ny = Math.sin(start.angle + Math.PI / 2);
  car.x = start.x + nx * side;
  car.y = start.y + ny * side;
  car.angle = start.angle;
  car.speed = 0;
  car.lateral = 0;
  car.trackS = 0;
  car.totalProgress = -gridSlot * gridGap;
  car.trackIndex = 0;
  car.lap = 1;
  car.finished = false;
  car.finishTimeMs = null;
}

// Drive one car for dt seconds. `ctl` is { throttle 0..1, brake 0..1,
// steer -1..1, handbrake bool }. Returns events the caller may react to.
export function driveCar(car, ctl, dt) {
  const events = { skid: false, scrape: false };
  const prevS = car.trackS;

  // Steering: less bite at very high speed, more at low speed; a handbrake
  // turn cuts grip so the tail steps out and the car drifts.
  const speedFactor = 1 / (1 + Math.abs(car.speed) / 620);
  const targetSteer = ctl.steer;
  car.steer += (targetSteer - car.steer) * Math.min(1, dt * 10);
  const handbrake = ctl.handbrake && Math.abs(car.speed) > 180;
  const grip = handbrake ? 0.45 : 1;
  car.angle += car.steer * STEER_RATE * speedFactor * grip * dt * Math.sign(car.speed || 1);

  // Longitudinal: throttle, brake, rolling drag, reverse.
  if (ctl.throttle > 0) car.speed += ACCEL * ctl.throttle * dt;
  if (ctl.brake > 0) {
    if (car.speed > 30) car.speed -= BRAKE * ctl.brake * dt;
    else car.speed -= ACCEL * 0.55 * ctl.brake * dt; // reverse
  }
  car.speed -= car.speed * 0.28 * dt; // drag
  if (car.speed < -REVERSE_TOP_SPEED) car.speed = -REVERSE_TOP_SPEED;

  // Off the asphalt the car is slow and loose.
  const near = nearestOnTrack(car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  car.trackS = near.s;
  car.offTrack = near.dist > TRACK_HALF;
  if (car.offTrack) {
    const cap = car.topSpeed * OFFTRACK_MAX;
    if (car.speed > cap) car.speed += (cap - car.speed) * Math.min(1, dt * 2.2);
    if (near.dist > TRACK_HALF + 150) {
      // Soft wall: push a lost car back towards the road, never trap it.
      const p = pointAt(near.s);
      const dx = p.x - car.x;
      const dy = p.y - car.y;
      const d = Math.hypot(dx, dy) || 1;
      car.x += (dx / d) * 260 * dt;
      car.y += (dy / d) * 260 * dt;
      events.scrape = true;
    }
  }
  if (car.speed > car.topSpeed) car.speed = car.topSpeed;

  // Lateral slide: steering at speed throws the tail out; grip bleeds it off.
  const lateralTarget = car.steer * Math.abs(car.speed) * 0.42 * (handbrake ? 1.6 : 1);
  const gripRate = handbrake ? DRIFT_GRIP * 0.55 : DRIFT_GRIP;
  car.lateral += (lateralTarget - car.lateral) * Math.min(1, dt * (handbrake ? 3.2 : 5.5)) * gripRate;
  car.drifting = Math.abs(car.lateral) > 120 && Math.abs(car.speed) > 320;
  events.skid = car.drifting;

  // Integrate: forward along heading plus sideways slide.
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const px = -fy;
  const py = fx;
  car.x += (fx * car.speed + px * car.lateral) * dt;
  car.y += (fy * car.speed + py * car.lateral) * dt;

  // Progress along the loop is advanced by advanceProgress, after the
  // move, so lap math sees one consistent step per frame.
  return events;
}

// Advance lap/progress bookkeeping after driveCar moved the car. Kept
// separate so the race can call it once per car per frame, in order.
export function advanceProgress(car, trackLength) {
  let delta = car.trackS - car._prevS;
  if (delta > trackLength / 2) delta -= trackLength;
  if (delta < -trackLength / 2) delta += trackLength;
  // A teleport-sized jump means the nearest-point search flipped sides of
  // the loop; ignore it rather than gifting a lap.
  if (Math.abs(delta) < 400) car.totalProgress += delta;
  car._prevS = car.trackS;
  car.lap = Math.floor(car.totalProgress / trackLength) + 1;
  if (car.lap < 1) car.lap = 1;
}

export function initProgress(car, trackLength) {
  car._prevS = car.trackS;
  void trackLength;
}

export function speedKmh(car) {
  return Math.round(Math.abs(car.speed) * 0.32);
}
