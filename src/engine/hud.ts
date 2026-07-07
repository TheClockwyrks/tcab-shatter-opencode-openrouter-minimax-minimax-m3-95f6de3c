// HUD: score (top-left), lives row just below, wave banner centered.

import { COLORS, HUD, SHIP } from "./config";

export function drawScore(ctx: CanvasRenderingContext2D, score: number): void {
  ctx.save();
  ctx.font = `700 ${HUD.scorePx}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
  ctx.textBaseline = "top";
  ctx.shadowColor = COLORS.ship;
  ctx.shadowBlur = 12;
  ctx.fillStyle = COLORS.text;
  const text = String(score).padStart(6, "0");
  ctx.fillText(text, HUD.scoreLeft, HUD.scoreTop);
  ctx.restore();
}

export function drawLives(ctx: CanvasRenderingContext2D, lives: number): void {
  ctx.save();
  ctx.translate(HUD.livesX, HUD.livesY);
  for (let i = 0; i < lives; i++) {
    drawSmallShip(ctx, i * (HUD.lifeSize + 8), 0, HUD.lifeSize);
  }
  ctx.restore();
}

function drawSmallShip(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  // Triangle pointing up (270deg).
  ctx.rotate(-Math.PI / 2);
  const L = size * 0.5;
  const W = size * 0.4;
  ctx.shadowColor = COLORS.ship;
  ctx.shadowBlur = 8;
  ctx.strokeStyle = COLORS.ship;
  ctx.lineWidth = 1.6;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(L, 0);
  ctx.lineTo(-L * 0.7, -W);
  ctx.lineTo(-L * 0.4, 0);
  ctx.lineTo(-L * 0.7, W);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

export function drawWaveBanner(ctx: CanvasRenderingContext2D, n: number, t: number): void {
  if (t <= 0) return;
  const total = 1.5;
  // Fade in/out.
  const a = Math.min(1, t / 0.35) * Math.min(1, (total - t) / 0.5);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = '700 56px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = COLORS.ship;
  ctx.shadowBlur = 24;
  ctx.fillStyle = COLORS.text;
  const cx = 640;
  const cy = 360;
  // Subtitle.
  ctx.font = '500 16px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.textMute;
  ctx.fillText("W A V E", cx, cy - 56);
  // Main.
  ctx.font = '700 56px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  ctx.shadowColor = COLORS.ship;
  ctx.shadowBlur = 24;
  ctx.fillStyle = COLORS.text;
  ctx.fillText(String(n), cx, cy + 8);
  ctx.restore();
}

export function drawExtraLife(ctx: CanvasRenderingContext2D, t: number): void {
  if (t <= 0) return;
  const a = Math.min(1, t / 0.3) * Math.min(1, t / 1.5);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = '700 28px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  ctx.textAlign = "center";
  ctx.shadowColor = COLORS.thrust;
  ctx.shadowBlur = 16;
  ctx.fillStyle = COLORS.text;
  ctx.fillText("+1 LIFE", 640, 220);
  ctx.restore();
}

// Imported for the ship glyph above.
void SHIP;
