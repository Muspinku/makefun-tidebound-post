// The drowned city system: at extreme low water the sea leaves three
// sunken districts standing open on the seabed. Only a courier on
// foot can walk the ruins; 36 sunken caches (12 per district) pay
// real coins into the upgrade economy, and the first cache's chart
// scrap charts all three districts on the map — a new region that
// opens and closes with the tide, on a visible countdown.
import { SUNKEN_CACHE_SITES, SUNKEN_DISTRICTS } from "./world.js";
import { seabedOpenAt, secondsUntilSeabedCloses } from "./tide.js";
import { dist } from "./config.js";

export { SUNKEN_DISTRICTS };
export const SUNKEN_CACHE_TOTAL = SUNKEN_CACHE_SITES.length; // 36

export function sunkenCacheSites() {
  return SUNKEN_CACHE_SITES.map((site) => ({ ...site, collectedCycle: -1, everFound: false }));
}

export function sunkenCacheAvailable(cache, tideSeconds) {
  const cycle = Math.floor(tideSeconds / 240);
  return cache.collectedCycle !== cycle && seabedOpenAt(tideSeconds);
}

export function exposedSunkenCacheCount(state) {
  return (state.sunkenCaches || [])
    .filter((cache) => sunkenCacheAvailable(cache, state.tideTime)).length;
}

// Walking over a sunken cache in the open window loots it. The counter
// counts UNIQUE caches and caps at 36/36 forever: a later cycle may
// re-loot a known cache for half coins, but it never inflates the
// counter or reputation again — 36/36 means all 36, honestly.
export function collectSunkenCache(state) {
  if (state.player.mode !== "foot") return null;
  if (!seabedOpenAt(state.tideTime)) return null;
  for (const cache of state.sunkenCaches || []) {
    if (!sunkenCacheAvailable(cache, state.tideTime)) continue;
    if (dist(state.player.x, state.player.y, cache.x, cache.y) > 54) continue;
    cache.collectedCycle = Math.floor(state.tideTime / 240);
    const firstFind = !cache.everFound;
    cache.everFound = true;
    cache.firstFind = firstFind;
    cache.payout = firstFind ? cache.coins : Math.ceil(cache.coins / 2);
    state.coins += cache.payout;
    if (firstFind) {
      state.reputation += 2;
      state.sunkenFound = Math.min(SUNKEN_CACHE_TOTAL, (state.sunkenFound || 0) + 1);
    }
    state.ruinChart = true;
    return cache;
  }
  return null;
}

export function resetSunkenCaches(caches) {
  for (const cache of caches || []) cache.collectedCycle = -1;
}

export function sunkenWindowLabel(tideSeconds) {
  if (seabedOpenAt(tideSeconds)) {
    const left = secondsUntilSeabedCloses(tideSeconds);
    return `drowned city OPEN · sea returns ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  }
  return "drowned city under the sea";
}
