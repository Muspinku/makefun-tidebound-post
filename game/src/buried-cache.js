// Buried tide caches: treasure chests the sea only uncovers at low water.
// A cache sits beside a stone causeway; it is exposed only while the local
// wash over its stretch of road is shallow, so the reward belongs to the
// courier who reads the tide gauge and takes the drowning road on foot.
// Digging one up has a consequence beyond coins: inside is a tide-chart
// scrap that marks the NEXT cache on the map for the rest of the cycle,
// and the lit Storm Lantern reveals a drowned cache glinting under foam
// before the ebb exposes it — information that changes the next route.
import { ISLANDS, CAUSEWAYS } from "./world.js";
import { causewaySubmergence } from "./tide.js";
import { dist } from "./config.js";
import { lanternGlowRadius } from "./weather.js";

// One cache per causeway. Ends of a road dry first, middles last, so the
// staging point along the road decides how early each cache appears.
export function tideCacheSites() {
  return CAUSEWAYS.map((causeway, i) => {
    const a = ISLANDS[causeway.a], b = ISLANDS[causeway.b];
    const t = [0.12, 0.5, 0.88][i % 3];
    const dx = b.x - a.x, dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    const side = i % 2 === 0 ? -1 : 1;
    return {
      id: i,
      causeway,
      t,
      x: a.x + dx * t + (-dy / length) * 68 * side,
      y: a.y + dy * t + (dx / length) * 68 * side,
      coins: 16 + ((i * 7) % 19),
      collectedCycle: -1,
    };
  });
}

// Local wash depth at the cache's stretch of road: the middle of a causeway
// drowns first, the ends stay golden longest. Exposed = shallow enough to dig.
export function tideCacheExposed(cache, tideSeconds) {
  const submerged = causewaySubmergence(cache.causeway, tideSeconds);
  const localDepth = submerged * (0.55 + 0.75 * Math.sin(cache.t * Math.PI));
  return localDepth < 0.45;
}

export function tideCacheAvailable(cache, tideSeconds) {
  const cycle = Math.floor(tideSeconds / 240);
  return cache.collectedCycle !== cycle && tideCacheExposed(cache, tideSeconds);
}

// Walking (or carting) over an exposed cache digs it up: coins now, and the
// sea buries a fresh one next tide cycle. Boats sail straight over it.
export function collectTideCache(state) {
  if (state.player.mode === "boat") return null;
  for (const cache of state.caches) {
    if (!tideCacheAvailable(cache, state.tideTime)) continue;
    if (dist(state.player.x, state.player.y, cache.x, cache.y) > 52) continue;
    cache.collectedCycle = Math.floor(state.tideTime / 240);
    state.coins += cache.coins;
    state.reputation += 1;
    // The chart scrap inside marks the next cache along the roads.
    const next = state.caches.find((c) => c.id !== cache.id
      && c.collectedCycle !== cache.collectedCycle);
    state.revealedCacheId = next ? next.id : null;
    return cache;
  }
  return null;
}

// A new day re-buries every cache: nextDay resets tideTime to cycle 0, so
// the collected marks must reset with it or yesterday's cycle-0 digs stay
// locked through the new morning.
export function resetTideCaches(caches) {
  for (const cache of caches) cache.collectedCycle = -1;
}

// Save/load round-trip for the collected marks, so a reload cannot revive
// a cache already dug in the current tide cycle.
export function tideCacheCycles(caches) {
  return caches.map((cache) => cache.collectedCycle);
}

export function applyTideCacheCycles(caches, cycles) {
  if (!Array.isArray(cycles)) return;
  caches.forEach((cache, i) => {
    if (Number.isInteger(cycles[i])) cache.collectedCycle = cycles[i];
  });
}

// Lantern reveal: a drowned cache inside the lit glow glints under the
// foam — visible, not yet diggable. The courier can plan the ebb return.
export function tideCacheLanternVisible(cache, state) {
  if ((state.upgrades.lantern || 0) <= 0) return false;
  if (state.weather.squall <= 0.06) return false;
  if (cache.collectedCycle === Math.floor(state.tideTime / 240)) return false;
  return dist(state.player.x, state.player.y, cache.x, cache.y) < lanternGlowRadius(state);
}

export function exposedTideCacheCount(state) {
  return state.caches.filter((cache) => tideCacheAvailable(cache, state.tideTime)).length;
}
