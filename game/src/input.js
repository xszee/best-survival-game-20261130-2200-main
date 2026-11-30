// Emberwild — keyboard and mouse. One object owns the whole input state;
// the game reads axes and consumes one-shot actions (dodge, interact).

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    axisX: 0,
    axisY: 0,
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    clicked: false, // consumed by the game loop after one frame
    pressed: new Set(), // one-shot keys, consumed by the game loop
    paused: false,
  };

  const updateAxes = () => {
    let x = 0;
    let y = 0;
    if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) x -= 1;
    if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) x += 1;
    if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) y -= 1;
    if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) y += 1;
    input.axisX = x;
    input.axisY = y;
  };

  const onKeyDown = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    input.keys.add(e.code);
    input.pressed.add(e.code);
    updateAxes();
  };
  const onKeyUp = (e) => {
    input.keys.delete(e.code);
    updateAxes();
  };
  const onMouseMove = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - rect.left;
    input.mouseY = e.clientY - rect.top;
  };
  const onMouseDown = (e) => {
    onMouseMove(e);
    input.mouseDown = true;
    input.clicked = true;
  };
  const onMouseUp = () => {
    input.mouseDown = false;
  };
  const onBlur = () => {
    input.keys.clear();
    input.mouseDown = false;
    updateAxes();
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', onBlur);

  // One-shot actions, by name. Each call consumes the press.
  input.consume = (name) => {
    const map = {
      dodge: ['Space'],
      interact: ['KeyE'],
      craft: ['KeyC'],
      use: ['KeyQ'],
      cook: ['KeyF'],
      restart: ['KeyR'],
      mute: ['KeyM'],
    };
    const codes = map[name] ?? [];
    for (const c of codes) {
      if (input.pressed.has(c)) {
        input.pressed.delete(c);
        return true;
      }
    }
    return false;
  };
  input.consumeKey = (code) => {
    if (input.pressed.has(code)) {
      input.pressed.delete(code);
      return true;
    }
    return false;
  };
  // Number keys 1..8 select a hotbar slot.
  input.consumeDigit = () => {
    for (let d = 1; d <= 8; d++) {
      if (input.pressed.has(`Digit${d}`)) {
        input.pressed.delete(`Digit${d}`);
        return d - 1;
      }
    }
    return -1;
  };
  // Clear one-shot state at the end of a frame.
  input.endFrame = () => {
    input.pressed.clear();
    input.clicked = false;
  };

  return input;
}
