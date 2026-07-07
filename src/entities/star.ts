import { STAR, COLORS } from "../engine/config";

export function drawStar(ctx: CanvasRenderingContext2D, t: number): void {
  const { x, y, coreR, haloR } = STAR;

  // Soft halo: large radial gradient that fades out to nothing.
  const haloGrad = ctx.createRadialGradient(x, y, coreR * 0.4, x, y, haloR);
  haloGrad.addColorStop(0, "rgba(255, 123, 61, 0.55)");
  haloGrad.addColorStop(0.4, "rgba(255, 123, 61, 0.18)");
  haloGrad.addColorStop(1, "rgba(255, 123, 61, 0)");
  ctx.fillStyle = haloGrad;
  ctx.beginPath();
  ctx.arc(x, y, haloR, 0, Math.PI * 2);
  ctx.fill();

  // Outer warm glow ring.
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const ringGrad = ctx.createRadialGradient(x, y, coreR, x, y, coreR * 2.6);
  ringGrad.addColorStop(0, "rgba(255, 210, 122, 0.55)");
  ringGrad.addColorStop(1, "rgba(255, 123, 61, 0)");
  ctx.fillStyle = ringGrad;
  ctx.beginPath();
  ctx.arc(x, y, coreR * 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Core. A bright disc with a soft edge and a tiny pulse.
  const pulse = 0.85 + 0.15 * Math.sin(t * 2.4);
  ctx.save();
  ctx.shadowColor = COLORS.starHalo;
  ctx.shadowBlur = 26 * pulse;
  ctx.fillStyle = COLORS.starCore;
  ctx.beginPath();
  ctx.arc(x, y, coreR * (0.92 + 0.08 * pulse), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Hot center.
  ctx.fillStyle = "rgba(255, 250, 220, 0.9)";
  ctx.beginPath();
  ctx.arc(x, y, coreR * 0.45, 0, Math.PI * 2);
  ctx.fill();
}
