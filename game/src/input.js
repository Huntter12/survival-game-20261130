// Keyboard and mouse input, read once per frame. Keys are tracked by code so the
// layout stays WASD on any keyboard; clicks arrive as world-space targets.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CRAFT = 4;
export const ACTION_DASH = 8;
export const ACTION_INTERACT = 16;
export const ACTION_MUTE = 32;

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  Space: ACTION_CONFIRM | ACTION_DASH,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyC: ACTION_CRAFT,
  KeyE: ACTION_INTERACT,
  KeyM: ACTION_MUTE,
};

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let click = null;
  let mouse = { x: 0, y: 0 };

  function onKeyDown(event) {
    if (event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    actions |= KEY_ACTIONS[event.code] ?? 0;
    if (event.code.startsWith('Digit')) {
      const n = Number(event.code.slice(5));
      if (n >= 1 && n <= 9) actions |= 1 << (8 + n);
    }
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top, button: event.button };
    onMouseMove(event);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** Movement vector from WASD/arrows, normalised, in screen space. */
    direction() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        x *= Math.SQRT1_2;
        y *= Math.SQRT1_2;
      }
      return { x, y };
    },
    mouse() {
      return mouse;
    },
    /** One-shot actions since the last read; edge-triggered keys and number keys. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The latest click since the last read, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    /** Hotbar number pressed this frame (1-9), or 0. */
    takeNumber(actionsValue) {
      for (let n = 1; n <= 9; n += 1) {
        if (actionsValue & (1 << (8 + n))) return n;
      }
      return 0;
    },
    held(code) {
      return keys.has(code);
    },
  };
}
