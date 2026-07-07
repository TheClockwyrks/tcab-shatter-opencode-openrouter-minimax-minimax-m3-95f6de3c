// Keyboard input. Tracks held keys and "just-pressed" edges for one-shot actions.
// Edges are categorized so a single physical key can serve both menu navigation
// (e.g. ArrowUp) and gameplay actions (e.g. thrust) without conflict — both
// edges are marked "down" when the key is pressed, and the consuming code
// picks the relevant one for its current state.

export type Edge =
  | "menuUp"
  | "menuDown"
  | "menuLeft"
  | "menuRight"
  | "turnLeft"
  | "turnRight"
  | "thrust"
  | "fire"
  | "pause"
  | "enter"
  | "escape"
  | "space";

const KEY_MAP: Record<string, Edge[]> = {
  ArrowUp: ["menuUp", "thrust"],
  KeyW: ["menuUp", "thrust"],
  ArrowDown: ["menuDown"],
  KeyS: ["menuDown"],
  ArrowLeft: ["menuLeft", "turnLeft"],
  KeyA: ["menuLeft", "turnLeft"],
  ArrowRight: ["menuRight", "turnRight"],
  KeyD: ["menuRight", "turnRight"],
  KeyP: ["pause"],
  Escape: ["pause"],
  Enter: ["enter"],
  Space: ["fire", "space"],
};

const SCROLL_BLOCK = new Set([
  "Space",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
]);

export class Input {
  private held = new Set<string>();
  private justPressed = new Set<Edge>();
  private prev = new Set<string>();

  constructor() {
    window.addEventListener("keydown", (e) => this.onDown(e));
    window.addEventListener("keyup", (e) => this.onUp(e));
    window.addEventListener("blur", () => this.held.clear());
  }

  private onDown(e: KeyboardEvent): void {
    if (e.repeat) return;
    if (SCROLL_BLOCK.has(e.code)) e.preventDefault();
    this.held.add(e.code);
  }

  private onUp(e: KeyboardEvent): void {
    this.held.delete(e.code);
  }

  isDown(edge: Edge): boolean {
    const codes = codesFor(edge);
    for (const c of codes) {
      if (this.held.has(c)) return true;
    }
    return false;
  }

  consumeJustPressed(edges: Edge[]): boolean {
    for (const e of edges) if (this.justPressed.has(e)) return true;
    return false;
  }

  endFrame(): void {
    this.justPressed.clear();
    for (const code of Object.keys(KEY_MAP)) {
      if (this.held.has(code) && !this.prev.has(code)) {
        const edges = KEY_MAP[code];
        for (const e of edges) this.justPressed.add(e);
      }
    }
    this.prev = new Set(this.held);
  }
}

function codesFor(edge: Edge): string[] {
  const out: string[] = [];
  for (const [code, edges] of Object.entries(KEY_MAP)) {
    if (edges.includes(edge)) out.push(code);
  }
  return out;
}
