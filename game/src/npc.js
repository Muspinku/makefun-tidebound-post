// Islanders who wander their village and talk about the tide.
import { NPC_LINES, dist } from "./config.js";
import { ISLANDS, ISLAND_SPECIALTIES } from "./world.js";
import { makeRng } from "./rng.js";

const COATS = ["#c65d3d", "#4e7d8a", "#7a6a9e", "#3d8147", "#d98a3d", "#a84e5a"];

export function createNpcs(seedText) {
  const rng = makeRng(seedText + ":npcs");
  const npcs = [];
  for (const island of ISLANDS) {
    const count = island.id === 0 ? 7 : 3;
    for (let i = 0; i < count; i++) {
      const angle = rng.range(0, Math.PI * 2);
      const radius = rng.range(40, island.r * 0.55);
      npcs.push({
        x: island.x + Math.cos(angle) * radius,
        y: island.y + Math.sin(angle) * radius * 0.82,
        homeX: island.x, homeY: island.y, homeR: island.r * 0.62,
        island: island.id,
        targetX: island.x, targetY: island.y,
        wait: rng.range(0, 3), walkPhase: rng.range(0, 6),
        coat: COATS[rng.int(0, COATS.length - 1)],
        line: rng.chance(0.4)
          ? `${island.name}: ${ISLAND_SPECIALTIES[island.id]}.`
          : NPC_LINES[rng.int(0, NPC_LINES.length - 1)],
        speed: rng.range(34, 58), angle: rng.range(0, 6.28), moving: false,
      });
    }
  }
  return npcs;
}

export function updateNpcs(state, dt) {
  for (const npc of state.npcs) {
    if (dist(npc.x, npc.y, state.player.x, state.player.y) > 1500) continue;
    if (npc.wait > 0) { npc.wait -= dt; npc.moving = false; continue; }
    const dx = npc.targetX - npc.x, dy = npc.targetY - npc.y;
    const d = Math.hypot(dx, dy);
    if (d < 12) {
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.random() * npc.homeR;
      npc.targetX = npc.homeX + Math.cos(angle) * radius;
      npc.targetY = npc.homeY + Math.sin(angle) * radius * 0.82;
      npc.wait = 1 + Math.random() * 4;
      npc.moving = false;
      continue;
    }
    npc.angle = Math.atan2(dy, dx);
    npc.x += (dx / d) * npc.speed * dt;
    npc.y += (dy / d) * npc.speed * dt;
    npc.walkPhase += dt * 7;
    npc.moving = true;
  }
}

export function nearestNpc(state, maxDistance = 110) {
  let best = null;
  for (const npc of state.npcs) {
    const d = dist(npc.x, npc.y, state.player.x, state.player.y);
    if (d < maxDistance && (!best || d < best.d)) best = { npc, d };
  }
  return best;
}
