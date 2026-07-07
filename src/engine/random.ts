// Deterministic-seedable RNG (Mulberry32). Cheap and good enough for game jitter.

export class RNG {
  private state: number;

  constructor(seed = 1) {
    this.state = (seed | 0) >>> 0;
    if (this.state === 0) this.state = 0xdeadbeef;
  }

  next(): number {
    let t = (this.state += 0x6d2b79f5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  int(min: number, maxInclusive: number): number {
    return Math.floor(this.range(min, maxInclusive + 1));
  }

  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }

  // Unit vector. angle in radians.
  unit(angle: number): { x: number; y: number } {
    return { x: Math.cos(angle), y: Math.sin(angle) };
  }

  // Random angle in radians.
  angle(): number {
    return this.next() * Math.PI * 2;
  }
}

export const DEG = Math.PI / 180;
export const RAD = 180 / Math.PI;

export function wrapAngle(a: number): number {
  const TAU = Math.PI * 2;
  a = a % TAU;
  if (a < 0) a += TAU;
  return a;
}

export function shortestAngleDelta(from: number, to: number): number {
  const TAU = Math.PI * 2;
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}
