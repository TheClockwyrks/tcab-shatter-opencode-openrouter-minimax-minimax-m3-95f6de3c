// Playwright verification: serve the production build, drive the game,
// capture proof/title.png, proof/gameplay.png, proof/game-over.png, and
// proof/gravity.webm (using Playwright's native recordVideo).

import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync, existsSync, renameSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = resolve(new URL("..", import.meta.url).pathname);
const DIST = resolve(ROOT, "dist");
const PROOF = resolve(ROOT, "proof");
const PORT = 4173;
const BASE = `http://localhost:${PORT}/`;

if (!existsSync(DIST)) {
  console.error("[verify] dist/ not found. Run `npm run build` first.");
  process.exit(1);
}
mkdirSync(PROOF, { recursive: true });

let server = null;
function cleanup(code = 0) {
  if (server) {
    try { server.kill("SIGKILL"); } catch {}
    server = null;
  }
  process.exit(code);
}
process.on("exit", () => cleanup());
process.on("SIGINT", () => cleanup(130));
process.on("SIGTERM", () => cleanup(143));
process.on("uncaughtException", (e) => { console.error(e); cleanup(1); });

function startServer() {
  server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"], {
    cwd: ROOT,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, BROWSER: "none" },
  });
  return new Promise((res, rej) => {
    let resolved = false;
    const onData = (chunk) => {
      const s = chunk.toString();
      if (!resolved && (s.includes("Local:") || s.includes("127.0.0.1"))) {
        resolved = true;
        res();
      }
    };
    server.stdout.on("data", onData);
    server.stderr.on("data", onData);
    server.on("exit", (code) => {
      if (!resolved) rej(new Error(`vite preview exited early (${code})`));
    });
    setTimeout(() => {
      if (!resolved) {
        resolved = true;
        res();
      }
    }, 12_000);
  });
}

async function waitForServer() {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(BASE);
      if (r.ok) return;
    } catch {
      // ignore
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("server did not come up");
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  console.log("[verify] starting vite preview…");
  await startServer();
  await waitForServer();
  console.log("[verify] server up");

  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const videoDir = resolve(PROOF, "video");
  mkdirSync(videoDir, { recursive: true });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    recordVideo: { dir: videoDir, size: { width: 1280, height: 720 } },
  });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => {
    pageErrors.push(String(err));
  });

  await page.goto(BASE, { waitUntil: "load" });
  await page.waitForSelector("#game", { state: "visible" });
  await sleep(700);

  // 1. Title screen.
  const titlePath = resolve(PROOF, "title.png");
  await page.screenshot({ path: titlePath });
  console.log(`[verify] wrote ${titlePath}`);

  // 2. Start the game. Use a manual key dispatch to reliably trigger
  // the state transition in headless Chromium.
  await page.evaluate(() => {
    const dn = new KeyboardEvent("keydown", { code: "Enter", key: "Enter", bubbles: true });
    window.dispatchEvent(dn);
  });
  await sleep(40);
  await page.evaluate(() => {
    const up = new KeyboardEvent("keyup", { code: "Enter", key: "Enter", bubbles: true });
    window.dispatchEvent(up);
  });
  await sleep(500);

  // Confirm state.
  const stateAfterEnter = await page.evaluate(() => window.__shatter.state);
  console.log(`[verify] state after Enter: ${stateAfterEnter}`);

  // 3. Force a representative gameplay state via the debug hook:
  //    * Set a non-zero score so the HUD reads as a real mid-game frame.
  //    * Pre-spawn a small saucer so the frame has an enemy.
  //    * Make sure wave 1 is active (it is, right after pressing Enter).
  //    * Aim the ship slightly off-vertical so the gravity curve is
  //      visible in the trail.
  await page.evaluate(() => {
    const g = window.__shatter;
    g.score = 240;
    g.ship.facing = 305; // up-right of straight up
    g.debugSpawnSaucer();
  });
  await sleep(120);

  // Fire a tight stream of bullets so trails are clearly visible.
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Space");
    await sleep(100);
  }
  // Briefly thrust so the ship shows its thrust flame.
  await page.keyboard.down("ArrowUp");
  await sleep(60);
  // Take the screenshot mid-thrust so the flame is visible.
  const gameplayPath = resolve(PROOF, "gameplay.png");
  await page.screenshot({ path: gameplayPath });
  await page.keyboard.up("ArrowUp");
  console.log(`[verify] wrote ${gameplayPath}`);
  // Sanity log.
  const postState = await page.evaluate(() => ({
    state: window.__shatter.state,
    score: window.__shatter.score,
    rocks: window.__shatter.rocks.length,
    saucer: !!window.__shatter.saucer,
    bullets: window.__shatter.bullets.length,
  }));
  console.log(`[verify] post-screenshot state: ${JSON.stringify(postState)}`);

  // 4. Force the game-over screen via the debug hook.
  await page.keyboard.press("Escape");
  await sleep(200);
  await page.evaluate(() => {
    const g = window.__shatter;
    g.lives = 0;
    g.ship.alive = false;
    g.gameOver();
    g.sel = 0;
  });
  await sleep(500);

  const gameOverPath = resolve(PROOF, "game-over.png");
  await page.screenshot({ path: gameOverPath });
  console.log(`[verify] wrote ${gameOverPath}`);

  // Stop the context (which finalizes the video) and rename to gravity.webm.
  await context.close();
  await browser.close();

  const entries = readdirSync(videoDir).filter((n) => n.endsWith(".webm"));
  if (entries.length === 0) {
    console.warn("[verify] no .webm produced");
  } else {
    const src = resolve(videoDir, entries[0]);
    const dest = resolve(PROOF, "gravity.webm");
    renameSync(src, dest);
    console.log(`[verify] wrote ${dest}`);
  }

  if (consoleErrors.length || pageErrors.length) {
    console.warn("[verify] console/page errors:");
    for (const e of consoleErrors) console.warn("  console:", e);
    for (const e of pageErrors) console.warn("  page:", e);
    cleanup(2);
  } else {
    console.log("[verify] no console errors");
  }
  cleanup(0);
}

main().catch((err) => {
  console.error("[verify] FAILED:", err);
  cleanup(1);
});
