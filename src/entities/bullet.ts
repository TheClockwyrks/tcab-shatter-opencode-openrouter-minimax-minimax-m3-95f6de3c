import { BULLET, COLORS } from "../engine/config";
import { Vec2, wrapPos } from "../engine/physics";

let nextId = 1;

interface TrailPoint {
  x: number;
  y: number;
}

export class Bullet {
  id = nextId++;
  pos: Vec2;
  vel: Vec2;
  life = BULLET.lifetime;
  alive = true;
  // Short trail: a ring of recent positions, drawn as a fading line so the
  // gravity well's effect on the bullet's path is visible.
  private trail: TrailPoint[] = [];
  private trailMax = 14;

  constructor(pos: Vec2, vel: Vec2) {
    this.pos = { x: pos.x, y: pos.y };
    this.vel = { x: vel.x, y: vel.y };
    this.trail.push({ x: pos.x, y: pos.y });
  }

  // Returns true if the bullet's *center* reached inside the star core.
  update(dt: number, pulled: (b: Bullet) => void): boolean {
    pulled(this);
    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;
    wrapPos(this.pos);
    this.life -= dt;
    if (this.life <= 0) this.alive = false;
    // Trail.
    this.trail.push({ x: this.pos.x, y: this.pos.y });
    if (this.trail.length > this.trailMax) this.trail.shift();
    return this.alive;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    // Trail: a fading line of recent positions. This makes the gravity well's
    // effect on the bullet's path visible in motion.
    if (this.trail.length > 1) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = COLORS.bullet;
      for (let i = 1; i < this.trail.length; i++) {
        const a = i / this.trail.length;
        ctx.globalAlpha = a * 0.85;
        ctx.lineWidth = 2.8 * a + 0.5;
        const p0 = this.trail[i - 1];
        const p1 = this.trail[i];
        // Skip segments that span a wrap seam (would draw a long line).
        const dx = Math.abs(p1.x - p0.x);
        const dy = Math.abs(p1.y - p0.y);
        if (dx > 200 || dy > 200) continue;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.shadowColor = COLORS.bullet;
    ctx.shadowBlur = 14;
    ctx.fillStyle = COLORS.bullet;
    ctx.beginPath();
    ctx.arc(this.pos.x, this.pos.y, BULLET.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
