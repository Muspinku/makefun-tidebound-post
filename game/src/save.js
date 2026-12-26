// localStorage save: coins, upgrades, day, discoveries. Nothing leaves the browser.
const KEY = "tidebound-post-save-v1";

export function saveGame(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify({
      coins: state.coins,
      reputation: state.reputation,
      upgrades: state.upgrades,
      day: state.day,
      bestDelivered: state.bestDelivered || 0,
      discovered: [...state.discovered],
      cacheCycles: state.caches ? state.caches.map((c) => c.collectedCycle) : [],
      sunkenFound: Math.min(36, state.sunkenFound || 0),
      sunkenEverFound: (state.sunkenCaches || []).filter((c) => c.everFound).map((c) => c.id),
      ruinChart: state.ruinChart || false,
      muted: state.audio.muted,
    }));
  } catch { /* private mode: play on without saving */ }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function clearSave() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}
