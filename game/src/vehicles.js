// Foot, cart and boat: where each may go, how wind, current and the
// squall front push the sail, why fragile parcels fear a fast cart on
// wet stone, and why unrevealed reef teeth rattle the hull.
import { MODES, clamp, dist } from "./config.js";
import { terrainAt, causewayAt, distanceToShore, sunkenDistrictAt } from "./world.js";
import { causewayPassable, causewaySubmergence, seabedOpenAt } from "./tide.js";
import { speedMultiplier } from "./economy.js";

export function terrainAllowed(mode, x, y, tideSeconds, upgrades = {}) {
  const terrain = terrainAt(x, y);
  // The drowned city: open seabed is foot country. Carts bog in ruin
  // mud, boats ground on exposed streets; once the sea returns the
  // district is ordinary sailing water again and feet must leave.
  if (sunkenDistrictAt(x, y) && terrain !== "land" && terrain !== "sand"
      && terrain !== "causeway") {
    if (seabedOpenAt(tideSeconds)) return mode === "foot";
    return mode === "boat";
  }
  if (mode === "boat") return terrain === "deep" || terrain === "shallow";
  if (terrain === "land" || terrain === "sand") return true;
  if (terrain === "causeway") {
    const hit = causewayAt(x, y);
    if (!hit) return true;
    if (mode === "foot" && upgrades.tideBoots >= 2) {
      return causewaySubmergence(hit.causeway, tideSeconds) < 0.99;
    }
    return causewayPassable(hit.causeway, tideSeconds, mode);
  }
  if (terrain === "shallow") return mode === "foot"; // wading the shore wash
  return false;
}

// Escape, never a freeze: when the phase flips under you — sea returns
// over a courier in the ruins, or leaves a boat grounded on the streets
// — entry rules still bar the district, but the trapped courier may
// swim-wade out (boat: pole off the mud) at escape speed. Swimming is
// shoreward only, so the escape can never become a cross-sea shortcut.
export function escapeState(mode, x, y, tideSeconds, upgrades = {}) {
  if (terrainAllowed(mode, x, y, tideSeconds, upgrades)) return null;
  if (mode === "boat") return { factor: 0.32, label: "⛵ grounded on the ruins — pole off slow!" };
  if (mode === "cart") return { factor: 0.3, label: "🛒 wheels in ruin mud — haul out slow!" };
  return { factor: 0.34, label: "🌊 sea returned — swim-wade to shore!" };
}

export function escapeMoveAllowed(mode, fromX, fromY, toX, toY, tideSeconds, upgrades = {}) {
  if (terrainAllowed(mode, toX, toY, tideSeconds, upgrades)) return true;
  if (sunkenDistrictAt(fromX, fromY) || sunkenDistrictAt(toX, toY)) return true;
  if (mode === "foot") {
    // Open-water swim only toward the nearest shore, never across it.
    return distanceToShore(toX, toY) <= distanceToShore(fromX, fromY) + 1;
  }
  return false;
}

export function terrainSpeedFactor(mode, x, y, tideSeconds) {
  const terrain = terrainAt(x, y);
  // Wet ruin streets: sure footing, slower than dry stone.
  if (mode === "foot" && sunkenDistrictAt(x, y) && seabedOpenAt(tideSeconds)) return 0.8;
  if (mode === "foot" && terrain === "shallow") return 0.55;
  if (mode === "foot" && terrain === "sand") return 0.82;
  if (mode === "cart" && terrain === "sand") return 0.62;
  if (mode === "cart" && terrain === "causeway") {
    const hit = causewayAt(x, y);
    const wet = hit ? causewaySubmergence(hit.causeway, tideSeconds) : 0;
    return 1.08 - wet * 0.45; // stone road is fast dry, treacherous awash
  }
  if (mode === "boat" && terrain === "shallow") return 0.72;
  return 1;
}

// Sea currents: two gyres that reward the Current Chart upgrade.
export function currentAt(x, y) {
  const gyre = (cx, cy, strength, dir) => {
    const dx = x - cx, dy = y - cy;
    const d = Math.hypot(dx, dy) || 1;
    const falloff = clamp(1 - d / 1500, 0, 1);
    return { x: (-dy / d) * strength * falloff * dir, y: (dx / d) * strength * falloff * dir };
  };
  const a = gyre(1800, 1150, 46, 1);
  const b = gyre(1500, 1900, 34, -1);
  return { x: a.x + b.x, y: a.y + b.y };
}

export function windPush(wind, boatAngle, upgrades = {}) {
  const sail = 1 + 0.12 * (upgrades.bigSail || 0);
  const alignment = 0.45 + 0.55 * Math.max(0, Math.cos(wind.angle - boatAngle));
  return {
    x: Math.cos(wind.angle) * wind.speed * alignment * sail,
    y: Math.sin(wind.angle) * wind.speed * alignment * sail,
  };
}

export function maxSpeedFor(mode, sprinting, stamina, upgrades) {
  const spec = MODES[mode];
  const base = sprinting && stamina > 1 ? spec.sprintSpeed : spec.speed;
  return base * speedMultiplier(mode, upgrades);
}

export function nearestVehicle(state) {
  const p = state.player;
  const options = [
    { mode: "boat", entity: state.boat, d: dist(p.x, p.y, state.boat.x, state.boat.y) },
    { mode: "cart", entity: state.cart, d: dist(p.x, p.y, state.cart.x, state.cart.y) },
  ].sort((a, b) => a.d - b.d);
  return options[0].d < 95 ? options[0] : null;
}

export function boardVehicle(state, mode) {
  state.player.mode = mode;
  const entity = mode === "boat" ? state.boat : state.cart;
  state.player.x = entity.x; state.player.y = entity.y;
  state.player.vx = entity.vx || 0; state.player.vy = entity.vy || 0;
}

export function leaveVehicle(state) {
  const mode = state.player.mode;
  if (mode === "foot") return { ok: false, reason: "already on foot" };
  const entity = mode === "boat" ? state.boat : state.cart;
  // Step ashore toward the nearest land; refuse mid-sea disembarking.
  let best = null;
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const x = state.player.x + Math.cos(angle) * 62;
    const y = state.player.y + Math.sin(angle) * 62;
    if (terrainAllowed("foot", x, y, state.tideTime, state.upgrades)) {
      const shore = Math.abs(distanceToShore(x, y));
      if (!best || shore < best.shore) best = { x, y, shore };
    }
  }
  if (!best) return { ok: false, reason: mode === "boat" ? "no shore within reach — sail closer" : "nowhere to step" };
  entity.x = state.player.x; entity.y = state.player.y;
  entity.angle = state.player.angle; entity.vx = 0; entity.vy = 0;
  state.player.mode = "foot";
  state.player.x = best.x; state.player.y = best.y;
  state.player.vx = 0; state.player.vy = 0;
  return { ok: true, mode };
}

// Shake intensity fed into fragile-parcel damage each second.
export function shakeIntensity(state) {
  const p = state.player;
  const speed = Math.hypot(p.vx, p.vy);
  if (p.mode === "cart") {
    const wet = terrainAt(p.x, p.y) === "causeway" ? 1.6 : 1;
    const wheels = 1 - 0.22 * (state.upgrades.cartWheels || 0);
    return clamp((speed - 190) / 90, 0, 2.2) * wet * wheels;
  }
  if (p.mode === "boat" && state.onReef) return 1.4;   // teeth grinding the hull
  if (p.mode === "boat" && state.weather.squall > 0.4) return state.weather.squall * 0.8;
  return 0;
}
