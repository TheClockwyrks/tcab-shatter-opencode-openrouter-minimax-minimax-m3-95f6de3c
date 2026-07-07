# Shatter

A neon, top-down space-rock shooter for the browser. Pilot a small ship adrift
in a single square of deep space; turn and thrust under pure momentum while
jagged rocks drift and tumble around you. Firing splits a large rock into two
smaller ones, and the smaller ones into smaller ones still, until the last
fragments wink out. Clear the field and a new, denser wave arrives; an enemy
saucer wanders in to hunt you.

Shatter's defining feature is the **gravity well**: a star fixed at the center
of the field pulls on every bullet and every rock. Your ship and the enemy
saucer are powered craft that fly free of the pull, so the star never wrests
the ship out of your hands; instead it **shapes the board**. Shots bend as
they cross the center, so you can curve a bullet around the star to strike a
rock on its far side, and rocks travel on curved, wrapping paths that keep
the whole field churning. The core is solid — the ship slides along it rather
than through it — and any rock the star swallows reappears from the edge of
the field, so the well stirs the board without ever emptying it.

## Getting started

The project is a Node project that builds with Vite. `node_modules/` is
populated for you; if you start fresh, run `npm install` (or `npm ci` against
the committed lockfile).

```sh
# Install dependencies (only needed once, or after pulling changes).
npm install

# Run a local dev server with hot reload.
npm run dev
# → http://localhost:5173/

# Produce the static production build (output goes to dist/).
npm run build

# Serve the built static site locally to confirm it works as deployed.
npm run preview
# → http://localhost:4173/

# Drive the build with Playwright, capturing title, gameplay, game-over
# screenshots and a short gravity clip into proof/.
npm run verify
```

The `dist/` directory is the deployable artifact. It is a static site; serve
it from any static host (GitHub Pages, S3+CloudFront, Netlify, etc.) — the
`index.html` at the root is the entry point and everything else is referenced
relatively.

## Controls

Keyboard only.

| Action            | Key                            |
| ----------------- | ------------------------------ |
| Rotate ship       | `←` / `→`  (or `A` / `D`)      |
| Thrust            | `↑`  (or `W`)                  |
| Fire              | `Space`                        |
| Pause / resume    | `Esc` or `P`                   |
| Menu navigation   | `↑` / `↓`  (or `W` / `S`)      |
| Confirm selection | `Enter` or `Space`             |
| Back              | `Esc`                          |

## Game states

The game is a small state machine:

- **Title / main menu** — `PLAY` and `HOW TO PLAY`. The field's furniture
  (star, rocks, ship) shows dimmed behind the menu.
- **How to play** — a short description of the controls and the gravity /
  splitting / wave mechanics. `Esc` or `Enter` returns to the menu.
- **In game** — the live game: ship, star, rocks, bullets, saucer, and the
  HUD (score and remaining lives).
- **Paused** — `Resume`, `Restart`, `Quit to menu`. The field is visible
  but frozen behind the pause menu.
- **Game over** — shown when the last life is lost. `PLAY AGAIN` and `MENU`,
  with the final score and the wave reached.

## Project layout

```
.
├── index.html              # Entry HTML (mounts the <canvas>)
├── vite.config.ts          # Vite build config
├── tsconfig.json           # TypeScript config
├── package.json            # npm metadata, scripts, devDependencies
├── src/
│   ├── main.ts             # Bootstrap: canvas, input, loop, state handling
│   ├── engine/
│   │   ├── config.ts       # Constants (palette, sizes, speeds, scoring)
│   │   ├── input.ts        # Keyboard handling: held/just-pressed edges
│   │   ├── audio.ts        # Web Audio synth (sounds for fire, hits, etc.)
│   │   ├── physics.ts      # Wrap, distance, gravity acceleration helpers
│   │   ├── random.ts       # Seedable RNG + small angle helpers
│   │   ├── hud.ts          # Score / lives / wave banner
│   │   └── game.ts         # Central game class: state, simulation, drawing
│   └── entities/
│       ├── ship.ts         # The ship: triangle, momentum, thrust, fire
│       ├── rock.ts         # Drifting debris; irregular polygon, gravity
│       ├── bullet.ts       # Player bullets with a short trail
│       ├── saucer.ts       # Enemy saucer: weaving across the field
│       ├── saucerBullet.ts # Saucer's aimed bullets
│       └── star.ts         # Central star with halo and gravity glow
├── scripts/
│   └── verify.mjs          # Playwright verification → proof/ artifacts
├── specs/                  # The design spec (authoritative)
├── reference/              # Reference screenshots of the three screens
└── proof/                  # Verification screenshots + gravity clip
```

## Notes

- The whole field is a fixed `1280 × 720` logical area, scaled uniformly to
  fit the window. At any size, the complete play area is visible at once —
  fitted and centered, letterboxed with the field's background color.
- The field wraps on both axes (a torus): leaving one edge re-enters at the
  opposite edge with the same velocity. Collision is tested against the
  shortest wrapped distance so bodies touching across a wrap seam collide.
- The simulation runs on a fixed 120 Hz timestep decoupled from rendering,
  so behavior is reproducible and the same on every machine.
- Audio is synthesized with the Web Audio API (no audio files). The audio
  context starts suspended; it resumes on the first key press, as browsers
  block autoplay.

## License

Original work. The name, look, and central gravity-well mechanic are Shatter's
own; this game does not reproduce the assets, branding, or design of any
existing game.
