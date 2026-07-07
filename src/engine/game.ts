import {
  FIELD_W,
  FIELD_H,
  COLORS,
  STAR,
  SHIP,
  BULLET,
  SAUCER,
  WAVE,
  SCORING,
} from "./config";
import { Ship } from "../entities/ship";
import { Bullet } from "../entities/bullet";
import { SaucerBullet } from "../entities/saucerBullet";
import { Rock, RockSize, ROCK_RADIUS, splitVelocities, spawnEdgeRock } from "../entities/rock";
import { Saucer } from "../entities/saucer";
import { drawStar } from "../entities/star";
import {
  gravityAccel,
  wrappedDistance,
  shortestDelta,
  Vec2,
} from "./physics";
import { DEG, RNG } from "./random";
import { Input } from "./input";
import { audio } from "./audio";
import { drawScore, drawLives, drawWaveBanner, drawExtraLife } from "./hud";

export type GameStateName = "title" | "howto" | "playing" | "paused" | "gameover";

export interface TitleSelection { index: number }
export interface HowtoSelection { index: number }
export interface PauseSelection { index: number }
export interface GameOverSelection { index: number }

export type Selection =
  | { kind: "title"; index: number }
  | { kind: "howto"; index: number }
  | { kind: "pause"; index: number }
  | { kind: "gameover"; index: number };

const _t: TitleSelection = { index: 0 };
const _h: HowtoSelection = { index: 0 };
const _p: PauseSelection = { index: 0 };
const _g: GameOverSelection = { index: 0 };
void _t; void _h; void _p; void _g;

export class Game {
  ctx: CanvasRenderingContext2D;
  input: Input;
  rng: RNG;
  state: GameStateName = "title";
  sel = 0;

  // Play-time.
  ship: Ship = new Ship();
  bullets: Bullet[] = [];
  rocks: Rock[] = [];
  saucer: Saucer | null = null;
  saucerBullets: SaucerBullet[] = [];
  score = 0;
  lives = SCORING.startingLives;
  wave = 0;
  waveTimer = 0; // >0 while banner is up
  waveBannerDuration = WAVE.bannerSec;
  nextExtraScore = SCORING.extraLifeEvery;
  extraLifeMsg = 0;
  // Saucer cadence.
  saucerTimer = SAUCER.firstDelay;
  // Decorative.
  bgRocks: { pos: Vec2; rot: number; r: number; verts: { x: number; y: number }[]; vx: number; vy: number; spin: number }[] = [];
  // Fixed step accumulator.
  acc = 0;
  // For draw-rate limited dt.
  timeAcc = 0;

  constructor(ctx: CanvasRenderingContext2D, input: Input, rng: RNG) {
    this.ctx = ctx;
    this.input = input;
    this.rng = rng;
    this.ship.alive = false; // not in play until the player starts
    this.initBackgroundRocks();
  }

  // ---------- High-level state transitions ----------

  startGame(): void {
    this.score = 0;
    this.lives = SCORING.startingLives;
    this.wave = 0;
    this.bullets = [];
    this.rocks = [];
    this.saucerBullets = [];
    this.saucer = null;
    this.saucerTimer = SAUCER.firstDelay;
    this.waveTimer = 0;
    this.nextExtraScore = SCORING.extraLifeEvery;
    this.extraLifeMsg = 0;
    this.ship.respawn();
    this.ship.invuln = SHIP.invulnSec; // grace on game start
    this.spawnNextWave();
    this.state = "playing";
  }

  pauseGame(): void {
    this.state = "paused";
  }

  resumeGame(): void {
    this.state = "playing";
  }

  quitToMenu(): void {
    this.state = "title";
    this.ship.alive = false;
  }

  goToHowto(): void {
    this.state = "howto";
  }

  goToTitle(): void {
    this.state = "title";
  }

  // Debug: force-spawn a saucer at a chosen position. Used by the verify script.
  debugSpawnSaucer(): void {
    const side: 1 | -1 = this.rng.next() < 0.5 ? -1 : 1;
    const y = this.rng.range(80, FIELD_H - 80);
    this.saucer = new Saucer(side, y, this.rng);
  }

  gameOver(): void {
    this.state = "gameover";
  }

  restartFromGameOver(): void {
    this.startGame();
  }

  // ---------- Background decoration for menus ----------

  initBackgroundRocks(): void {
    this.bgRocks = [];
    for (let i = 0; i < 6; i++) {
      const r = 22 + this.rng.next() * 18;
      const verts: { x: number; y: number }[] = [];
      const n = 8 + Math.floor(this.rng.next() * 3);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + this.rng.range(-0.15, 0.15);
        const rad = this.rng.range(0.78, 1.05);
        verts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
      }
      this.bgRocks.push({
        pos: {
          x: this.rng.range(40, FIELD_W - 40),
          y: this.rng.range(40, FIELD_H - 40),
        },
        rot: this.rng.angle(),
        r,
        verts,
        vx: this.rng.range(-12, 12),
        vy: this.rng.range(-12, 12),
        spin: this.rng.range(-0.3, 0.3),
      });
    }
  }

  // ---------- Waves ----------

  spawnNextWave(): void {
    this.wave += 1;
    const n = WAVE.startCount + this.wave;
    const speedScale = Math.min(
      1 + WAVE.driftScalePerWave * (this.wave - 1),
      1 + WAVE.driftScaleMax,
    );
    let attempts = 0;
    let placed = 0;
    while (placed < n && attempts < 400) {
      attempts++;
      const a = this.rng.angle();
      const dist = this.rng.range(220, 520);
      const x = (STAR.x + Math.cos(a) * dist + FIELD_W) % FIELD_W;
      const y = (STAR.y + Math.sin(a) * dist + FIELD_H) % FIELD_H;

      // Min distance to ship (with wrap).
      const dxs = shortestDelta(x, this.ship.pos.x, FIELD_W);
      const dys = shortestDelta(y, this.ship.pos.y, FIELD_H);
      const ds = Math.hypot(dxs, dys);
      if (ds < WAVE.spawnSafeFromShip) continue;

      // Min distance to star (direct).
      const dStar = Math.hypot(x - STAR.x, y - STAR.y);
      if (dStar < WAVE.spawnSafeFromStar) continue;

      const ang = this.rng.angle();
      const speed = this.rng.range(
        60, 110,
      ) * speedScale;
      const rock = new Rock(
        "large",
        { x, y },
        { x: Math.cos(ang) * speed, y: Math.sin(ang) * speed },
        this.rng,
      );
      this.rocks.push(rock);
      placed++;
    }
    this.waveTimer = this.waveBannerDuration;
  }

  // ---------- Per-frame ----------

  step(dt: number): void {
    this.timeAcc += dt;

    if (this.state === "title" || this.state === "howto" || this.state === "gameover") {
      this.updateBackground(dt);
      return;
    }
    if (this.state === "paused") {
      // Don't simulate; just draw later.
      return;
    }

    // Playing.
    const left = this.input.isDown("turnLeft");
    const right = this.input.isDown("turnRight");
    const thrust = this.input.isDown("thrust");
    const fireJust = this.input.consumeJustPressed(["fire", "space"]) ||
      (this.input.isDown("space") && false); // only just-pressed; hold doesn't auto-fire

    this.ship.update(dt, left, right, thrust);

    // Fire check
    if (this.input.consumeJustPressed(["space", "fire"])) {
      this.tryFire();
    }
    void fireJust;

    // Bullets.
    const tmp: Vec2 = { x: 0, y: 0 };
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      gravityAccel(b.pos, tmp);
      b.vel.x += tmp.x * dt;
      b.vel.y += tmp.y * dt;
      b.update(dt, () => {});

      // Absorbed by star core?
      const ds = Math.hypot(b.pos.x - STAR.x, b.pos.y - STAR.y);
      if (ds <= STAR.coreR) {
        b.alive = false;
      }
    }
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      if (!this.bullets[i].alive) this.bullets.splice(i, 1);
    }

    // Rocks.
    for (const r of this.rocks) {
      gravityAccel(r.pos, tmp);
      r.vel.x += tmp.x * dt;
      r.vel.y += tmp.y * dt;
      r.update(dt, () => {});
      // Recycle if reached core.
      const ds = Math.hypot(r.pos.x - STAR.x, r.pos.y - STAR.y);
      if (ds <= STAR.coreR) {
        r.alive = false;
        // Replace with a new same-size rock from an edge.
        this.rocks.push(spawnEdgeRock(r.size, 1, this.rng));
      }
    }
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      if (!this.rocks[i].alive) this.rocks.splice(i, 1);
    }

    // Bullet vs rocks collisions.
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      let consumed = false;
      for (let j = this.rocks.length - 1; j >= 0; j--) {
        const r = this.rocks[j];
        const d = wrappedDistance(b.pos, r.pos);
        if (d.d <= r.radius() + BULLET.radius) {
          // Hit.
          b.alive = false;
          consumed = true;
          // Split or destroy.
          this.handleRockHit(r, b.vel);
          this.rocks.splice(j, 1);
          break;
        }
      }
      if (consumed) this.bullets.splice(i, 1);
    }

    // Bullet vs saucer.
    if (this.saucer) {
      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets[i];
        const d = wrappedDistance(b.pos, this.saucer.pos);
        if (d.d <= this.saucer.radius() + BULLET.radius) {
          b.alive = false;
          this.bullets.splice(i, 1);
          this.killSaucer();
          break;
        }
      }
    }

    // Saucer.
    if (this.saucer) {
      const out = this.saucer.update(dt, this.ship.pos, this.rng);
      if (out && out.fire) {
        const v = this.saucer.aimAt(this.ship.pos, this.rng);
        this.saucerBullets.push(new SaucerBullet(this.saucer.pos, v));
        audio.saucerFire();
      }
      if (!this.saucer.alive) {
        this.saucer = null;
      }
    } else {
      this.saucerTimer -= dt;
      if (this.saucerTimer <= 0) {
        // Spawn.
        const side: 1 | -1 = this.rng.next() < 0.5 ? -1 : 1;
        const y = this.rng.range(60, FIELD_H - 60);
        this.saucer = new Saucer(side, y, this.rng);
        this.saucerTimer = this.rng.range(SAUCER.nextDelay[0], SAUCER.nextDelay[1]);
      }
    }

    // Saucer bullets.
    for (let i = this.saucerBullets.length - 1; i >= 0; i--) {
      const b = this.saucerBullets[i];
      gravityAccel(b.pos, tmp);
      b.vel.x += tmp.x * dt;
      b.vel.y += tmp.y * dt;
      b.update(dt, () => {});
      const ds = Math.hypot(b.pos.x - STAR.x, b.pos.y - STAR.y);
      if (ds <= STAR.coreR) b.alive = false;
      if (!b.alive) {
        this.saucerBullets.splice(i, 1);
        continue;
      }
      // Hit ship?
      if (this.ship.alive && !this.ship.isInvuln()) {
        const d = wrappedDistance(b.pos, this.ship.pos);
        if (d.d <= SHIP.radius + 3) {
          this.killShip();
          b.alive = false;
          this.saucerBullets.splice(i, 1);
        }
      }
    }

    // Ship vs rocks / saucer.
    if (this.ship.alive && !this.ship.isInvuln()) {
      for (let j = 0; j < this.rocks.length; j++) {
        const r = this.rocks[j];
        const d = wrappedDistance(this.ship.pos, r.pos);
        if (d.d <= SHIP.radius + r.radius()) {
          this.killShip();
          break;
        }
      }
      if (this.ship.alive && this.saucer) {
        const d = wrappedDistance(this.ship.pos, this.saucer.pos);
        if (d.d <= SHIP.radius + this.saucer.radius()) {
          this.killShip();
        }
      }
    }

    // Ship vs star core: slide along.
    if (this.ship.alive) {
      const dx = this.ship.pos.x - STAR.x;
      const dy = this.ship.pos.y - STAR.y;
      const d = Math.hypot(dx, dy);
      const minD = STAR.coreR + SHIP.radius;
      if (d < minD && d > 1e-6) {
        const nx = dx / d;
        const ny = dy / d;
        this.ship.pos.x = STAR.x + nx * minD;
        this.ship.pos.y = STAR.y + ny * minD;
        // Remove inward component.
        const vDotN = this.ship.vel.x * nx + this.ship.vel.y * ny;
        if (vDotN < 0) {
          this.ship.vel.x -= nx * vDotN;
          this.ship.vel.y -= ny * vDotN;
        }
      }
    }

    // Wave banner.
    if (this.waveTimer > 0) this.waveTimer = Math.max(0, this.waveTimer - dt);

    // Wave cleared?
    if (this.rocks.length === 0 && this.waveTimer <= 0) {
      this.spawnNextWave();
      audio.wave();
    }

    // Extra life message.
    if (this.extraLifeMsg > 0) this.extraLifeMsg = Math.max(0, this.extraLifeMsg - dt);
  }

  private updateBackground(dt: number): void {
    for (const r of this.bgRocks) {
      r.rot += r.spin * dt;
      r.pos.x = (r.pos.x + r.vx * dt + FIELD_W) % FIELD_W;
      r.pos.y = (r.pos.y + r.vy * dt + FIELD_H) % FIELD_H;
    }
  }

  // ---------- Combat helpers ----------

  private tryFire(): void {
    if (!this.ship.alive) return;
    if (this.bullets.length >= BULLET.maxAlive) return;
    if (!this.ship.tryFire()) return;
    const nose = this.muzzlePos();
    const dir = this.facingDir();
    const v = {
      x: this.ship.vel.x + dir.x * BULLET.muzzleSpeed,
      y: this.ship.vel.y + dir.y * BULLET.muzzleSpeed,
    };
    this.bullets.push(new Bullet(nose, v));
    audio.fire();
  }

  private muzzlePos(): Vec2 {
    const dir = this.facingDir();
    return {
      x: this.ship.pos.x + dir.x * (SHIP.length / 2 + 2),
      y: this.ship.pos.y + dir.y * (SHIP.length / 2 + 2),
    };
  }

  private facingDir(): Vec2 {
    const a = this.ship.facing * DEG;
    return { x: Math.cos(a), y: Math.sin(a) };
  }

  private handleRockHit(rock: Rock, bulletVel: Vec2): void {
    if (rock.hit()) {
      // Destroyed.
      this.addScore(ROCK_SCORE_FOR[rock.size]);
      audio.rockBreak();
      // Split.
      if (rock.size !== "small") {
        const next: RockSize = rock.size === "large" ? "medium" : "small";
        for (const sign of [1, -1] as const) {
          const v = splitVelocities(bulletVel, rock.vel, sign);
          const frag = new Rock(next, rock.pos, v, this.rng);
          this.rocks.push(frag);
        }
      }
    } else {
      // Not yet destroyed (mode with health) — still consume bullet, play sound.
      audio.rockBreak();
    }
  }

  private killSaucer(): void {
    this.addScore(SCORING.saucerScore);
    audio.saucerDie();
    this.saucer = null;
  }

  private killShip(): void {
    if (!this.ship.alive) return;
    if (this.ship.isInvuln()) return;
    this.ship.alive = false;
    audio.shipDie();
    this.lives -= 1;
    if (this.lives <= 0) {
      this.gameOver();
    } else {
      // Schedule respawn after a brief delay.
      this.respawnTimer = 1.2;
    }
  }
  respawnTimer = 0;

  // Called from the loop for respawn.
  maybeRespawn(dt: number): void {
    if (this.state !== "playing") return;
    if (this.ship.alive) return;
    if (this.lives <= 0) return;
    if (this.respawnTimer > 0) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.ship.respawn();
      }
    } else {
      this.ship.respawn();
    }
  }

  private addScore(pts: number): void {
    const before = this.score;
    this.score += pts;
    if (Math.floor(before / SCORING.extraLifeEvery) < Math.floor(this.score / SCORING.extraLifeEvery)) {
      this.lives += 1;
      this.extraLifeMsg = 1.8;
      audio.extraLife();
    }
  }

  // ---------- Drawing ----------

  draw(t: number): void {
    const ctx = this.ctx;
    // Clear with field color (letterbox is body bg).
    ctx.fillStyle = COLORS.fieldBg;
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);

    // Star (always visible).
    drawStar(ctx, t);

    if (this.state === "title" || this.state === "howto" || this.state === "gameover") {
      this.drawBackgroundRocks(ctx, 0.45);
      this.drawShipSneak(ctx, t, 0.55);
      if (this.state === "title") this.drawTitle(ctx, t);
      else if (this.state === "howto") this.drawHowto(ctx, t);
      else this.drawGameOver(ctx, t);
      return;
    }

    // Playing / paused.
    // Bullets under rocks? Either order reads; we draw ship on top of rocks.
    for (const b of this.bullets) b.draw(ctx);
    for (const sb of this.saucerBullets) sb.draw(ctx);
    for (const r of this.rocks) r.draw(ctx);
    if (this.saucer) this.saucer.draw(ctx);

    const thrusting = this.ship.alive && this.input.isDown("thrust");
    this.ship.draw(ctx, thrusting, t);

    // HUD.
    drawScore(ctx, this.score);
    drawLives(ctx, Math.max(0, this.lives - 1));
    drawWaveBanner(ctx, this.wave, this.waveTimer);
    drawExtraLife(ctx, this.extraLifeMsg);

    if (this.state === "paused") this.drawPause(ctx, t);
  }

  // Background rocks for the menu screens — drawn in field coordinates.
  private drawBackgroundRocks(ctx: CanvasRenderingContext2D, alpha: number): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    for (const r of this.bgRocks) {
      ctx.save();
      ctx.translate(r.pos.x, r.pos.y);
      ctx.rotate(r.rot);
      ctx.strokeStyle = COLORS.rock;
      ctx.lineWidth = 1.5;
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (let i = 0; i < r.verts.length; i++) {
        const v = r.verts[i];
        if (i === 0) ctx.moveTo(v.x * r.r, v.y * r.r);
        else ctx.lineTo(v.x * r.r, v.y * r.r);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawShipSneak(ctx: CanvasRenderingContext2D, t: number, alpha: number): void {
    if (this.ship.alive) return; // don't double-draw
    ctx.save();
    ctx.globalAlpha = alpha;
    const s = new Ship();
    s.respawn();
    s.invuln = 0;
    s.draw(ctx, false, t);
    ctx.restore();
  }

  // ---------- UI overlays ----------

  drawTitle(ctx: CanvasRenderingContext2D, t: number): void {
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const cx = FIELD_W / 2;
    const titleY = FIELD_H / 2 - 110;

    // Main title with neon glow.
    ctx.font = '700 120px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    ctx.shadowColor = COLORS.ship;
    ctx.shadowBlur = 40;
    ctx.fillStyle = COLORS.ship;
    ctx.fillText("SHATTER", cx, titleY);
    // Inner highlight.
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#dffbff";
    ctx.globalAlpha = 0.85;
    ctx.fillText("SHATTER", cx, titleY);
    ctx.globalAlpha = 1;

    // Tagline below the title.
    ctx.font = '500 16px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    ctx.shadowColor = COLORS.textMute;
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.textMute;
    ctx.fillText("G R A V I T Y   W E L L   S H O O T E R", cx, titleY + 70);
    ctx.restore();

    // Menu items.
    const items = ["PLAY", "HOW TO PLAY"];
    const yStart = FIELD_H / 2 + 60;
    const rowH = 56;
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < items.length; i++) {
      const y = yStart + i * rowH;
      const sel = i === this.sel;
      ctx.font = `700 32px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
      if (sel) {
        ctx.shadowColor = COLORS.ship;
        ctx.shadowBlur = 16;
        ctx.fillStyle = COLORS.text;
        ctx.fillText("▶", cx - 130, y);
        ctx.fillText("◀", cx + 130, y);
      } else {
        ctx.shadowBlur = 0;
        ctx.fillStyle = COLORS.textMute;
      }
      ctx.fillText(items[i], cx, y);
    }
    ctx.restore();

    // Bottom hints.
    ctx.save();
    ctx.font = '500 14px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = COLORS.textFaint;
    const hy = FIELD_H - 30;
    const leftHint = "▲ ▼ MOVE";
    const rightHint = "ENTER SELECT";
    ctx.fillText(leftHint, cx - 80, hy);
    ctx.fillText(rightHint, cx + 100, hy);
    // Triangle glyphs above the words.
    ctx.fillStyle = COLORS.textMute;
    ctx.fillText("▲", cx - 122, hy);
    ctx.fillText("▼", cx - 92, hy);
    ctx.restore();
  }

  drawHowto(ctx: CanvasRenderingContext2D, _t: number): void {
    ctx.save();
    // Panel.
    const pw = 720;
    const ph = 460;
    const px = (FIELD_W - pw) / 2;
    const py = (FIELD_H - ph) / 2;
    ctx.fillStyle = COLORS.panel;
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.lineWidth = 1.5;
    roundRect(ctx, px, py, pw, ph, 18);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const cx = FIELD_W / 2;

    ctx.font = '500 16px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    ctx.fillStyle = COLORS.textMute;
    ctx.fillText("S H A T T E R", cx, py + 50);

    ctx.font = '700 44px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    ctx.shadowColor = COLORS.ship;
    ctx.shadowBlur = 18;
    ctx.fillStyle = COLORS.text;
    ctx.fillText("HOW TO PLAY", cx, py + 90);
    ctx.shadowBlur = 0;

    ctx.font = '500 18px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    ctx.fillStyle = COLORS.text;
    const lines = [
      "PILOT A SMALL SHIP ADRIFT IN A FIELD OF ROCKS.",
      "TURN  ←  →    THRUST  ↑    FIRE  SPACE    PAUSE  ESC",
      "THE STAR AT THE CENTER BENDS EVERY BULLET AND EVERY ROCK.",
      "BIG ROCKS SPLIT INTO TWO; CLEAR THE FIELD FOR THE NEXT WAVE.",
      "SMALLER ROCKS AND THE SAUCER SCORE MORE.",
      "EXTRA LIFE EVERY 10,000 POINTS.",
    ];
    let y = py + 150;
    for (const line of lines) {
      ctx.fillText(line, cx, y);
      y += 32;
    }

    // Back hint.
    ctx.font = '500 14px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    ctx.fillStyle = COLORS.textFaint;
    ctx.fillText("ESC  BACK", cx, py + ph - 30);

    ctx.restore();
  }

  drawPause(ctx: CanvasRenderingContext2D, _t: number): void {
    ctx.save();
    // Dim the field.
    ctx.fillStyle = "rgba(6, 9, 16, 0.72)";
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);

    // Panel.
    const pw = 560;
    const ph = 360;
    const px = (FIELD_W - pw) / 2;
    const py = (FIELD_H - ph) / 2;
    ctx.fillStyle = COLORS.panel;
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.lineWidth = 1.5;
    roundRect(ctx, px, py, pw, ph, 18);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const cx = FIELD_W / 2;

    ctx.font = '700 56px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    ctx.shadowColor = COLORS.ship;
    ctx.shadowBlur = 20;
    ctx.fillStyle = COLORS.text;
    ctx.fillText("PAUSED", cx, py + 90);
    ctx.shadowBlur = 0;

    const items = ["RESUME", "RESTART", "QUIT TO MENU"];
    let y = py + 170;
    for (let i = 0; i < items.length; i++) {
      const sel = i === this.sel;
      ctx.font = `700 28px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
      if (sel) {
        ctx.shadowColor = COLORS.ship;
        ctx.shadowBlur = 14;
        ctx.fillStyle = COLORS.text;
        ctx.fillText("▶", cx - 120, y);
        ctx.fillText("◀", cx + 120, y);
      } else {
        ctx.shadowBlur = 0;
        ctx.fillStyle = COLORS.textMute;
      }
      ctx.fillText(items[i], cx, y);
      y += 44;
    }

    ctx.font = '500 13px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    ctx.fillStyle = COLORS.textFaint;
    ctx.fillText("ESC  BACK    ENTER  SELECT", cx, py + ph - 30);
    ctx.restore();
  }

  drawGameOver(ctx: CanvasRenderingContext2D, _t: number): void {
    ctx.save();
    // Dim the field.
    ctx.fillStyle = "rgba(6, 9, 16, 0.78)";
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);

    // Panel.
    const pw = 640;
    const ph = 440;
    const px = (FIELD_W - pw) / 2;
    const py = (FIELD_H - ph) / 2;
    ctx.fillStyle = COLORS.panel;
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.lineWidth = 1.5;
    roundRect(ctx, px, py, pw, ph, 18);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const cx = FIELD_W / 2;

    ctx.font = '500 16px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.textMute;
    ctx.fillText("S H A T T E R", cx, py + 60);

    ctx.font = '700 64px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    ctx.shadowColor = COLORS.ship;
    ctx.shadowBlur = 24;
    ctx.fillStyle = COLORS.text;
    ctx.fillText("GAME OVER", cx, py + 120);
    ctx.shadowBlur = 0;

    ctx.font = '700 44px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    ctx.fillStyle = COLORS.text;
    ctx.fillText("SCORE " + String(this.score).padStart(6, "0"), cx, py + 200);

    ctx.font = '500 18px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    ctx.fillStyle = COLORS.textMute;
    ctx.fillText("WAVE  " + this.wave, cx, py + 240);

    const items = ["PLAY AGAIN", "MENU"];
    let y = py + 300;
    for (let i = 0; i < items.length; i++) {
      const sel = i === this.sel;
      ctx.font = `700 28px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
      if (sel) {
        ctx.shadowColor = COLORS.ship;
        ctx.shadowBlur = 14;
        ctx.fillStyle = COLORS.text;
        ctx.fillText("▶", cx - 140, y);
        ctx.fillText("◀", cx + 140, y);
      } else {
        ctx.shadowBlur = 0;
        ctx.fillStyle = COLORS.textMute;
      }
      ctx.fillText(items[i], cx, y);
      y += 44;
    }

    ctx.restore();
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

const ROCK_SCORE_FOR: Record<RockSize, number> = {
  large: 20,
  medium: 50,
  small: 100,
};
