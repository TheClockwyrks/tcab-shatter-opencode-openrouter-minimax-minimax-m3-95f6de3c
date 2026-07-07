import { SAUCER_BULLET, COLORS } from "../engine/config";
import { Vec2, wrapPos } from "../engine/physics";

let nextId = 1;

export class SaucerBullet {
  id = nextId++;
  pos: Vec2;
  vel: Vec2;
  life = SAUCER_BULLET.lifetime;
  alive = true;

  constructor(pos: Vec2, vel: Vec2) {
    this.pos = { x: pos.x, y: pos.y };
    this.vel = { x: vel.x, y: vel.y };
  }

  update(dt: number, pulled: (b: SaucerBullet) => void): boolean {
    pulled(this);
    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;
    wrapPos(this.pos);
    this.life -= dt;
    if (this.life <= 0) this.alive = false;
    return this.alive;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.shadowColor = COLORS.saucer;
    ctx.shadowBlur = 10;
    ctx.fillStyle = COLORS.saucer;
    ctx.beginPath();
    ctx.arc(this.pos.x, this.pos.y, SAUCER_BULLET.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
