import { ROCK, COLORS, FIELD_W, FIELD_H } from "../engine/config";
import { Vec2, wrapPos } from "../engine/physics";
import { RNG } from "../engine/random";

export type RockSize = "large" | "medium" | "small";

export const ROCK_RADIUS: Record<RockSize, number> = {
  large: ROCK.large.r,
  medium: ROCK.medium.r,
  small: ROCK.small.r,
};

export const ROCK_SCORE: Record<RockSize, number> = {
  large: ROCK.large.score,
  medium: ROCK.medium.score,
  small: ROCK.small.score,
};

const ROCK_SPEED_RANGE: Record<RockSize, [number, number]> = {
  large: [ROCK.large.speedMin, ROCK.large.speedMax],
  medium: [ROCK.medium.speedMin, ROCK.medium.speedMax],
  small: [ROCK.small.speedMin, ROCK.small.speedMax],
};

let nextId = 1;

export class Rock {
  id = nextId++;
  size: RockSize;
  pos: Vec2;
  vel: Vec2;
  rotation = 0;
  spin: number; // rad/s
  alive = true;
  // Pre-computed irregular polygon (relative to center) for stable drawing.
  verts: { x: number; y: number }[];
  private health = 1;
  private maxHealth = 1;

  constructor(size: RockSize, pos: Vec2, vel: Vec2, rng: RNG) {
    this.size = size;
    this.pos = { x: pos.x, y: pos.y };
    this.vel = { x: vel.x, y: vel.y };
    this.spin = rng.range(-0.6, 0.6);
    this.rotation = rng.angle();
    this.verts = makeVerts(size, rng);
    this.maxHealth = 1;
    this.health = 1;
  }

  radius(): number {
    return ROCK_RADIUS[this.size];
  }

  // Apply one hit. Returns true if the rock is destroyed.
  hit(): boolean {
    this.health -= 1;
    if (this.health <= 0) {
      this.alive = false;
      return true;
    }
    return false;
  }

  // Inject extra "health" for harder modes. Default 1.
  setHealth(hp: number): void {
    this.health = hp;
    this.maxHealth = hp;
  }

  update(dt: number, pulled: (r: Rock) => void): void {
    pulled(this);
    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;
    wrapPos(this.pos);
    this.rotation += this.spin * dt;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const r = this.radius();
    ctx.save();
    ctx.translate(this.pos.x, this.pos.y);
    ctx.rotate(this.rotation);

    // Soft glow halo.
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.shadowColor = COLORS.rock;
    ctx.shadowBlur = 8;
    ctx.fillStyle = "rgba(154, 167, 189, 0.05)";
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Outline polygon.
    ctx.shadowColor = COLORS.rock;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = COLORS.rock;
    ctx.lineWidth = 1.8;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = 0; i < this.verts.length; i++) {
      const v = this.verts[i];
      const x = v.x * r;
      const y = v.y * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();

    // Faint inner fill.
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(154, 167, 189, 0.06)";
    ctx.fill();

    // Damage cracks when health is reduced.
    if (this.maxHealth > 1 && this.health < this.maxHealth) {
      ctx.strokeStyle = "rgba(255, 123, 61, 0.55)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.4, -r * 0.2);
      ctx.lineTo(0, 0);
      ctx.lineTo(r * 0.3, r * 0.45);
      ctx.stroke();
    }

    ctx.restore();
  }
}

function makeVerts(size: RockSize, rng: RNG): { x: number; y: number }[] {
  // 8–11 vertices, jittered radially. Returns unit-length offsets.
  const n = 8 + Math.floor(rng.next() * 4);
  const verts: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng.range(-0.12, 0.12);
    const rad = rng.range(0.78, 1.05);
    verts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
  }
  // Tiny size-specific bumpiness.
  const k = size === "large" ? 1.0 : size === "medium" ? 0.9 : 0.8;
  for (const v of verts) {
    v.x *= k;
    v.y *= k;
  }
  return verts;
}

// Spawn a rock just off one of the four edges, moving inward.
export function spawnEdgeRock(size: RockSize, speedScale: number, rng: RNG): Rock {
  const [smin, smax] = ROCK_SPEED_RANGE[size];
  const speed = rng.range(smin, smax) * speedScale;
  // Pick an edge: 0=top, 1=right, 2=bottom, 3=left. Then offset center to just outside.
  const edge = rng.int(0, 3);
  const r = ROCK_RADIUS[size];
  let x = 0;
  let y = 0;
  let angle = 0;
  switch (edge) {
    case 0: // top, moving down
      x = rng.range(0, FIELD_W);
      y = -r - rng.range(0, 60);
      angle = rng.range(Math.PI * 0.25, Math.PI * 0.75);
      break;
    case 1: // right, moving left
      x = FIELD_W + r + rng.range(0, 60);
      y = rng.range(0, FIELD_H);
      angle = rng.range(Math.PI * 0.75, Math.PI * 1.25);
      break;
    case 2: // bottom, moving up
      x = rng.range(0, FIELD_W);
      y = FIELD_H + r + rng.range(0, 60);
      angle = rng.range(-Math.PI * 0.75, -Math.PI * 0.25);
      break;
    default: // left, moving right
      x = -r - rng.range(0, 60);
      y = rng.range(0, FIELD_H);
      angle = rng.range(-Math.PI * 0.25, Math.PI * 0.25);
      break;
  }
  const vel = { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed };
  return new Rock(size, { x, y }, vel, rng);
}

// Velocity helper for splits — fan apart perpendicular to the bullet direction.
export function splitVelocities(bulletVel: { x: number; y: number }, parentVel: { x: number; y: number }, sign: 1 | -1): { x: number; y: number } {
  // Perpendicular to bullet travel in 2D. Bullet direction (bx, by) -> (-by, bx) (CCW) or (by, -bx) (CW).
  const mag = Math.hypot(bulletVel.x, bulletVel.y) || 1;
  const ux = bulletVel.x / mag;
  const uy = bulletVel.y / mag;
  const px = -uy * sign;
  const py = ux * sign;
  // Split kick is ~90 px/s along perpendicular, plus parent velocity carried forward.
  return {
    x: parentVel.x + px * ROCK.splitKick,
    y: parentVel.y + py * ROCK.splitKick,
  };
}
