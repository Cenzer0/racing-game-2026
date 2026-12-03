// EMBER CIRCUIT — input. One job: read the keyboard and the mouse and
// hand the game one clean control state per frame, plus edge-triggered
// actions (pause, mute, restart, confirm) and clickable screen buttons.

export function makeInput(canvas) {
  const keys = new Set();
  const state = {
    up: false, down: false, left: false, right: false, handbrake: false,
    paused: false, // edge-triggered, consumed by the race each frame
    mute: false,
    confirm: false,
    restart: false,
    mouseX: 0, mouseY: 0, clicked: false,
    buttons: [], // {x,y,w,h,action} in canvas pixels, rebuilt each frame
  };

  const GAME_KEYS = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ',
    'w', 'a', 's', 'd', 'W', 'A', 'S', 'D',
  ]);

  function press(code) {
    if (code === 'KeyP' || code === 'Escape') state.paused = true;
    else if (code === 'KeyM') state.mute = true;
    else if (code === 'Enter' || code === 'Space') state.confirm = true;
    else if (code === 'KeyR') state.restart = true;
  }

  window.addEventListener('keydown', (e) => {
    if (GAME_KEYS.has(e.key) || e.code === 'Space') e.preventDefault();
    if (!e.repeat) press(e.code);
    keys.add(e.code);
    keys.add(e.key);
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    keys.delete(e.key);
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    state.mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    state.mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;
    state.clicked = true;
  });

  function readControls() {
    const held = (a, b) => keys.has(a) || keys.has(b);
    state.up = held('ArrowUp', 'KeyW');
    state.down = held('ArrowDown', 'KeyS');
    state.left = held('ArrowLeft', 'KeyA');
    state.right = held('ArrowRight', 'KeyD');
    state.handbrake = keys.has('Space');
    return {
      throttle: state.up ? 1 : 0,
      brake: state.down ? 1 : 0,
      steer: (state.left ? -1 : 0) + (state.right ? 1 : 0),
      handbrake: state.handbrake,
    };
  }

  // Buttons registered by the renderer; returns the action clicked, if any.
  function consumeClick() {
    if (!state.clicked) return null;
    state.clicked = false;
    for (const b of state.buttons) {
      if (state.mouseX >= b.x && state.mouseX <= b.x + b.w &&
          state.mouseY >= b.y && state.mouseY <= b.y + b.h) {
        return b.action;
      }
    }
    return null;
  }

  function consumeEdges() {
    const edges = { paused: state.paused, mute: state.mute, confirm: state.confirm, restart: state.restart };
    state.paused = false;
    state.mute = false;
    state.confirm = false;
    state.restart = false;
    return edges;
  }

  function hovered(b) {
    return state.mouseX >= b.x && state.mouseX <= b.x + b.w &&
      state.mouseY >= b.y && state.mouseY <= b.y + b.h;
  }

  return { state, readControls, consumeClick, consumeEdges, hovered };
}
