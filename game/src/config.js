// EMBER CIRCUIT — tuning and track layout. One job: every number the
// rest of the game agrees on, so a balance change lives in exactly one place.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TOTAL_LAPS = 3;
export const CAR_COUNT = 6;

// World units are pixels on the track map; the camera zooms into them.
export const TRACK_HALF_WIDTH = 95;
export const TRACK_RUNOFF = 150;

// Control points of the Ember Circuit centreline, clockwise. The loop has a
// long start straight, a fast right sweeper, a tight hairpin, an S-bend and
// a downhill kink back onto the straight — each corner wants a different
// braking point, which is the whole game.
export const TRACK_CONTROL_POINTS = [
  [520, 1760], [1250, 1810], [2050, 1790], [2680, 1660], [3060, 1330],
  [3160, 940], [2940, 560], [2380, 380], [1720, 430], [1330, 660],
  [1140, 1060], [900, 1260], [620, 1500],
];

export const PLAYER_TOP_SPEED = 800;
export const AI_TOP_SPEEDS = [742, 762, 726, 778, 752];
export const ACCEL = 950;
export const BRAKE = 1500;
export const REVERSE_TOP_SPEED = 260;
export const STEER_RATE = 2.7;
export const DRIFT_GRIP = 0.86;
export const OFFTRACK_MAX = 0.42;

// The six cars: distinct colours and silhouettes so the field reads at a glance.
export const CAR_DEFS = [
  { name: 'EMBER', color: '#ff7a1a', dark: '#c24e00', accent: '#ffd23e', style: 'spoiler', driver: 'YOU' },
  { name: 'TEAL', color: '#17b8a6', dark: '#0a6e63', accent: '#e8fff9', style: 'roofbox', driver: 'MIRA' },
  { name: 'VIOLET', color: '#8b5cf6', dark: '#5b21b6', accent: '#f5e9ff', style: 'spoiler', driver: 'KAI' },
  { name: 'LIME', color: '#84cc16', dark: '#4d7c0f', accent: '#f7fee7', style: 'plain', driver: 'JUNO' },
  { name: 'ROSE', color: '#f43f5e', dark: '#9f1239', accent: '#fff1f2', style: 'roofbox', driver: 'SABLE' },
  { name: 'AZURE', color: '#0ea5e9', dark: '#075985', accent: '#f0f9ff', style: 'plain', driver: 'ORIN' },
];

export const COUNTDOWN_MS = 3000;
export const SKID_MARK_LIFE_MS = 9000;
