// Keyboard input for two players on one keyboard. Each player's controls are read as a plain
// snapshot — directions held, and attack buttons as "pressed this step" edges — so the fighter
// code never touches the DOM. A special move is a chord: light and heavy pressed together.
// Because two physical presses never land in the very same step, a lone attack press is held
// for a few steps (the chord window): if the other button arrives in time the press becomes a
// special, otherwise it fires as the single attack it was. That tiny buffer is what makes the
// chord come out when the player means it, every time.

const CHORD_WINDOW_STEPS = 4; // steps a lone attack press waits for its chord partner
const GAME_CODES = new Set([
  'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF', 'KeyG',
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyK', 'KeyL',
  'KeyP', 'Enter', 'Space',
]);

export class Keyboard {
  constructor() {
    this.held = new Set();
    this.pressedEdges = new Set(); // codes that went down since the last snapshot
    this.pausePressed = false;
    this.confirmPressed = false;
    window.addEventListener('keydown', (event) => this.onKeyDown(event));
    window.addEventListener('keyup', (event) => this.onKeyUp(event));
    window.addEventListener('blur', () => this.held.clear());
  }

  onKeyDown(event) {
    if (GAME_CODES.has(event.code)) event.preventDefault();
    if (event.repeat) return;
    this.held.add(event.code);
    this.pressedEdges.add(event.code);
    if (event.code === 'KeyP' || event.code === 'Escape') this.pausePressed = true;
    if (event.code === 'Enter' || event.code === 'Space') this.confirmPressed = true;
  }

  onKeyUp(event) {
    this.held.delete(event.code);
  }

  /** Consume the pause edge: true once per physical press. */
  takePause() {
    const was = this.pausePressed;
    this.pausePressed = false;
    return was;
  }

  /** Consume the confirm edge (Enter / Space): true once per physical press. */
  takeConfirm() {
    const was = this.confirmPressed;
    this.confirmPressed = false;
    return was;
  }

  /** Called once per simulation step, after both players' snapshots have been taken. */
  endStep() {
    this.pressedEdges.clear();
  }
}

/**
 * One player's controls, bound to a key map. `snapshot(facing)` turns raw keys into the
 * fighter's own frame of reference: toward/away are relative to the opponent, because block is
 * "hold away" and the special chord reads the same from either side of the stage.
 */
export class PlayerControls {
  constructor(keyboard, keyMap) {
    this.keyboard = keyboard;
    this.keyMap = keyMap;
    this.stepCount = 0;
    this.pending = null; // { kind, at } — a lone attack press waiting out the chord window
    this.chordLatched = false; // a chord already fired for the current two-button hold
  }

  snapshot(facing) {
    const held = this.keyboard.held;
    const edges = this.keyboard.pressedEdges;
    const keys = this.keyMap;
    this.stepCount += 1;
    let lightPressed = false;
    let heavyPressed = false;
    let specialPressed = false;

    const lightEdge = edges.has(keys.light);
    const heavyEdge = edges.has(keys.heavy);
    const bothHeld = held.has(keys.light) && held.has(keys.heavy);
    if (!bothHeld) this.chordLatched = false;

    if ((lightEdge || heavyEdge) && bothHeld && !this.chordLatched) {
      // Both buttons down together: the chord, fired at once.
      specialPressed = true;
      this.chordLatched = true;
      this.pending = null;
    } else if (lightEdge || heavyEdge) {
      const kind = lightEdge ? 'light' : 'heavy';
      if (this.pending !== null && this.pending.kind !== kind
        && this.stepCount - this.pending.at <= CHORD_WINDOW_STEPS) {
        // The partner button arrived inside the window, tapped too fast to overlap: a chord.
        specialPressed = true;
        this.chordLatched = true;
        this.pending = null;
      } else if (this.pending !== null) {
        // A second press of the same button: fire the new one now, forget the old.
        if (kind === 'light') lightPressed = true;
        else heavyPressed = true;
        this.pending = null;
      } else {
        this.pending = { kind, at: this.stepCount };
      }
    } else if (this.pending !== null && this.stepCount - this.pending.at >= CHORD_WINDOW_STEPS) {
      // No partner came: the lone press fires as itself.
      if (this.pending.kind === 'light') lightPressed = true;
      else heavyPressed = true;
      this.pending = null;
    }

    const toward = facing > 0 ? held.has(keys.right) : held.has(keys.left);
    const away = facing > 0 ? held.has(keys.left) : held.has(keys.right);
    return {
      toward,
      away,
      up: held.has(keys.up),
      down: held.has(keys.down),
      jumpPressed: edges.has(keys.up),
      lightPressed,
      heavyPressed,
      specialPressed,
    };
  }
}

/** A silent control source for staged screenshot scenes: holds whatever pose it was given. */
export function frozenControls(snapshot) {
  const still = { toward: false, away: false, up: false, down: false, jumpPressed: false, lightPressed: false, heavyPressed: false, specialPressed: false, ...snapshot };
  return { snapshot: () => still };
}
