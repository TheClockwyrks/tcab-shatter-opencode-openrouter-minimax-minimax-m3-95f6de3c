import { SHIP, COLORS } from "../engine/config";
import { Vec2, wrapPos, clampLen, dirFromFacingDeg } from "../engine/physics";
import { DEG } from "../engine/random";

export class Ship {
  pos: Vec2 = { x: SHIP.spawn.x, y: SHIP.spawn.y };
  vel: Vec2 = { x: 0, y: 0 };
  facing = SHIP.spawnFacing;
  alive = true;
  invuln = 0;
  fireCooldown = 0;

  static readonly FIRE_COOLDOWN = 0.18;

  respawn(): void {
    this.pos = { x: SHIP.spawn.x, y: SHIP.spawn.y };
    this.vel = { x: 0, y: 0 };
    this.facing = SHIP.spawnFacing;
    this.alive = true;
    this.invuln = SHIP.invulnSec;
  }

  isInvuln(): boolean {
    return this.invuln > 0;
  }

  update(dt: number, left: boolean, right: boolean, thrust: boolean): void {
    if (!this.alive) return;

    let turn = 0;
    if (left) turn -= 1;
    if (right) turn += 1;
    if (turn !== 0) {
      this.facing = (this.facing + turn * SHIP.turnRate * dt + 360) % 360;
    }

    if (thrust) {
      const dir = dirFromFacingDeg(this.facing);
      this.vel.x += dir.x * SHIP.thrust * dt;
      this.vel.y += dir.y * SHIP.thrust * dt;
    }

    // Drag: v *= 0.5^(dt/3.0)
    const k = Math.pow(0.5, dt / SHIP.dragHalfLife);
    this.vel.x *= k;
    this.vel.y *= k;

    clampLen(this.vel, SHIP.maxSpeed);

    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;
    wrapPos(this.pos);

    if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - dt);
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
  }

  tryFire(): boolean {
    if (this.fireCooldown > 0) return false;
    this.fireCooldown = Ship.FIRE_COOLDOWN;
    return true;
  }

  draw(ctx: CanvasRenderingContext2D, thrust: boolean, time: number): void {
    if (!this.alive) return;
    if (this.invuln > 0) {
      const phase = Math.floor(this.invuln * 8) % 2;
      if (phase === 0) return;
    }

    ctx.save();
    ctx.translate(this.pos.x, this.pos.y);
    ctx.rotate(this.facing * DEG);

    ctx.shadowColor = COLORS.ship;
    ctx.shadowBlur = 16;

    const L = SHIP.length / 2;
    const W = SHIP.width / 2;
    ctx.beginPath();
    ctx.moveTo(L, 0);
    ctx.lineTo(-L * 0.7, -W);
    ctx.lineTo(-L * 0.45, 0);
    ctx.lineTo(-L * 0.7, W);
    ctx.closePath();
    ctx.strokeStyle = COLORS.ship;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = "round";
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(108, 240, 255, 0.10)";
    ctx.fill();

    if (thrust) {
      const flicker = 0.85 + 0.3 * Math.sin(time * 40 + this.pos.x * 0.01);
      const len = L * 0.85 + L * 0.45 * flicker;
      ctx.shadowColor = COLORS.thrust;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(-L * 0.45, 0);
      ctx.lineTo(-L * 0.45 - len, W * 0.5);
      ctx.lineTo(-L * 0.45 - len * 0.85, 0);
      ctx.lineTo(-L * 0.45 - len, -W * 0.5);
      ctx.closePath();
      ctx.strokeStyle = COLORS.thrust;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(255, 209, 102, 0.18)";
      ctx.fill();
    }

    ctx.restore();
  }
}
