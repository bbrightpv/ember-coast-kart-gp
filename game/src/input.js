// Input: keyboard (arrows/WASD, Shift or Space to drift, E or Enter for
// the item), mouse steering while held, and on-screen touch pedals.
// The game reads one plain state object; this file owns the listeners.

export const input = {
  left: false,
  right: false,
  up: false,
  down: false,
  drift: false,
  itemPressed: false,
  startPressed: false,
  mutePressed: false,
  pausePressed: false,
  mouseSteer: 0,
};

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ShiftLeft: 'drift', ShiftRight: 'drift', Space: 'drift',
};

export function initInput(canvas, onFirstGesture) {
  let gestured = false;
  const gesture = () => {
    if (!gestured) { gestured = true; onFirstGesture(); }
  };

  window.addEventListener('keydown', (event) => {
    gesture();
    const action = KEYMAP[event.code];
    if (action) {
      input[action] = true;
      event.preventDefault();
    }
    if (event.code === 'KeyE' || event.code === 'Enter') input.itemPressed = true;
    if (event.code === 'Enter') input.startPressed = true;
    if (event.code === 'KeyM') input.mutePressed = true;
    if (event.code === 'KeyP' || event.code === 'Escape') input.pausePressed = true;
  });
  window.addEventListener('keyup', (event) => {
    const action = KEYMAP[event.code];
    if (action) input[action] = false;
  });

  // Mouse: hold and move left/right of centre to steer; click uses item.
  let mouseDown = false;
  canvas.addEventListener('pointerdown', (event) => {
    gesture();
    if (event.pointerType === 'mouse') {
      mouseDown = true;
      updateMouseSteer(event, canvas);
    }
  });
  canvas.addEventListener('pointermove', (event) => {
    if (mouseDown && event.pointerType === 'mouse') updateMouseSteer(event, canvas);
  });
  window.addEventListener('pointerup', (event) => {
    if (event.pointerType === 'mouse') {
      if (mouseDown && Math.abs(input.mouseSteer) < 0.12) input.itemPressed = true;
      mouseDown = false;
      input.mouseSteer = 0;
    }
  });

  bindTouchButtons(gesture);
}

function updateMouseSteer(event, canvas) {
  const rect = canvas.getBoundingClientRect();
  const x01 = (event.clientX - rect.left) / rect.width;
  input.mouseSteer = Math.max(-1, Math.min(1, (x01 - 0.5) * 2.4));
}

// Touch pedals are plain buttons in index.html with data-action names.
function bindTouchButtons(gesture) {
  const buttons = document.querySelectorAll('[data-action]');
  buttons.forEach((button) => {
    const action = button.getAttribute('data-action');
    const press = (event) => {
      event.preventDefault();
      gesture();
      if (action === 'item') input.itemPressed = true;
      else if (action === 'start') input.startPressed = true;
      else input[action] = true;
      button.classList.add('held');
    };
    const release = (event) => {
      event.preventDefault();
      if (input[action] !== undefined && action !== 'item' && action !== 'start') {
        input[action] = false;
      }
      button.classList.remove('held');
    };
    button.addEventListener('pointerdown', press);
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('pointerleave', release);
  });
}

// Merge keyboard and mouse steering into the shape karts.js expects.
export function drivingInput() {
  return {
    left: input.left || input.mouseSteer < -0.18,
    right: input.right || input.mouseSteer > 0.18,
    up: input.up,
    down: input.down,
    drift: input.drift,
  };
}

export function consumePresses() {
  const presses = {
    item: input.itemPressed,
    start: input.startPressed,
    mute: input.mutePressed,
    pause: input.pausePressed,
  };
  input.itemPressed = false;
  input.startPressed = false;
  input.mutePressed = false;
  input.pausePressed = false;
  return presses;
}
