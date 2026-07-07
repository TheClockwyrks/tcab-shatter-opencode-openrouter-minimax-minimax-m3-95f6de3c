import { SAUCER, COLORS, STAR, FIELD_W, FIELD_H } from "../engine/config";
import { Vec2, wrapPos, shortestDelta } from "../engine/physics";
import { DEG, RNG } from "../engine/random";

let nextId = 1;

export class Saucer {
  id = nextId++;
  pos: Vec2;
  vel: Vec2 = { x: 0, y: 0 };
  baseVx: number; // signed base speed (+right or -left)
  dir: 1 | -1;
  alive = true;
  age = 0;
  widthsCrossed = 0;
  weaveTimer = 0;
  weaveDir: 1 | -1 = 1;
  fireTimer = SAUCER.firePeriod * 0.6; // fire shortly after spawn
  // For visual life.
  bob = 0;

  constructor(side: 1 | -1, y: number, rng: RNG) {
    this.dir = side;
    this.baseVx = SAUCER.speed * side;
    this.vel = { x: this.baseVx, y: 0 };
    const x = side === 1 ? -SAUCER.radius - 4 : FIELD_W + SAUCER.radius + 4;
    this.pos = { x, y };
    this.weaveDir = rng.next() < 0.5 ? -1 : 1;
    this.weaveTimer = rng.range(SAUCER.weavePeriod[0], SAUCER.weavePeriod[1]);
  }

  radius(): number {
    return SAUCER.radius;
  }

  update(dt: number, target: Vec2, rng: RNG): { fire: boolean; vel: Vec2 } | null {
    if (!this.alive) return null;
    this.age += dt;
    this.bob += dt;

    // Weave timer flips vertical direction.
    this.weaveTimer -= dt;
    if (this.weaveTimer <= 0) {
      this.weaveDir = (rng.next() < 0.5 ? -1 : 1) as 1 | -1;
      this.weaveTimer = rng.range(SAUCER.weavePeriod[0], SAUCER.weavePeriod[1]);
    }
    const weaveSpeed = 60; // px/s vertical component
    let desiredVy = this.weaveDir * weaveSpeed;

    // Steer to avoid the star core: if too close vertically, push away.
    const dy = shortestDelta(this.pos.y, STAR.y, FIELD_H);
    const dxRaw = shortestDelta(this.pos.x, STAR.x, FIELD_W);
    const distSq = dxRaw * dxRaw + dy * dy;
    const avoidR = 90;
    if (distSq < avoidR * avoidR) {
      // push outward in y if we are in the y-band near the star
      const safeVy = Math.sign(dy || 1) * 80;
      desiredVy = safeVy;
    }

    // Smoothly approach desired vertical speed.
    const vyLerp = 1 - Math.exp(-dt * 4);
    this.vel.y += (desiredVy - this.vel.y) * vyLerp;
    // Re-assert horizontal base speed.
    this.vel.x = this.baseVx;

    // Integrate.
    const oldX = this.pos.x;
    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;
    wrapPos(this.pos);

    // Track widths crossed (using the real dx, not wrapped).
    this.widthsCrossed += Math.abs(this.vel.x) * dt / FIELD_W;

    // Despawn conditions.
    if (this.widthsCrossed >= SAUCER.maxWidths || this.age >= SAUCER.maxLife) {
      this.alive = false;
    }

    // Fire.
    this.fireTimer -= dt;
    let fire = false;
    if (this.fireTimer <= 0) {
      this.fireTimer = SAUCER.firePeriod;
      fire = true;
    }

    void oldX;
    return { fire, vel: { x: this.vel.x, y: this.vel.y } };
  }

  // Build a fired saucer bullet's velocity, aimed at the target with a small
  // random jitter.
  aimAt(target: Vec2, rng: RNG): Vec2 {
    const dx = shortestDelta(this.pos.x, target.x, FIELD_W);
    const dy = shortestDelta(this.pos.y, target.y, FIELD_H);
    const d = Math.hypot(dx, dy) || 1;
    const jitter = (rng.next() * 2 - 1) * SAUCER.fireJitter * DEG;
    const baseAng = Math.atan2(dy, dx) + jitter;
    return {
      x: Math.cos(baseAng) * SAUCER_BULLET_SPEED + this.vel.x,
      y: Math.sin(baseAng) * SAUCER_BULLET_SPEED + this.vel.y,
    };
  }

  draw(ctx: CanvasRenderingContext2D): void {
    if (!this.alive) return;
    const r = SAUCER.radius;
    ctx.save();
    ctx.translate(this.pos.x, this.pos.y);
    // Slow bob.
    ctx.rotate(Math.sin(this.bob * 2.0) * 0.04);

    // Soft glow.
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.shadowColor = COLORS.saucer;
    ctx.shadowBlur = 18;
    ctx.fillStyle = "rgba(255, 92, 138, 0.16)";
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.6, r * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Top dome.
    ctx.shadowColor = COLORS.saucer;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = COLORS.saucer;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.25, r * 0.55, r * 0.4, 0, Math.PI, 0, true);
    ctx.stroke();

    // Saucer body — flattened disc with a midline accent.
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Lower hull.
    ctx.beginPath();
    ctx.ellipse(0, r * 0.18, r * 0.85, r * 0.32, 0, 0, Math.PI);
    ctx.stroke();

    // Three portholes.
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.saucer;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(i * r * 0.35, r * 0.05, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

const SAUCER_BULLET_SPEED = 300;
