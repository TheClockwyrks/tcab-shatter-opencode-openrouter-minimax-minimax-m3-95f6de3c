import { FIELD_W, FIELD_H, PHYS, STAR } from "./config";
import { DEG } from "./random";

export interface Vec2 {
  x: number;
  y: number;
}

export function wrapPos(p: Vec2): Vec2 {
  // Modulo wrap. JS modulo is negative-safe only via the +W trick.
  p.x = ((p.x % FIELD_W) + FIELD_W) % FIELD_W;
  p.y = ((p.y % FIELD_H) + FIELD_H) % FIELD_H;
  return p;
}

export function shortestDelta(a: number, b: number, period: number): number {
  let d = (b - a) % period;
  if (d > period / 2) d -= period;
  if (d < -period / 2) d += period;
  return d;
}

export function wrappedDistance(a: Vec2, b: Vec2): { dx: number; dy: number; d: number } {
  const dx = shortestDelta(a.x, b.x, FIELD_W);
  const dy = shortestDelta(a.y, b.y, FIELD_H);
  return { dx, dy, d: Math.hypot(dx, dy) };
}

// Compute gravity acceleration from the star at the body's center.
// Body must be at its direct (un-wrapped) position relative to the star.
export function gravityAccel(p: Vec2, out: Vec2): void {
  const dx = STAR.x - p.x;
  const dy = STAR.y - p.y;
  const d = Math.hypot(dx, dy);
  const dEff = Math.max(d, PHYS.soften);
  const a = PHYS.MU / (dEff * dEff);
  // Direction: from body toward star.
  const inv = d > 1e-6 ? 1 / d : 0;
  out.x = dx * inv * a;
  out.y = dy * inv * a;
}

export function clampLen(v: Vec2, max: number): void {
  const m2 = v.x * v.x + v.y * v.y;
  const m = Math.sqrt(m2);
  if (m > max && m > 0) {
    const k = max / m;
    v.x *= k;
    v.y *= k;
  }
}

export function dirFromFacingDeg(facingDeg: number): Vec2 {
  // 0deg = +x, 90deg = +y (down). The ship uses 270deg = "up".
  const a = facingDeg * DEG;
  return { x: Math.cos(a), y: Math.sin(a) };
}
