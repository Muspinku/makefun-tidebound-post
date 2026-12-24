// Keyboard + mouse, translated into game intentions. No game rules here.
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, down: false, clicked: false };

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", "tab", " "].includes(key)) event.preventDefault();
    if (!keys.has(key)) pressed.add(key);
    keys.add(key);
  });
  window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener("blur", () => keys.clear());

  canvas.addEventListener("pointermove", (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener("pointerdown", (event) => {
    mouse.down = true; mouse.clicked = true;
    const rect = canvas.getBoundingClientRect();
    mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
  window.addEventListener("pointerup", () => { mouse.down = false; });

  return {
    keys, mouse,
    // Touch / mouse steering: hold and drag away from screen centre to move.
    pointerAxis() {
      if (!mouse.down) return { x: 0, y: 0, active: false };
      const dx = mouse.x - 640, dy = mouse.y - 360;
      const length = Math.hypot(dx, dy);
      if (length < 46) return { x: 0, y: 0, active: false };
      return { x: dx / length, y: dy / length, active: true };
    },
    axis() {
      let x = 0, y = 0;
      if (keys.has("a") || keys.has("arrowleft")) x -= 1;
      if (keys.has("d") || keys.has("arrowright")) x += 1;
      if (keys.has("w") || keys.has("arrowup")) y -= 1;
      if (keys.has("s") || keys.has("arrowdown")) y += 1;
      const length = Math.hypot(x, y) || 1;
      return { x: x / length, y: y / length, active: x !== 0 || y !== 0 };
    },
    sprinting() { return keys.has("shift"); },
    wasPressed(key) { return pressed.has(key); },
    endFrame() { pressed.clear(); mouse.clicked = false; },
  };
}
