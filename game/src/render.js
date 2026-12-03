// EMBER CIRCUIT — drawing. One job: turn race state into pixels — the
// circuit, the cars, the speed feel, the HUD (lap, position, speed,
// minimap) and the title / pause / finish screens. Nothing here changes
// state; it only reads it.

import { VIEW_W, VIEW_H, TOTAL_LAPS, TRACK_HALF_WIDTH as TRACK_HALF, TRACK_RUNOFF } from './config.js';
import { TRACK_POINTS, TRACK_LENGTH, pointAt } from './track.js';
import { PHASE, playerPosition, formatTime, positions } from './race.js';
import { speedKmh } from './car.js';

const ASPHALT = '#3a3f4a';
const ASPHALT_EDGE = '#2c3038';
const KERB_RED = '#e5484d';
const KERB_WHITE = '#f5f5f0';
const GRASS_A = '#3f7a3a';
const GRASS_B = '#37702f';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTrackShape(ctx) {
  ctx.beginPath();
  TRACK_POINTS.forEach(([x, y], i) => {
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

// The ground: grass with mow stripes, gravel runoff, kerbs, asphalt with a
// centre dashed line, tyre-darkened racing line, and the checkered finish.
function drawGround(ctx, race) {
  ctx.fillStyle = GRASS_A;
  ctx.fillRect(-400, -400, 4400, 3200);
  // Mow stripes across the whole infield.
  ctx.fillStyle = GRASS_B;
  for (let y = -400; y < 2800; y += 240) ctx.fillRect(-400, y, 4400, 120);

  // Runoff ring.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  drawTrackShape(ctx);
  ctx.strokeStyle = '#b8a06a';
  ctx.lineWidth = (TRACK_HALF + TRACK_RUNOFF) * 2;
  ctx.stroke();

  // Kerbs: alternating red/white dashes along both edges.
  for (const side of [-1, 1]) {
    for (let i = 0; i < TRACK_POINTS.length; i += 2) {
      const a = TRACK_POINTS[i];
      const b = TRACK_POINTS[(i + 1) % TRACK_POINTS.length];
      const c = TRACK_POINTS[(i + 2) % TRACK_POINTS.length];
      const dx = c[0] - a[0];
      const dy = c[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      const nx = (-dy / len) * side;
      const ny = (dx / len) * side;
      ctx.strokeStyle = (i / 2) % 2 === 0 ? KERB_RED : KERB_WHITE;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(a[0] + nx * (TRACK_HALF + 4), a[1] + ny * (TRACK_HALF + 4));
      ctx.lineTo(b[0] + nx * (TRACK_HALF + 4), b[1] + ny * (TRACK_HALF + 4));
      ctx.stroke();
    }
  }

  // Asphalt.
  drawTrackShape(ctx);
  ctx.strokeStyle = ASPHALT;
  ctx.lineWidth = TRACK_HALF * 2;
  ctx.stroke();
  drawTrackShape(ctx);
  ctx.strokeStyle = ASPHALT_EDGE;
  ctx.lineWidth = TRACK_HALF * 2;
  ctx.globalAlpha = 0.25;
  ctx.setLineDash([90, 130]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  // Centre dashes.
  drawTrackShape(ctx);
  ctx.strokeStyle = 'rgba(245,245,240,0.5)';
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 34]);
  ctx.stroke();
  ctx.setLineDash([]);

  drawFinishLine(ctx);
  drawStartLights(ctx, race);
}

function drawFinishLine(ctx) {
  const p = pointAt(0);
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  const cell = 16;
  const rows = Math.floor((TRACK_HALF * 2) / cell);
  const cols = 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const along = (c - 0.5) * cell;
      const across = -TRACK_HALF + r * cell;
      const x = p.x + Math.cos(p.angle) * along + nx * across;
      const y = p.y + Math.sin(p.angle) * along + ny * across;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f5f0';
      ctx.fillRect(x - cell / 2, y - cell / 2, cell, cell);
    }
  }
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.save();
  ctx.translate(p.x + nx * (TRACK_HALF + 34), p.y + ny * (TRACK_HALF + 34));
  ctx.rotate(p.angle);
  ctx.fillText('START / FINISH', 0, 9);
  ctx.restore();
}

function drawStartLights(ctx, race) {
  if (race.phase !== PHASE.COUNTDOWN) return;
  const p = pointAt(60);
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  const bx = p.x + nx * (TRACK_HALF + 70);
  const by = p.y + ny * (TRACK_HALF + 70);
  ctx.fillStyle = 'rgba(10,10,14,0.85)';
  roundRect(ctx, bx - 90, by - 26, 180, 52, 10);
  ctx.fill();
  const lit = 3 - Math.max(0, Math.ceil(race.countdownLeftMs / 1000)) + 1;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(bx - 56 + i * 56, by, 17, 0, Math.PI * 2);
    ctx.fillStyle = i < lit ? '#ff3b30' : '#3a1512';
    ctx.fill();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

// One car, top-down: body, nose, cabin, rear wing or roof box, headlights,
// and a name tag for the player so the field reads at a glance.
function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  const def = car.def;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, -24, -13, 50, 28, 8);
  ctx.fill();
  // Body.
  ctx.fillStyle = def.color;
  roundRect(ctx, -26, -14, 52, 28, 9);
  ctx.fill();
  ctx.fillStyle = def.dark;
  roundRect(ctx, -26, -14, 52, 28, 9);
  ctx.globalAlpha = 0.35;
  ctx.fillRect(-26, 8, 52, 6);
  ctx.globalAlpha = 1;
  // Nose stripe.
  ctx.fillStyle = def.accent;
  ctx.fillRect(14, -3, 12, 6);
  // Cabin.
  ctx.fillStyle = '#1c2430';
  roundRect(ctx, -6, -9, 18, 18, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(180,220,255,0.7)';
  roundRect(ctx, -2, -7, 8, 14, 3);
  ctx.fill();
  if (def.style === 'spoiler') {
    ctx.fillStyle = def.dark;
    ctx.fillRect(-28, -17, 6, 34);
    ctx.fillStyle = def.accent;
    ctx.fillRect(-28, -17, 6, 3);
    ctx.fillRect(-28, 14, 6, 3);
  } else if (def.style === 'roofbox') {
    ctx.fillStyle = def.dark;
    roundRect(ctx, -14, -6, 12, 12, 3);
    ctx.fill();
  }
  // Headlights.
  ctx.fillStyle = '#fff8c9';
  ctx.fillRect(25, -11, 2, 4);
  ctx.fillRect(25, 7, 2, 4);
  ctx.restore();
  // Player tag.
  if (car.index === 0) {
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('YOU', car.x, car.y - 30);
  }
}

function drawSkidsAndDust(ctx, race) {
  ctx.strokeStyle = 'rgba(20,20,24,0.55)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (const m of race.skidMarks) {
    ctx.beginPath();
    ctx.moveTo(m.x, m.y);
    ctx.lineTo(m.x - (m.dx || 0) * 16, m.y - (m.dy || 0) * 16);
    ctx.stroke();
  }
  for (const p of race.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.6;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Speed lines at the screen edges when the player is flat out.
function drawSpeedLines(ctx, race, rng) {
  const speedNorm = Math.abs(race.player.speed) / 800;
  if (speedNorm < 0.72 || race.phase !== PHASE.RACING) return;
  const count = Math.floor((speedNorm - 0.7) * 60);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < count; i++) {
    const edge = rng();
    let x, y, dx, dy;
    if (edge < 0.5) { x = rng() * VIEW_W; y = 0; dx = (rng() - 0.5) * 40; dy = 60 + rng() * 90; }
    else if (edge < 0.75) { x = 0; y = rng() * VIEW_H; dx = 60 + rng() * 90; dy = (rng() - 0.5) * 40; }
    else { x = VIEW_W; y = rng() * VIEW_H; dx = -(60 + rng() * 90); dy = (rng() - 0.5) * 40; }
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
    ctx.stroke();
  }
}

// ---- HUD ----

function hudPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,10,16,0.72)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawHud(ctx, race) {
  const player = race.player;
  const pos = playerPosition(race);
  const lap = Math.min(player.lap, TOTAL_LAPS);

  // Top-left: lap + position.
  hudPanel(ctx, 16, 14, 250, 74);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${lap}/${TOTAL_LAPS}`, 30, 50);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`P${pos}/6`, 30, 78);

  // Top-centre: race time + best lap.
  hudPanel(ctx, VIEW_W / 2 - 150, 14, 300, 74);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(formatTime(race.raceTimeMs), VIEW_W / 2, 46);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`BEST ${formatTime(race.bestLapMs)}`, VIEW_W / 2, 72);

  // Bottom-right: speed.
  hudPanel(ctx, VIEW_W - 226, VIEW_H - 96, 210, 82);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`${speedKmh(player)}`, VIEW_W - 78, VIEW_H - 42);
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = '#9fb3c8';
  ctx.fillText('km/h', VIEW_W - 30, VIEW_H - 42);
  // Speed bar.
  const barW = 178;
  const frac = Math.min(1, Math.abs(player.speed) / 800);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(VIEW_W - 210, VIEW_H - 28, barW, 8);
  ctx.fillStyle = frac > 0.85 ? '#ff7a1a' : '#ffd23e';
  ctx.fillRect(VIEW_W - 210, VIEW_H - 28, barW * frac, 8);
  if (player.drifting) {
    ctx.fillStyle = '#ff7a1a';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DRIFT!', VIEW_W - 121, VIEW_H - 106);
  }

  // Bottom-left: controls reminder.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('WASD / arrows drive · SPACE drift · P pause · M mute', 16, VIEW_H - 16);

  drawMinimap(ctx, race);
  drawToast(ctx, race);
}

function drawMinimap(ctx, race) {
  const mw = 210;
  const mh = 132;
  const x0 = VIEW_W - mw - 16;
  const y0 = 104;
  hudPanel(ctx, x0, y0, mw, mh);
  const minX = 400, maxX = 3300, minY = 250, maxY = 1950;
  const sx = (x) => x0 + 10 + ((x - minX) / (maxX - minX)) * (mw - 20);
  const sy = (y) => y0 + 10 + ((y - minY) / (maxY - minY)) * (mh - 20);
  ctx.beginPath();
  TRACK_POINTS.forEach(([x, y], i) => {
    if (i === 0) ctx.moveTo(sx(x), sy(y));
    else ctx.lineTo(sx(x), sy(y));
  });
  ctx.closePath();
  ctx.strokeStyle = '#8b93a3';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#e8ecf2';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (const car of race.cars) {
    ctx.beginPath();
    ctx.arc(sx(car.x), sy(car.y), car.index === 0 ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fillStyle = car.def.color;
    ctx.fill();
    ctx.strokeStyle = '#0a0c10';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TRACK MAP', x0 + 10, y0 + mh - 8);
}

function drawToast(ctx, race) {
  if (!race.message || race.raceTimeMs > race.message.untilMs) return;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(race.message.text, VIEW_W / 2, 190);
}

// ---- Screens ----

function drawButton(ctx, input, x, y, w, h, label, action, primary) {
  const b = { x, y, w, h, action };
  const isHover = input.hovered(b);
  ctx.fillStyle = primary ? (isHover ? '#ff8c2e' : '#ff7a1a') : (isHover ? '#3a4152' : '#232936');
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = primary ? '#ffd23e' : 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 7);
  return b;
}

function drawTitle(ctx, race, input) {
  ctx.fillStyle = 'rgba(6,8,14,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.fillText('EMBER', VIEW_W / 2, 240);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('CIRCUIT', VIEW_W / 2, 330);
  ctx.fillStyle = '#ff7a1a';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('SIX CARS · THREE LAPS · ONE HAIRPIN THAT BITES', VIEW_W / 2, 380);
  ctx.fillStyle = '#dfe6ee';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Brake early for the hairpin. Drift the S-bends. Stay ahead of MIRA, KAI, JUNO, SABLE and ORIN.', VIEW_W / 2, 420);
  ctx.fillText('WASD or arrow keys to drive · SPACE to drift · P to pause · M to mute', VIEW_W / 2, 448);
  input.state.buttons = [
    drawButton(ctx, input, VIEW_W / 2 - 130, 490, 260, 56, 'START RACE  ▶', 'start', true),
  ];
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('or press Enter — an original game, no borrowed tracks, cars or sounds', VIEW_W / 2, 580);
}

function drawCountdown(ctx, race) {
  const step = Math.max(1, Math.ceil(race.countdownLeftMs / 1000));
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 150px system-ui, sans-serif';
  ctx.fillText(String(step), VIEW_W / 2, VIEW_H / 2 + 50);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('GET READY — LIGHTS ON THE GANTRY', VIEW_W / 2, VIEW_H / 2 + 110);
}

function drawPause(ctx, race, input) {
  ctx.fillStyle = 'rgba(6,8,14,0.65)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, 260);
  ctx.fillStyle = '#dfe6ee';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`Lap ${Math.min(race.player.lap, TOTAL_LAPS)}/${TOTAL_LAPS} · P${playerPosition(race)}/6 · ${formatTime(race.raceTimeMs)}`, VIEW_W / 2, 310);
  input.state.buttons = [
    drawButton(ctx, input, VIEW_W / 2 - 280, 360, 170, 52, 'RESUME', 'resume', true),
    drawButton(ctx, input, VIEW_W / 2 - 85, 360, 170, 52, 'RESTART', 'restart', false),
    drawButton(ctx, input, VIEW_W / 2 + 110, 360, 170, 52, 'TITLE', 'title', false),
  ];
}

function drawFinished(ctx, race, input) {
  ctx.fillStyle = 'rgba(6,8,14,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const pos = playerPosition(race);
  ctx.textAlign = 'center';
  ctx.fillStyle = pos === 1 ? '#ffd23e' : '#ffffff';
  ctx.font = 'bold 50px system-ui, sans-serif';
  ctx.fillText(pos === 1 ? 'YOU WIN THE EMBER CIRCUIT!' : `RACE OVER — YOU FINISH P${pos}`, VIEW_W / 2, 130);
  ctx.fillStyle = '#dfe6ee';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`Your time ${formatTime(race.player.finishTimeMs)} · Best lap ${formatTime(race.bestLapMs)}`, VIEW_W / 2, 168);

  // Results table, final order.
  const rows = positions(race);
  const tableX = VIEW_W / 2 - 300;
  const tableY = 205;
  const rowH = 44;
  hudPanel(ctx, tableX, tableY, 600, rowH * rows.length + 16);
  rows.forEach((car, i) => {
    const y = tableY + 16 + i * rowH;
    ctx.textAlign = 'left';
    ctx.fillStyle = i === 0 ? '#ffd23e' : '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`${i + 1}`, tableX + 24, y + 28);
    ctx.fillStyle = car.def.color;
    ctx.fillRect(tableX + 58, y + 8, 22, 22);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(car.def.name, tableX + 96, y + 28);
    ctx.fillStyle = '#9fb3c8';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(car.def.driver, tableX + 260, y + 28);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(car.finishTimeMs ? formatTime(car.finishTimeMs) : '—', tableX + 576, y + 28);
  });

  input.state.buttons = [
    drawButton(ctx, input, VIEW_W / 2 - 280, 600, 260, 52, 'RACE AGAIN', 'restart', true),
    drawButton(ctx, input, VIEW_W / 2 + 20, 600, 260, 52, 'TITLE SCREEN', 'title', false),
  ];
}

// ---- Frame ----

export function renderFrame(ctx, race, input, rng) {
  // Camera: follow the player with a little velocity lookahead, zoomed so
  // a corner and the cars around it stay in frame.
  const player = race.player;
  const zoom = 0.62;
  const look = 0.22;
  const cx = player.x + Math.cos(player.angle) * player.speed * look;
  const cy = player.y + Math.sin(player.angle) * player.speed * look;
  ctx.save();
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-cx, -cy);
  drawGround(ctx, race);
  drawSkidsAndDust(ctx, race);
  for (const car of race.cars) drawCar(ctx, car);
  ctx.restore();

  drawSpeedLines(ctx, race, rng);

  if (race.phase === PHASE.RACING || race.phase === PHASE.PAUSED || race.phase === PHASE.COUNTDOWN || race.phase === PHASE.FINISHED) {
    drawHud(ctx, race);
  }
  if (race.phase === PHASE.TITLE) drawTitle(ctx, race, input);
  if (race.phase === PHASE.COUNTDOWN) drawCountdown(ctx, race);
  if (race.phase === PHASE.PAUSED) drawPause(ctx, race, input);
  if (race.phase === PHASE.FINISHED) drawFinished(ctx, race, input);
}
