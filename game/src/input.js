// Keyboard and mouse, resolved into one thrust vector the simulation trusts.
// WASD/arrows thrust directly; holding the mouse burns toward the cursor.
export function createInput(canvas, toLogical) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 640, y: 360, down: false, rightDown: false };

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (!keys.has(key)) pressed.add(key);
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => { keys.clear(); mouse.down = false; mouse.rightDown = false; });

  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event.clientX, event.clientY);
    mouse.x = p.x; mouse.y = p.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event.clientX, event.clientY);
    mouse.x = p.x; mouse.y = p.y;
    if (event.button === 2) mouse.rightDown = true;
    else { mouse.down = true; pressed.add('click'); }
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 2) mouse.rightDown = false;
    else mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    mouse,
    /** True once per physical press; reading it consumes the press. */
    consume(name) {
      if (!pressed.has(name)) return false;
      pressed.delete(name);
      return true;
    },
    clearPressed() { pressed.clear(); },
    /** shipScreen: where the ship is drawn, so mouse thrust can aim from it. */
    resolve(shipScreen) {
      let x = 0; let y = 0;
      if (keys.has('a') || keys.has('arrowleft')) x -= 1;
      if (keys.has('d') || keys.has('arrowright')) x += 1;
      if (keys.has('w') || keys.has('arrowup')) y -= 1;
      if (keys.has('s') || keys.has('arrowdown')) y += 1;
      if (x === 0 && y === 0 && mouse.down) {
        const dx = mouse.x - shipScreen.x;
        const dy = mouse.y - shipScreen.y;
        const d = Math.hypot(dx, dy);
        if (d > 26) { x = dx / d; y = dy / d; }
      }
      const mag = Math.hypot(x, y);
      if (mag > 1) { x /= mag; y /= mag; }
      return {
        thrustX: x, thrustY: y,
        boost: keys.has('shift'),
        survey: keys.has('e') || mouse.rightDown,
      };
    },
  };
}
