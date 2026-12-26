// TIDEBOUND POST — game loop and rules glue.
// When the sea leaves, a drowned city opens: 12 isles, 16 roads,
// 36 sunken caches. Deliver all 48 parcels before daylight runs out.
// Interlocked systems: tide submergence closes causeways mode by mode;
// wind + current gyres + squall-front push fight the helm (big sail
// catches more push); reef teeth drag an unlit hull while the Storm
// Lantern reveals reefs and drowned caches; the Current Chart marks
// currents and exposed caches on the map; buried caches pay coins and
// mark the next cache; sunken caches in the drowned city pay bigger
// and chart all three districts; six upgrades change speed, capacity, view and
// information; fragile parcels shake on wet stone, in squalls, on reefs.
import { DAY_SECONDS, TUTORIAL_STEPS, MODES, dist, clamp } from "./config.js";
import {
  ISLANDS, LANDMARKS, buildDecor, postOfficeOf, dockOf, landmarkPosition,
  nearestIsland, terrainAt, ISLAND_SPECIALTIES, LANDMARK_LORE,
} from "./world.js";
import { generateParcels, carriedParcels, parcelsWaitingAt, deliveredCount, deliveryReward, applyParcelShake, daySummary } from "./quests.js";
import { emptyUpgradeLevels, tryBuyUpgrade, capacityFor, UPGRADES } from "./economy.js";
import { createInput } from "./input.js";
import { createPlayer, updatePlayer, updateCamera, screenToWorld } from "./player.js";
import { nearestVehicle, boardVehicle, leaveVehicle, shakeIntensity } from "./vehicles.js";
import { createNpcs, updateNpcs, nearestNpc } from "./npc.js";
import { createWeather, updateWeather } from "./weather.js";
import { createAudio } from "./audio.js";
import { saveGame, loadGame } from "./save.js";
import { drawWorld } from "./render.js";
import { drawHud, drawShop, drawShopFooter, drawParcelBoard, drawPause, drawDaySummary } from "./hud.js";
import { drawBigMap } from "./minimap.js";
import { applyShot } from "./shots.js";
import { tideCacheSites, collectTideCache, resetTideCaches, applyTideCacheCycles } from "./buried-cache.js";
import { sunkenCacheSites, collectSunkenCache, resetSunkenCaches } from "./sunken-city.js";
import { seabedOpenAt, secondsUntilSeabedCloses, secondsUntilSeabedOpens } from "./tide.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const seed = params.get("seed") || "tidebound";
const shot = params.get("shot");

const posthaven = ISLANDS[0];
const startPost = postOfficeOf(posthaven);
const startDock = dockOf(posthaven);
const weatherKit = createWeather(seed);
const saved = shot ? null : loadGame();

const state = {
  seed, shot: null,
  time: 0, tideTime: 18, dayTime: 0, dayLength: DAY_SECONDS, day: saved?.day || 1,
  coins: saved?.coins ?? 30,
  reputation: saved?.reputation ?? 0,
  upgrades: { ...emptyUpgradeLevels(), ...(saved?.upgrades || {}) },
  parcels: generateParcels(seed + ":day" + (saved?.day || 1)),
  decor: buildDecor(seed),
  player: createPlayer(startPost.x + 70, startPost.y + 66),
  boat: { x: startDock.x, y: startDock.y, angle: startDock.angle, vx: 0, vy: 0 },
  cart: { x: startPost.x + 150, y: startPost.y + 92, angle: 0.4, vx: 0, vy: 0 },
  camera: { x: startPost.x + 160, y: startPost.y, zoom: 1 },
  npcs: createNpcs(seed),
  wind: weatherKit.wind, weather: weatherKit.weather,
  birds: weatherKit.birds, fish: weatherKit.fish, fishTimer: weatherKit.fishTimer,
  particles: [], toasts: [], trail: [], trailTimer: 0,
  caches: tideCacheSites(), revealedCacheId: null, onReef: false,
  sunkenCaches: sunkenCacheSites(), sunkenFound: Math.min(36, saved?.sunkenFound || 0),
  ruinChart: saved?.ruinChart || false, minimalHud: false, shotPill: null,
  cleanHud: false,
  discovered: new Set(saved?.discovered || []),
  bestDelivered: saved?.bestDelivered || 0,
  marker: null, targetIsland: 1, routeFromId: 0,
  objective: "Take parcels at the POST OFFICE (E), deliver to Gullrock",
  tutorialStep: 0, nearbyHint: null,
  overlays: { map: false, parcels: false, shop: false, pause: false },
  summary: null, audio: createAudio(),
  shakeTimer: 0, saveTimer: 0, warnedCauseway: false,
  streak: 0, bestStreak: 0, ambienceTimer: 9, achievements: new Set(), lastIslandId: 0,
  modesUsed: new Set(["foot"]), causewayCrossings: 0, wasOnCauseway: false,
};
state.toast = (message) => {
  if (state.shot) return;   // staged frames stay clean of transient toasts
  state.toasts.push({ message, life: 4.2 });
  if (state.toasts.length > 4) state.toasts.shift();
};
applyTideCacheCycles(state.caches, saved?.cacheCycles);
for (const id of saved?.sunkenEverFound || []) {
  const known = state.sunkenCaches.find((c) => c.id === id);
  if (known) known.everFound = true;
}
if (saved?.muted) state.audio.toggleMute();
applyShot(state, shot);

const input = createInput(canvas);
window.addEventListener("pointerdown", () => state.audio.ensureStarted(), { once: false });
window.addEventListener("keydown", () => state.audio.ensureStarted());

function burst(x, y, color, count = 16, text = null, textSize = 30) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 130;
    state.particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60,
      life: 0.9 + Math.random() * 0.5, size: 3 + Math.random() * 4,
      color, text: i === 0 ? text : null, textSize,
    });
  }
}

function checkTideCache() {
  const cache = collectTideCache(state);
  if (!cache) return;
  state.audio.coin();
  state.toast(`★ Buried cache dug up! +${cache.coins}c — chart scrap marks the next cache ★`);
  burst(cache.x, cache.y - 24, "#ffc845", 26, `+${cache.coins}c ★`, 34);
  saveGame(state);
}

function checkSunkenCache() {
  const cache = collectSunkenCache(state);
  if (!cache) return;
  state.audio.coin();
  state.toast(cache.firstFind
    ? `★ Sunken cache ${state.sunkenFound}/36! +${cache.payout}c — the drowned districts are charted ★`
    : `★ Known cache re-looted +${cache.payout}c — counter stays ${state.sunkenFound}/36 ★`);
  burst(cache.x, cache.y - 30, "#ffc845", 30, `+${cache.payout}c ★ ${state.sunkenFound}/36`, 36);
  saveGame(state);
}

function refreshObjective() {
  const carried = carriedParcels(state.parcels);
  if (carried.length > 0) {
    state.routeFromId = carried[0].from;
    state.targetIsland = carried[0].to;
    state.objective = `Deliver ${carried.length} parcel${carried.length > 1 ? "s" : ""} to ${ISLANDS[carried[0].to].name} — beat the tide!`;
    return;
  }
  const here = nearestIsland(state.player.x, state.player.y);
  const waitingHere = parcelsWaitingAt(state.parcels, here.id, state.dayTime);
  if (waitingHere.length > 0) {
    state.targetIsland = waitingHere[0].to;
    state.objective = `Take parcels at ${here.name} post office (E) → ${ISLANDS[waitingHere[0].to].name}`;
    return;
  }
  const waiting = state.parcels.filter((p) => p.status === "waiting" && p.availableAt <= state.dayTime);
  if (waiting.length > 0) {
    state.targetIsland = waiting[0].from;
    state.objective = `New mail waiting at ${ISLANDS[waiting[0].from].name} post office`;
  } else if (deliveredCount(state.parcels) >= 48) {
    state.objective = "All 48 delivered — POSTMASTER!";
  } else {
    state.objective = "Explore: find the 9 landmarks ★ while new mail is sorted";
    state.targetIsland = null;
  }
}

function interact() {
  const p = state.player;
  if (p.mode !== "foot") {
    const result = leaveVehicle(state);
    if (result.ok) {
      state.toast(result.mode === "boat" ? "⚓ Stepped ashore" : "🛒 Left the cart");
      state.audio.splash();
    } else state.toast("⚠ " + result.reason);
    return;
  }
  // Post office first: deliver carried, then load up.
  const island = nearestIsland(p.x, p.y);
  const post = postOfficeOf(island);
  if (dist(p.x, p.y, post.x, post.y) < 120) {
    let deliveredHere = 0;
    for (const parcel of carriedParcels(state.parcels).filter((q) => q.to === island.id)) {
      const reward = deliveryReward(parcel, state.dayTime);
      parcel.status = reward.onTime ? "delivered" : "late";
      state.coins += reward.coins;
      state.reputation += reward.reputation;
      deliveredHere++;
      burst(post.x, post.y - 30, "#ffc845", 20, `+${reward.coins}c`);
    }
    if (deliveredHere > 0) {
      state.audio.bell(); state.audio.coin();
      state.toast(`Delivered ${deliveredHere} to ${island.name}! ${deliveredCount(state.parcels)}/48`);
      registerDeliveries(deliveredHere);
      if (state.tutorialStep < 4) state.tutorialStep = 4;
    }
    const capacity = capacityFor(MODES[p.mode], state.upgrades);
    const waiting = parcelsWaitingAt(state.parcels, island.id, state.dayTime);
    let taken = 0;
    for (const parcel of waiting) {
      if (carriedParcels(state.parcels).length >= capacity) break;
      parcel.status = "carried";
      parcel.takenAt = state.dayTime;
      taken++;
    }
    if (taken > 0) {
      state.audio.pickup();
      state.toast(`🎒 Took ${taken} parcel${taken > 1 ? "s" : ""} — next: ${ISLANDS[carriedParcels(state.parcels)[0].to].name}`);
      if (state.tutorialStep === 0) { state.tutorialStep = 1; state.toast(TUTORIAL_STEPS[1]); }
    } else if (deliveredHere === 0) {
      state.toast(waiting.length > 0
        ? `🎒 Bag full (${capacity}) — bigger bag in the shop (B)`
        : `📮 No mail at ${island.name} right now`);
    }
    refreshObjective();
    saveGame(state);
    return;
  }
  const vehicle = nearestVehicle(state);
  if (vehicle) {
    boardVehicle(state, vehicle.mode);
    state.modesUsed.add(vehicle.mode);
    checkAchievements();
    state.toast(vehicle.mode === "boat"
      ? "⛵ Aboard! Wind + current push the sail"
      : "🛒 Cart hitched! Fast on stone, fragile beware");
    if (state.tutorialStep === 1) state.tutorialStep = 2;
    refreshObjective();
    return;
  }
  const talker = nearestNpc(state);
  if (talker) state.toast(`💬 “${talker.npc.line}”`);
}

function checkDiscoveries() {
  for (const landmark of LANDMARKS) {
    if (state.discovered.has(landmark.id)) continue;
    const pos = landmarkPosition(landmark);
    if (dist(state.player.x, state.player.y, pos.x, pos.y) < 300) {
      state.discovered.add(landmark.id);
      state.coins += 25;
      state.reputation += 3;
      state.toast(`★ Discovered ${landmark.name}! +25c (${state.discovered.size}/9)`);
      state.toast(LANDMARK_LORE[landmark.id]);
      state.audio.discovery();
      burst(pos.x, pos.y - 60, "#ffc845", 26, "★");
      saveGame(state);
    }
  }
}

function checkAutoDeliver() {
  // Sailing or carting into the destination village delivers without dismounting.
  const island = nearestIsland(state.player.x, state.player.y);
  const post = postOfficeOf(island);
  if (dist(state.player.x, state.player.y, post.x, post.y) > 150) return;
  const arriving = carriedParcels(state.parcels).filter((q) => q.to === island.id);
  if (arriving.length === 0) return;
  let coins = 0;
  for (const parcel of arriving) {
    const reward = deliveryReward(parcel, state.dayTime);
    parcel.status = reward.onTime ? "delivered" : "late";
    coins += reward.coins;
    state.reputation += reward.reputation;
  }
  state.coins += coins;
  state.audio.bell(); state.audio.coin();
  burst(post.x, post.y - 30, "#7be495", 24, `+${coins}c`);
  state.toast(`Delivered ${arriving.length} to ${island.name}! ${deliveredCount(state.parcels)}/48`);
  registerDeliveries(arriving.length);
  refreshObjective();
  saveGame(state);
}

function updateNearbyHint() {
  const p = state.player;
  if (state.shot) return; // staging owns the hint in screenshots
  if (p.mode !== "foot") {
    state.nearbyHint = p.mode === "boat"
      ? "E step ashore (near land) · sail with WASD"
      : "E leave cart · mind fragile parcels at speed";
    return;
  }
  const island = nearestIsland(p.x, p.y);
  const post = postOfficeOf(island);
  if (dist(p.x, p.y, post.x, post.y) < 120) {
    const waiting = parcelsWaitingAt(state.parcels, island.id, state.dayTime).length;
    state.nearbyHint = `E use ${island.name} post office${waiting ? ` · ${waiting} waiting` : ""}`;
    return;
  }
  const vehicle = nearestVehicle(state);
  if (vehicle) {
    state.nearbyHint = vehicle.mode === "boat" ? "E board the boat ⛵" : "E take the cart 🛒";
    return;
  }
  const talker = nearestNpc(state, 90);
  state.nearbyHint = talker ? "E talk" : null;
}


const ACHIEVEMENTS = [
  { id: "first-mail", test: () => deliveredCount(state.parcels) >= 1, label: "First Mail Delivered" },
  { id: "ten-mail", test: () => deliveredCount(state.parcels) >= 10, label: "Ten Parcels Strong" },
  { id: "half-day", test: () => deliveredCount(state.parcels) >= 24, label: "Half the Board Cleared" },
  { id: "postmaster", test: () => deliveredCount(state.parcels) >= 48, label: "POSTMASTER OF THE TWELVE ISLES" },
  { id: "three-modes", test: () => state.modesUsed.size >= 3, label: "Foot, Boat and Cart" },
  { id: "landmarks-5", test: () => state.discovered.size >= 5, label: "Landmark Hunter (5/9)" },
  { id: "landmarks-9", test: () => state.discovered.size >= 9, label: "All Nine Landmarks" },
  { id: "streak-5", test: () => state.bestStreak >= 5, label: "Five-Delivery Streak" },
  { id: "road-racer", test: () => state.causewayCrossings >= 6, label: "Causeway Racer (6 crossings)" },
  { id: "rich", test: () => state.coins >= 600, label: "600 Coins in the Purse" },
];

function checkAchievements() {
  for (const achievement of ACHIEVEMENTS) {
    if (!state.achievements.has(achievement.id) && achievement.test()) {
      state.achievements.add(achievement.id);
      state.toast(`★ Achievement: ${achievement.label}`);
      state.audio.discovery();
    }
  }
}

function registerDeliveries(count) {
  state.streak += count;
  state.bestStreak = Math.max(state.bestStreak, state.streak);
  if (state.streak >= 3) {
    const bonus = state.streak * 2;
    state.coins += bonus;
    state.toast(`Streak x${state.streak}! +${bonus}c speed bonus`);
  }
  checkAchievements();
}

function checkIslandArrival() {
  const island = nearestIsland(state.player.x, state.player.y);
  const nearShore = dist(state.player.x, state.player.y, island.x, island.y) < island.r * 1.05;
  if (nearShore && island.id !== state.lastIslandId) {
    state.lastIslandId = island.id;
    state.toast(`${island.name} — ${ISLAND_SPECIALTIES[island.id]}`);
  }
}

function checkCausewayCrossing() {
  const onCauseway = terrainAt(state.player.x, state.player.y) === "causeway";
  if (onCauseway && !state.wasOnCauseway) {
    state.causewayCrossings += 1;
    if (state.causewayCrossings === 1) {
      state.toast("On the stone road — watch the foam, it rises fast");
    }
    checkAchievements();
  }
  state.wasOnCauseway = onCauseway;
}

function endDay() {
  state.summary = daySummary(state.parcels, state.coins);
  state.bestDelivered = Math.max(state.bestDelivered, deliveredCount(state.parcels));
  saveGame(state);
}

function nextDay() {
  state.day += 1;
  state.dayTime = 0;
  state.tideTime = 18;
  resetTideCaches(state.caches);
  resetSunkenCaches(state.sunkenCaches);
  state.parcels = generateParcels(seed + ":day" + state.day);
  state.summary = null;
  state.player.mode = "foot";
  state.player.x = startPost.x + 70;
  state.player.y = startPost.y + 66;
  state.boat.x = startDock.x; state.boat.y = startDock.y;
  state.cart.x = startPost.x + 150; state.cart.y = startPost.y + 92;
  state.toast(`🌅 Day ${state.day}: 48 fresh parcels, the tide resets the roads`);
  refreshObjective();
  saveGame(state);
}

function handleKeys() {
  if (input.wasPressed("n")) {
    state.toast(state.audio.toggleMute() ? "🔇 Sound off" : "🔊 Sound on");
    saveGame(state);
  }
  if (state.summary) {
    if (input.wasPressed("enter")) nextDay();
    return;
  }
  if (input.wasPressed("escape")) {
    if (state.overlays.map || state.overlays.parcels || state.overlays.shop) {
      state.overlays.map = state.overlays.parcels = state.overlays.shop = false;
    } else state.overlays.pause = !state.overlays.pause;
  }
  if (input.wasPressed("h")) {
    state.cleanHud = !state.cleanHud;
    state.toast(state.cleanHud
      ? "Clean HUD — world first, three chips (H for full panels)"
      : "Full HUD panels back (H for clean)");
  }
  if (input.wasPressed("m")) state.overlays.map = !state.overlays.map;
  if (input.wasPressed("tab")) state.overlays.parcels = !state.overlays.parcels;
  if (input.wasPressed("b")) state.overlays.shop = !state.overlays.shop;
  if (input.wasPressed("e") && !state.overlays.pause) interact();
  if (state.overlays.shop) {
    UPGRADES.forEach((upgrade, i) => {
      if (input.wasPressed(String(i + 1))) {
        const result = tryBuyUpgrade(state, upgrade.id);
        if (result.ok) {
          state.toast(`🛠 ${result.name} Lv${result.level} (-${result.price}c)`);
          state.audio.coin();
          saveGame(state);
        } else state.toast("⚠ " + result.reason);
      }
    });
  }
  if (input.mouse.clicked) {
    const world = screenToWorld(state, input.mouse.x, input.mouse.y);
    state.marker = world;
    const island = nearestIsland(world.x, world.y);
    if (dist(world.x, world.y, island.x, island.y) < island.r * 1.25) {
      state.targetIsland = island.id;
      state.objective = `Marker: ${island.name} — ${island.tag}`;
    }
  }
}

let lastTimestamp = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - lastTimestamp) / 1000, 0, 0.05);
  lastTimestamp = now;
  state.time += dt;

  handleKeys();
  const frozen = state.overlays.pause || state.summary;
  if (!frozen && !state.shot) {
    state.tideTime += dt;
    state.dayTime += dt;
    if (state.dayTime >= state.dayLength) endDay();
    updatePlayer(state, input, dt);
    // Drift trail: the boat's real path through wind/current/squall,
    // drawn as fading foam so being pushed off-route is visible.
    state.trailTimer -= dt;
    if (state.player.mode === "boat" && state.player.moving && state.trailTimer <= 0) {
      state.trailTimer = 0.45;
      state.trail.push({ x: state.player.x, y: state.player.y, life: 1 });
      if (state.trail.length > 26) state.trail.shift();
    }
    for (const point of state.trail) point.life -= dt * 0.07;
    state.trail = state.trail.filter((point) => point.life > 0.05);
    updateWeather(state, dt);
    updateNpcs(state, dt);
    checkDiscoveries();
    checkAutoDeliver();
    checkIslandArrival();
    checkCausewayCrossing();
    checkTideCache();
    checkSunkenCache();
    // fragile shake, once a second
    state.shakeTimer -= dt;
    if (state.shakeTimer <= 0) {
      state.shakeTimer = 1;
      const shake = shakeIntensity(state);
      if (shake > 0.25) {
        for (const parcel of carriedParcels(state.parcels)) {
          if (applyParcelShake(parcel, shake) > 0 && parcel.status === "broken") {
            state.toast(`🍷 Fragile parcel #${parcel.id} broke! Slow the cart.`);
            state.reputation -= 2;
          }
        }
      }
    }
    // splash particles while wading or sailing fast
    const terrain = terrainAt(state.player.x, state.player.y);
    if ((terrain === "shallow" || state.player.mode === "boat") && state.player.moving && Math.random() < 0.35) {
      state.particles.push({
        x: state.player.x + (Math.random() - 0.5) * 40,
        y: state.player.y + 14,
        vx: (Math.random() - 0.5) * 40, vy: -30 - Math.random() * 40,
        life: 0.55, size: 3.4, color: "#e8fbff", text: null,
      });
    }
    state.ambienceTimer -= dt;
    if (state.ambienceTimer <= 0) {
      state.ambienceTimer = 11 + Math.random() * 16;
      if (state.player.mode === "boat") state.audio.sailFlap();
      else if (state.player.mode === "cart" && state.player.moving) state.audio.cartRattle();
      else state.audio.gull();
    }
    state.saveTimer -= dt;
    if (state.saveTimer <= 0) { state.saveTimer = 20; saveGame(state); }
  }
  if (state.shot) {
    // staged screenshots: world breathes (waves, gulls, squall front edge)
    // but tide/day hold still; staging owns the weather, never zeroed here
    updateWeather(state, dt * 0.35);
  }
  updateCamera(state, state.shot ? 0 : dt);
  if (state.shot) {
    // keep the staged framing exact
    applyShotCamera();
  }
  for (const particle of state.particles) {
    if (particle.frozen) continue;   // staged screenshot juice holds its pose
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 190 * dt;
    particle.life -= dt * 0.9;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const toast of state.toasts) toast.life -= dt;
  state.toasts = state.toasts.filter((t) => t.life > 0);
  updateNearbyHint();
  state.audio.setWaveLevel(0.5 + Math.sin(state.tideTime * 0.026) * 0.5);

  drawWorld(ctx, state);
  if (state.overlays.map) drawBigMap(ctx, state);
  else drawHud(ctx, state);
  if (state.overlays.parcels) drawParcelBoard(ctx, state);
  if (state.overlays.shop) { drawShop(ctx, state); drawShopFooter(ctx, state); }
  if (state.overlays.pause) drawPause(ctx, state);
  if (state.summary) drawDaySummary(ctx, state);
  input.endFrame();
}

const stagedCamera = { ...state.camera };
function applyShotCamera() {
  state.camera.x = stagedCamera.x;
  state.camera.y = stagedCamera.y;
  state.camera.zoom = stagedCamera.zoom;
}

if (!shot) {
  state.toast(TUTORIAL_STEPS[0]);
  refreshObjective();
}
requestAnimationFrame(frame);
