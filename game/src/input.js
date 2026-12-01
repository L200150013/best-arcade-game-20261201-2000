// Keyboard and mouse, read as one control per frame. Held keys give a steering
// direction and the mouse gives an aim point; one-shot presses (start, restart,
// pause) are queued as bit flags and taken once by the loop, so a press between
// two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const MOVE_KEYS = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
};
const CONFIRM_KEYS = new Set(['Space', 'Enter', 'KeyR']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  const held = new Set();
  let actions = 0;
  let mouseX = null;
  let mouseY = null;
  let mouseHeld = false;
  let spaceHeld = false;

  window.addEventListener('keydown', (event) => {
    if (event.code in MOVE_KEYS) {
      held.add(event.code);
    } else if (CONFIRM_KEYS.has(event.code)) {
      if (event.code === 'Space') spaceHeld = true;
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else {
      return;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    if (event.code === 'Space') spaceHeld = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.clear();
    mouseHeld = false;
    spaceHeld = false;
  });
  target.addEventListener('pointermove', (event) => {
    const box = target.getBoundingClientRect();
    mouseX = event.clientX - box.left;
    mouseY = event.clientY - box.top;
  });
  target.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const box = target.getBoundingClientRect();
    mouseX = event.clientX - box.left;
    mouseY = event.clientY - box.top;
    mouseHeld = true;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', () => {
    mouseHeld = false;
  });

  return {
    /** Steering from the held keys: each component -1, 0 or 1. */
    move() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const [dx, dy] = MOVE_KEYS[code];
        x += dx;
        y += dy;
      }
      return { x, y };
    },
    /** The mouse position in canvas pixels, or null before the mouse has moved. */
    pointer() {
      if (mouseX === null) return null;
      return { x: mouseX, y: mouseY };
    },
    /** True while the mouse button or Space is held: the lantern keeps firing. */
    firing() {
      return mouseHeld || spaceHeld;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
