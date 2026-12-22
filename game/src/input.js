// Keyboard + mouse input. Arrows/WASD drive, Shift drifts, Space fires the
// held item; clicking the start button, item slot or restart also works.
const keys = new Set();
let clickQueue = [];

export function attachInput(canvas, onFirstInput) {
  const wake = () => { if (onFirstInput) onFirstInput(); };
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) keys.add(e.code);
    wake();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    wake();
    const rect = canvas.getBoundingClientRect();
    clickQueue.push({
      x: (e.clientX - rect.left) / rect.width * 1280,
      y: (e.clientY - rect.top) / rect.height * 720,
    });
  });
}

const down = (...codes) => codes.some((c) => keys.has(c));

export function playerControls() {
  return {
    throttle: (down('ArrowUp', 'KeyW') ? 1 : 0) + (down('ArrowDown', 'KeyS') ? -1 : 0),
    steer: (down('ArrowRight', 'KeyD') ? 1 : 0) + (down('ArrowLeft', 'KeyA') ? -1 : 0),
    drift: down('ShiftLeft', 'ShiftRight'),
    item: down('Space', 'KeyE'),
    restart: down('KeyR'),
    start: down('Enter', 'Space'),
    mute: down('KeyM'),
  };
}

export function takeClicks() {
  const clicks = clickQueue;
  clickQueue = [];
  return clicks;
}

export const clickedIn = (click, box) => box
  && click.x >= box.x && click.x <= box.x + box.w
  && click.y >= box.y && click.y <= box.y + box.h;
