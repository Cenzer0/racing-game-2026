// EMBER CIRCUIT — the track. One job: turn the control points into a
// smooth closed loop and answer every geometric question the cars ask:
// where am I on the loop, how far along, how sharp is the road ahead.

import { TRACK_CONTROL_POINTS, TRACK_HALF_WIDTH } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSamples() {
  const pts = TRACK_CONTROL_POINTS;
  const n = pts.length;
  const raw = [];
  const SEGMENTS_PER_SPAN = 28;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < SEGMENTS_PER_SPAN; k++) {
      raw.push(catmullRom(p0, p1, p2, p3, k / SEGMENTS_PER_SPAN));
    }
  }
  // Resample to near-uniform spacing so distance along the loop is honest.
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[raw.length];
  const step = 14;
  const count = Math.floor(total / step);
  const points = [];
  let j = 0;
  for (let i = 0; i < count; i++) {
    const target = i * step;
    while (j < raw.length - 1 && cum[j + 1] < target) j++;
    const a = raw[j];
    const b = raw[(j + 1) % raw.length];
    const segLen = cum[j + 1] - cum[j] || 1;
    const f = (target - cum[j]) / segLen;
    points.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return { points, total: count * step, step };
}

const { points, total, step } = buildSamples();

export const TRACK_LENGTH = total;
export const TRACK_POINTS = points;
export const TRACK_HALF = TRACK_HALF_WIDTH;

function wrapIndex(i) {
  const n = points.length;
  return ((i % n) + n) % n;
}

function wrapDistance(s) {
  return ((s % total) + total) % total;
}

// Point on the centreline at distance s along the loop, with road heading.
export function pointAt(s) {
  const w = wrapDistance(s);
  const i = Math.floor(w / step);
  const f = (w - i * step) / step;
  const a = points[wrapIndex(i)];
  const b = points[wrapIndex(i + 1)];
  const x = a[0] + (b[0] - a[0]) * f;
  const y = a[1] + (b[1] - a[1]) * f;
  return { x, y, angle: Math.atan2(b[1] - a[1], b[0] - a[0]) };
}

// Nearest centreline sample to (x, y), searched around a hint index so a
// frame-to-frame call stays cheap and never jumps across the loop.
export function nearestOnTrack(x, y, hintIndex) {
  const n = points.length;
  let best = wrapIndex(hintIndex);
  let bestD2 = Infinity;
  // Coarse sweep every 8th sample, then refine around the winner.
  for (let i = 0; i < n; i += 8) {
    const dx = points[i][0] - x;
    const dy = points[i][1] - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) { bestD2 = d2; best = i; }
  }
  for (let k = -10; k <= 10; k++) {
    const i = wrapIndex(best + k);
    const dx = points[i][0] - x;
    const dy = points[i][1] - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) { bestD2 = d2; best = i; }
  }
  return { index: best, s: best * step, dist: Math.sqrt(bestD2) };
}

// How sharply the road turns ahead of distance s: the heading change over
// the next `ahead` pixels, in radians. AI brakes on this; the HUD's corner
// warning reads it too.
export function curvatureAhead(s, ahead) {
  const a0 = pointAt(s).angle;
  const a1 = pointAt(s + ahead).angle;
  let d = a1 - a0;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Distance from (x, y) to the centreline, signed: positive outside the loop.
export function offTrackDistance(x, y, hintIndex) {
  const near = nearestOnTrack(x, y, hintIndex);
  return { dist: near.dist, index: near.index, s: near.s };
}

export function isOffTrack(x, y, hintIndex) {
  return offTrackDistance(x, y, hintIndex).dist > TRACK_HALF;
}
