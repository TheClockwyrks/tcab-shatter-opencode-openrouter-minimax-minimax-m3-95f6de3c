// Tunable constants. Numbers come straight from the specification.

export const FIELD_W = 1280;
export const FIELD_H = 720;

export const COLORS = {
  fieldBg: "#060910",
  ship: "#6cf0ff",
  thrust: "#ffd166",
  bullet: "#f2f5f7",
  rock: "#9aa7bd",
  starCore: "#ffd27a",
  starHalo: "#ff7b3d",
  saucer: "#ff5c8a",
  text: "#e6edf3",
  textMute: "#8a94a6",
  textFaint: "#4a5567",
  panel: "rgba(20, 28, 44, 0.78)",
  panelEdge: "rgba(108, 240, 255, 0.15)",
};

export const STAR = {
  x: FIELD_W / 2,
  y: FIELD_H / 2,
  coreR: 30,
  haloR: 120,
};

export const SHIP = {
  length: 34,
  width: 26,
  radius: 14,
  spawn: { x: 640, y: 560 },
  spawnFacing: 270, // up
  turnRate: 300, // deg/s
  thrust: 480, // px/s^2
  maxSpeed: 680, // px/s
  dragHalfLife: 3.0, // seconds
  invulnSec: 2.5,
};

export const BULLET = {
  radius: 3,
  muzzleSpeed: 520, // along facing, added to ship velocity
  lifetime: 1.5, // seconds
  maxAlive: 4,
  cooldown: 0.18, // seconds between shots
};

export const SAUCER_BULLET = {
  radius: 3,
  speed: 300, // + saucer velocity
  lifetime: 1.4,
};

export const ROCK = {
  large: { r: 46, speedMin: 60, speedMax: 110, score: 20 },
  medium: { r: 26, speedMin: 90, speedMax: 150, score: 50 },
  small: { r: 14, speedMin: 130, speedMax: 210, score: 100 },
  splitKick: 90, // px/s
  haloAlpha: 0.18,
};

export const PHYS = {
  MU: 4_500_000, // px^3 / s^2
  soften: 90, // px
  fixedDt: 1 / 120, // 120 Hz
};

export const SCORING = {
  extraLifeEvery: 10_000,
  startingLives: 3,
  saucerScore: 200,
};

export const SAUCER = {
  radius: 18,
  speed: 140, // px/s base horizontal
  weavePeriod: [0.8, 1.6], // seconds per vertical direction change
  maxWidths: 1.5, // despawn after crossing ~1.5 field widths
  maxLife: 12, // seconds
  firstDelay: 18, // seconds
  nextDelay: [25, 35], // seconds range
  firePeriod: 1.6, // seconds
  fireJitter: 10, // ± degrees
};

export const WAVE = {
  startCount: 3, // wave 1 spawns 3 + 1 = 4 large rocks
  spawnSafeFromShip: 300,
  spawnSafeFromStar: 200,
  bannerSec: 1.5,
  driftScalePerWave: 0.04, // +4%
  driftScaleMax: 0.40, // +40%
};

export const HUD = {
  scoreLeft: 40,
  scoreTop: 28,
  scorePx: 44,
  livesX: 44,
  livesY: 92,
  lifeSize: 18,
};
