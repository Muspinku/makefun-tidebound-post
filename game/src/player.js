// The courier: weighted movement, sprint stamina, camera that frames distance.
import { MODES, clamp, angleLerp, WORLD } from "./config.js";
import { clampToWorld } from "./world.js";
import { terrainAllowed, terrainSpeedFactor, currentAt, windPush, maxSpeedFor } from "./vehicles.js";

export function createPlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0, angle: -0.6, mode: "foot",
    stamina: 100, walkPhase: 0, moving: false, splashTimer: 0,
  };
}

export function updatePlayer(state, input, dt) {
  const p = state.player;
  const spec = MODES[p.mode];
  const keyboardAxis = input.axis();
  const axis = keyboardAxis.active ? keyboardAxis : input.pointerAxis();
  const sprinting = input.sprinting() && axis.active && p.stamina > 1;
  if (sprinting) p.stamina = clamp(p.stamina - dt * (p.mode === "foot" ? 26 : 15), 0, 100);
  else p.stamina = clamp(p.stamina + dt * 17, 0, 100);

  const terrainFactor = terrainSpeedFactor(p.mode, p.x, p.y, state.tideTime);
  const maxSpeed = maxSpeedFor(p.mode, sprinting, p.stamina, state.upgrades) * terrainFactor;

  if (axis.active) {
    p.vx += axis.x * spec.accel * dt;
    p.vy += axis.y * spec.accel * dt;
    const targetAngle = Math.atan2(axis.y, axis.x);
    p.angle = angleLerp(p.angle, targetAngle, clamp(dt * (p.mode === "boat" ? 2.2 : 7), 0, 1));
  }

  // The sea itself pushes: wind in the sail, current under the hull.
  if (p.mode === "boat") {
    const wind = windPush(state.wind, p.angle, state.upgrades);
    const current = currentAt(p.x, p.y);
    const currentBoost = state.upgrades.currentMap > 0 ? 1.18 : 1;
    p.vx += (wind.x + current.x * currentBoost) * dt * 0.55;
    p.vy += (wind.y + current.y * currentBoost) * dt * 0.55;
  }

  const friction = Math.exp(-spec.friction * dt);
  if (!axis.active) { p.vx *= friction; p.vy *= friction; }
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > maxSpeed) {
    p.vx *= maxSpeed / speed; p.vy *= maxSpeed / speed;
  }

  // Slide along shores instead of sticking: try full move, then each axis.
  const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
  if (terrainAllowed(p.mode, nx, ny, state.tideTime, state.upgrades)) {
    p.x = nx; p.y = ny;
  } else if (terrainAllowed(p.mode, nx, p.y, state.tideTime, state.upgrades)) {
    p.x = nx; p.vy *= 0.4;
  } else if (terrainAllowed(p.mode, p.x, ny, state.tideTime, state.upgrades)) {
    p.y = ny; p.vx *= 0.4;
  } else {
    p.vx *= 0.25; p.vy *= 0.25;
  }
  clampToWorld(p, 36);

  p.moving = Math.hypot(p.vx, p.vy) > 14;
  if (p.moving) p.walkPhase += dt * Math.hypot(p.vx, p.vy) * 0.055;

  // The vehicle you ride is where you are; the other stays parked.
  if (p.mode === "boat") { state.boat.x = p.x; state.boat.y = p.y; state.boat.angle = p.angle; }
  if (p.mode === "cart") { state.cart.x = p.x; state.cart.y = p.y; state.cart.angle = p.angle; }
  return { sprinting, speed: Math.hypot(p.vx, p.vy) };
}

export function updateCamera(state, dt) {
  const camera = state.camera;
  const p = state.player;
  // Look ahead in the direction of travel so landmarks pull the player onward.
  const lookX = p.x + p.vx * 0.55;
  const lookY = p.y + p.vy * 0.55;
  const ease = clamp(dt * 3.2, 0, 1);
  camera.x += (lookX - camera.x) * ease;
  camera.y += (lookY - camera.y) * ease;
  const targetZoom = p.mode === "boat" ? 0.82 : p.mode === "cart" ? 0.92 : 1.0;
  camera.zoom += ((state.shot ? camera.zoom : targetZoom) - camera.zoom) * clamp(dt * 1.6, 0, 1);
  const halfW = 640 / camera.zoom, halfH = 360 / camera.zoom;
  camera.x = clamp(camera.x, halfW - 260, WORLD.width - halfW + 260);
  camera.y = clamp(camera.y, halfH - 200, WORLD.height - halfH + 200);
}

export function worldToScreen(state, x, y) {
  const { camera } = state;
  return {
    x: (x - camera.x) * camera.zoom + 640,
    y: (y - camera.y) * camera.zoom + 360,
  };
}

export function screenToWorld(state, x, y) {
  const { camera } = state;
  return {
    x: (x - 640) / camera.zoom + camera.x,
    y: (y - 360) / camera.zoom + camera.y,
  };
}
