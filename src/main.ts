import { Game } from "./engine/game";
import { Input } from "./engine/input";
import { RNG } from "./engine/random";
import { audio } from "./engine/audio";
import { FIELD_W, FIELD_H, PHYS } from "./engine/config";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d", { alpha: false })!;

// Crisp scaling: snap backing store to a 1:1 device pixel ratio of the
// logical 1280x720 field, then CSS-scale the stage to fit the window.
const stage = document.getElementById("stage") as HTMLElement;

function fitStage(): void {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const aspect = FIELD_W / FIELD_H;
  let w = vw;
  let h = vw / aspect;
  if (h > vh) {
    h = vh;
    w = vh * aspect;
  }
  stage.style.width = `${Math.floor(w)}px`;
  stage.style.height = `${Math.floor(h)}px`;
}
fitStage();
window.addEventListener("resize", fitStage);

const input = new Input();
const rng = new RNG(0xC0FFEE);
const game = new Game(ctx, input, rng);

// Debug hook for the verify script. The game exposes a handle to itself so
// the verification harness can read state and force transitions (e.g. to
// reach the game-over screen without playing for many minutes).
(window as unknown as { __shatter: Game }).__shatter = game;

let last = performance.now() / 1000;
function frame(nowMs: number): void {
  const now = nowMs / 1000;
  let dt = now - last;
  if (dt > 0.1) dt = 0.1; // clamp big stalls
  last = now;

  // Handle menu input on the game level so the state machine is centralized.
  handleInput();

  // Fixed-step simulation.
  game.acc += dt;
  const fixed = PHYS.fixedDt;
  let safety = 8;
  while (game.acc >= fixed && safety-- > 0) {
    game.step(fixed);
    game.maybeRespawn(fixed);
    game.acc -= fixed;
  }
  // Thrust sound throttle.
  if (game.state === "playing" && input.isDown("thrust") && game.ship.alive) {
    if (Math.random() < 0.05) audio.thrustTick();
  }

  // End-of-frame input edge tracking.
  input.endFrame();

  // Draw.
  game.draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function handleInput(): void {
  audio.start(); // browsers gate audio on a gesture; calling start is safe here

  if (game.state === "title") {
    if (input.consumeJustPressed(["menuDown"])) {
      game.sel = (game.sel + 1) % 2;
      audio.uiMove();
    }
    if (input.consumeJustPressed(["menuUp"])) {
      game.sel = (game.sel + 1) % 2; // 2 items, so up == down
      audio.uiMove();
    }
    if (input.consumeJustPressed(["enter", "space"])) {
      audio.uiSelect();
      if (game.sel === 0) game.startGame();
      else game.goToHowto();
    }
    if (input.consumeJustPressed(["pause"])) {
      // No-op on the root menu; harmless.
    }
  } else if (game.state === "howto") {
    if (input.consumeJustPressed(["enter", "space", "pause"])) {
      audio.uiBack();
      game.goToTitle();
    }
  } else if (game.state === "playing") {
    if (input.consumeJustPressed(["pause"])) {
      game.pauseGame();
      game.sel = 0;
    }
  } else if (game.state === "paused") {
    if (input.consumeJustPressed(["menuUp", "menuDown"])) {
      game.sel = (game.sel + 1) % 3;
      audio.uiMove();
    }
    if (input.consumeJustPressed(["enter", "space"])) {
      audio.uiSelect();
      if (game.sel === 0) game.resumeGame();
      else if (game.sel === 1) game.startGame();
      else game.quitToMenu();
    }
    if (input.consumeJustPressed(["pause"])) {
      audio.uiBack();
      game.resumeGame();
    }
  } else if (game.state === "gameover") {
    if (input.consumeJustPressed(["menuUp", "menuDown"])) {
      game.sel = (game.sel + 1) % 2;
      audio.uiMove();
    }
    if (input.consumeJustPressed(["enter", "space"])) {
      audio.uiSelect();
      if (game.sel === 0) game.restartFromGameOver();
      else game.goToTitle();
    }
    if (input.consumeJustPressed(["pause"])) {
      game.goToTitle();
    }
  }
}
