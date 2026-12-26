// Screenshot staging: ?shot=cover|ruins|village|map arranges REAL game
// state (position, tide, parcels, caches, camera, minimal HUD) and
// then the normal renderer draws it. Cover: zoomed out over eight
// isles at extreme low water — the sea has left, the drowned city
// stands open, dry causeways cross the frame. Ruins: on foot between
// the towers as the tide wall returns. Village: cache gold already
// spent on the sail, ruin route charted. Map: districts + window.
// Nothing paints pixels — honest staging of real systems.
import { ISLANDS, postOfficeOf } from "./world.js";
import { parcelPay, estimateAllRoutes } from "./quests.js";
import { routeEtaClock } from "./hud.js";
import { secondsUntilSeabedCloses, openCausewayCount } from "./tide.js";
import { formatClock } from "./config.js";

function stageCommon(state) {
  state.coins = 342;
  state.reputation = 18;
  state.upgrades.postBag = 1;
  state.upgrades.bigSail = 1;
  state.upgrades.currentMap = 1;
  state.upgrades.lantern = 0;
  state.cleanHud = true;
  state.minimalHud = true;             // headline + one pill, world first
  state.sunkenFound = 7;               // 7 of the 36 already looted
  state.ruinChart = true;
  state.discovered = new Set(["lighthouse", "windmill", "bell-tower", "whale-statue"]);
  // One coherent morning: 7 delivered, 3 carried for Gullrock (the
  // parcels pill appears in exactly one shot — the village).
  state.parcels.forEach((parcel, i) => {
    if (i >= 3 && i < 10) parcel.status = "delivered";
    if (i < 3) {
      parcel.status = "carried";
      parcel.takenAt = state.dayTime - 24;
      parcel.from = 0;
      parcel.to = 1;
      parcel.pay = parcelPay(parcel);
    }
  });
  state.routeFromId = 0;
  state.targetIsland = 1;
  state.tutorialStep = 99;
  state.weather.front = { x: -1600, y: 700, angle: -0.1, speed: 58, radius: 850 };
  state.weather.squall = 0;
  state.weather.raining = false;
  state.trail = [];
}

export function applyShot(state, shot) {
  if (!shot) return;
  state.shot = shot;
  stageCommon(state);
  const p = state.player;

  if (shot === "cover") {
    // Extreme low water, zoomed out: eight isles in one frame, each a
    // different terrain colour, dry golden causeways crossing, and
    // the drowned city open on the seabed below Gullrock. The tide
    // line (foam ring) cuts the frame diagonally.
    state.tideTime = 228;              // seabed open, sea returns 0:42
    state.dayTime = 300;
    state.time = 4.7;
    state.upgrades.currentMap = 0;     // no current-arrow noise here
    p.mode = "foot";
    p.x = 1060; p.y = 1560; p.angle = -0.5; p.moving = true; p.walkPhase = 1.2;
    state.cart.x = 930; state.cart.y = 1300; state.cart.angle = -0.68;
    state.boat.x = 1700; state.boat.y = 1620; state.boat.angle = -0.5;
    state.camera.x = 1500; state.camera.y = 1260; state.camera.zoom = 0.36;
    state.objective = `THE SEA LEFT — THE DROWNED CITY IS OPEN ${formatClock(secondsUntilSeabedCloses(state.tideTime))}`;
    state.shotPill = `👢 FOOT into the ruins · 🛒 CART ${openCausewayCount(state.tideTime, "cart")}/16 roads dry · ⛵ BOAT waits for the sea`;
    state.nearbyHint = null;
    state.wind.angle = -0.6; state.wind.speed = 30;
  }

  if (shot === "ruins") {
    // Inside the Drowned Market on foot: towers, gate, market columns,
    // an opened cache paying out, and the foam tide-wall closing the
    // window. The frame no tide/post neighbour owns.
    state.tideTime = 12;               // window closes in 0:18
    state.dayTime = 360;
    state.time = 4.2;
    state.upgrades.currentMap = 0;
    p.mode = "foot";
    p.x = 1010; p.y = 1580; p.angle = -0.9; p.moving = true; p.walkPhase = 2.0;
    state.cart.x = 280; state.cart.y = 1920; state.cart.angle = 0.4;
    state.boat.x = 1560; state.boat.y = 1680; state.boat.angle = -0.5;
    state.camera.x = 1080; state.camera.y = 1520; state.camera.zoom = 0.82;
    state.objective = `THE SEA IS COMING BACK — RUINS CLOSE ${formatClock(secondsUntilSeabedCloses(state.tideTime))}`;
    state.shotPill = `★ sunken cache ${state.sunkenFound}/36 · +42c → chart marks 3 drowned districts`;
    state.wind.angle = -0.3; state.wind.speed = 36;
    // the just-opened cache: six already looted this cycle, gold burst
    // frozen over the seventh at the courier's feet
    const cycle = Math.floor(state.tideTime / 240);
    state.sunkenCaches.slice(0, 6).forEach((cache) => { cache.collectedCycle = cycle; });
    state.particles = [
      {
        x: p.x + 66, y: p.y - 66, vx: 0, vy: 0, life: 1, size: 5,
        color: "#ffc845", text: "+42c ★", textSize: 40, frozen: true,
      },
      ...Array.from({ length: 16 }, (_, i) => ({
        x: p.x + 40 + Math.cos(i * 2.4) * (34 + (i % 4) * 14),
        y: p.y - 20 + Math.sin(i * 2.4) * 30,
        vx: 0, vy: 0, life: 1, size: 4 + (i % 3),
        color: i % 2 ? "#ffc845" : "#7be495", text: null, frozen: true,
      })),
    ];
  }

  if (shot === "village") {
    // Posthaven economy: the chain in one frame — sunken-cache gold
    // bought the sail (before -> after ETA), and the ruin chart now
    // marks the new region. The one parcels pill lives here.
    state.tideTime = 30;
    state.dayTime = 240;
    state.time = 1.4;
    const post = postOfficeOf(ISLANDS[0]);
    p.mode = "foot";
    p.x = post.x + 138; p.y = post.y + 128; p.angle = -2.2; p.moving = true; p.walkPhase = 2.1;
    state.cart.x = 220; state.cart.y = 1880; state.cart.angle = 0.5;
    state.boat.x = 1090; state.boat.y = 1740; state.boat.angle = -0.5;
    state.camera.x = 700; state.camera.y = 1560; state.camera.zoom = 0.98;
    state.objective = "CACHE GOLD BOUGHT THE SAIL — RUIN ROUTE CHARTED";
    const routes = estimateAllRoutes(0, 1, state.tideTime, state.upgrades);
    const boat = routes.find((r) => r.mode === "boat");
    const before = routeEtaClock(boat, { ...state.upgrades, bigSail: 0 });
    const after = routeEtaClock(boat, state.upgrades);
    const wage = state.parcels.filter((x) => x.status === "carried")
      .reduce((sum, x) => sum + x.pay, 0);
    state.shotPill = `★ ${state.sunkenFound}/36 caches → ⛵ SAIL ${before} → ${after} · 3 parcels → Gullrock · ${wage}c · 7/48`;
    const board = [
      { index: 10, to: 2, urgent: true, fragile: false },
      { index: 11, to: 10, urgent: false, fragile: true },
      { index: 12, to: 3, urgent: false, fragile: false },
    ];
    for (const parcel of state.parcels) {
      if (parcel.status === "waiting" && parcel.from === 0) parcel.availableAt = 900;
    }
    for (const spec of board) {
      const parcel = state.parcels[spec.index];
      parcel.status = "waiting";
      parcel.from = 0;
      parcel.to = spec.to;
      parcel.urgent = spec.urgent;
      parcel.fragile = spec.fragile;
      parcel.availableAt = 0;
      parcel.pay = parcelPay(parcel);
    }
    const spots = [[-28, 92], [125, -15], [-275, 60], [-262, 118], [262, 208], [-285, -40], [-120, -160]];
    state.npcs.slice(0, 7).forEach((npc, i) => {
      npc.x = post.x + spots[i][0]; npc.y = post.y + spots[i][1];
      npc.moving = i % 2 === 0; npc.walkPhase = i * 1.3;
    });
    state.particles = [
      {
        x: p.x - 142, y: p.y + 72, vx: 0, vy: 0, life: 1, size: 5,
        color: "#ffc845", text: "+28c ★★★", textSize: 36, frozen: true,
      },
      ...Array.from({ length: 14 }, (_, i) => ({
        x: post.x + 4 + Math.cos(i * 2.4) * (30 + (i % 4) * 13),
        y: post.y + 54 + Math.sin(i * 2.4) * 26,
        vx: 0, vy: 0, life: 1, size: 4 + (i % 3),
        color: i % 2 ? "#ffc845" : "#7be495", text: null, frozen: true,
      })),
    ];
  }

  if (shot === "map") {
    // The decision chart at extreme low water: 12 terrain-coloured
    // isles, 16 dry gold roads, 3 labelled drowned districts with
    // their open window in the legend, foot-vs-boat priced.
    state.tideTime = 228;
    state.dayTime = 300;
    state.time = 1.0;
    p.mode = "foot";
    p.x = 700; p.y = 1620; p.angle = -0.68;
    state.boat.x = 900; state.boat.y = 1560; state.boat.angle = -0.68;
    state.cart.x = 580; state.cart.y = 1640; state.cart.angle = -0.68;
    state.camera.x = 962; state.camera.y = 1296; state.camera.zoom = 0.88;
    state.objective = null;
    state.shotPill = null;
    state.overlays.map = true;
  }
  for (const parcel of state.parcels) {
    if (parcel.status === "carried") parcel.takenAt = state.dayTime - 24;
  }
}
