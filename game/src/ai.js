// EMBER CIRCUIT — the AI drivers. One job: given a car and the race,
// decide throttle, brake and steering like a driver who can see the road
// ahead: brake early for a sharp corner, chase a point up the road, and
// stay in the fight by easing off when clear ahead and pushing when behind.

import { curvatureAhead, pointAt, TRACK_LENGTH } from './track.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function makeAiDriver(car, skill) {
  return { car, skill, wobble: 0, wobbleTarget: 0, wobbleTimer: 0 };
}

// Corner speed: the sharper the heading change ahead, the slower the car
// should be going when it gets there. A hairpin wants ~300 px/s, a gentle
// sweeper barely lifts.
export function cornerTargetSpeed(s, baseTop) {
  const turnNear = Math.abs(curvatureAhead(s, 260));
  const turnFar = Math.abs(curvatureAhead(s, 520));
  const sharp = Math.max(turnNear * 1.4, turnFar);
  if (sharp < 0.12) return baseTop;
  if (sharp < 0.35) return baseTop * 0.78;
  if (sharp < 0.7) return baseTop * 0.58;
  return baseTop * 0.42;
}

export function driveAi(driver, playerProgress, dt, rng) {
  const car = driver.car;
  // A little human wobble in the racing line so the five cars never look
  // like they share one brain.
  driver.wobbleTimer -= dt;
  if (driver.wobbleTimer <= 0) {
    driver.wobbleTarget = (rng() - 0.5) * 46;
    driver.wobbleTimer = 0.7 + rng() * 0.9;
  }
  driver.wobble += (driver.wobbleTarget - driver.wobble) * Math.min(1, dt * 2);

  // Rubber band: the field stays close for a whole race. Ahead of the
  // player the AI cruises a touch under its pace; behind, it pushes.
  const gap = playerProgress - car.totalProgress;
  const band = gap > 0 ? 1.05 : gap < -600 ? 0.94 : 1.0;
  const top = car.topSpeed * band * driver.skill;

  // Target speed from the corner ahead, then a point up the road to aim at.
  const targetSpeed = Math.min(top, cornerTargetSpeed(car.trackS, top));
  const lookAhead = 110 + Math.abs(car.speed) * 0.42;
  const aim = pointAt(car.trackS + lookAhead);
  const nx = Math.cos(aim.angle + Math.PI / 2);
  const ny = Math.sin(aim.angle + Math.PI / 2);
  const tx = aim.x + nx * driver.wobble;
  const ty = aim.y + ny * driver.wobble;
  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  const steerErr = angleDiff(wantAngle, car.angle);
  const steer = Math.max(-1, Math.min(1, steerErr * 2.4));

  const throttle = car.speed < targetSpeed ? 1 : 0;
  const brake = car.speed > targetSpeed * 1.06 ? 1 : 0;
  return { throttle, brake, steer, handbrake: false };
}

export { TRACK_LENGTH };
