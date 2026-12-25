// Screenshot staging: ?shot=cover|sail|village|map arranges REAL game
// state (position, tide, parcels, weather front, drift trail, camera,
// clean HUD) and then the normal renderer draws it. Cover: courier
// wading the half-drowned causeway, cart wheels in foam, boat moored at
// the far shore. Sail: squall wall shoving the boat off-route, lantern
// revealing reef teeth. Village: fitted sail + chart consequence.
// Map: foot-vs-boat ETA comparison. Nothing paints pixels — honest.
import { ISLANDS, postOfficeOf } from "./world.js";
import { parcelPay } from "./quests.js";
import { squallFrontIntensity } from "./weather.js";

function stageCommon(state) {
  state.coins = 342;
  state.reputation = 18;
  state.upgrades.postBag = 1;
  state.upgrades.bigSail = 1;
  state.upgrades.currentMap = 1;
  state.upgrades.lantern = 0;
  state.cleanHud = true;               // H-mode: world first, three chips
  state.discovered = new Set(["lighthouse", "windmill", "bell-tower", "whale-statue"]);
  // One coherent morning across all four shots: village 240s -> cover/map
  // 300s -> sail 360s, same 342c, same 7 delivered, same 3 carried parcels
  // all bound for Gullrock (pay recomputed honestly for that destination).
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
}

export function applyShot(state, shot) {
  if (!shot) return;
  state.shot = shot;
  stageCommon(state);
  const p = state.player;

  if (shot === "cover") {
    // The whole hook in one frame, world first: Posthaven bottom-left,
    // the causeway running diagonally across the frame — golden dry stone
    // behind the courier, foam drowning it ahead — Gullrock lighthouse
    // big inside the top-right, boat whole in the water below, cart left
    // on the dry stretch, a buried cache glinting by the shore.
    state.tideTime = 64.5;             // causeway half-drowned, foot closes in ~3s
    state.dayTime = 300;
    state.time = 4.7;                  // lighthouse beam sweeping the road
    p.mode = "foot";
    // mid-causeway, knee-deep in foam, parcel pack on his back
    p.x = 1003; p.y = 1278; p.angle = -0.68; p.moving = true; p.walkPhase = 1.2;
    // cart abandoned behind him, wheels already in the wash
    state.cart.x = 910; state.cart.y = 1347; state.cart.angle = -0.68;
    // boat waiting moored off the Gullrock shore, rope to its dock
    state.boat.x = 1195; state.boat.y = 1385; state.boat.angle = -0.68;
    state.camera.x = 1010; state.camera.y = 1085; state.camera.zoom = 0.76;
    state.objective = "3 parcels to Gullrock — road drowning!";
    state.nearbyHint = null;
    state.wind.angle = -0.6; state.wind.speed = 42;
  }

  if (shot === "sail") {
    // High tide, every road drowned: the boat big in frame with its wake,
    // windmill astern, lighthouse ahead, and the squall front's dark edge
    // rolling in from the west while the Storm Lantern burns on deck.
    state.tideTime = 112;
    state.dayTime = 360;
    state.time = 4.2;
    state.upgrades.lantern = 1;        // the lantern upgrade, proven lit
    p.mode = "boat";
    p.x = 1010; p.y = 905; p.angle = -0.32; p.vx = 120; p.vy = -40; p.moving = true;
    state.boat.x = p.x; state.boat.y = p.y; state.boat.angle = p.angle;
    state.cart.x = 760; state.cart.y = 1492; state.cart.angle = 0.4;
    state.camera.x = 1050; state.camera.y = 830; state.camera.zoom = 0.70;
    state.objective = "⚠ SQUALL PUSHES YOU OFF-ROUTE";
    state.wind.angle = -0.3; state.wind.speed = 64;
    // drift trail bending south of the red route: the push, proven
    state.trail = [
      { x: 828, y: 1022, life: 0.55 }, { x: 883, y: 986, life: 0.68 },
      { x: 938, y: 946, life: 0.8 }, { x: 978, y: 922, life: 0.92 },
    ];
    state.weather.front = { x: 330, y: 780, angle: -0.08, speed: 58, radius: 850 };
    state.weather.squall = squallFrontIntensity(state.weather.front, p.x, p.y);
    state.weather.raining = state.weather.squall > 0.32;
  }

  if (shot === "village") {
    // Posthaven economy in the open air: quest board with three priced
    // parcels, upgrade stall with six big price plates, loaded cart,
    // islanders, and the courier handing over a parcel for +28c and stars.
    state.tideTime = 30;
    state.dayTime = 240;
    state.time = 1.4;
    const post = postOfficeOf(ISLANDS[0]);
    p.mode = "foot";
    p.x = post.x + 40; p.y = post.y + 110; p.angle = -2.2; p.moving = true; p.walkPhase = 2.1;
    state.cart.x = 900; state.cart.y = 1740; state.cart.angle = 0.5;
    // the fitted Big Sail, moored off the east shore in frame
    state.boat.x = 1065; state.boat.y = 1680; state.boat.angle = -0.5;
    state.camera.x = 680; state.camera.y = 1580; state.camera.zoom = 1.15;
    state.objective = "SAIL fitted — beat the tide";
    // Exactly three priced parcels on the board; no other Posthaven mail
    // is available yet this morning, so the board and badges agree.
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
    // recipient first: face-to-face with the courier at the POST door;
    // the rest frame the plaza clear of board, stall plates and juice
    const spots = [[-28, 92], [125, -15], [-275, 60], [-262, 118], [225, 200], [-285, -40], [-120, -160]];
    state.npcs.slice(0, 7).forEach((npc, i) => {
      npc.x = post.x + spots[i][0]; npc.y = post.y + spots[i][1];
      npc.moving = i % 2 === 0; npc.walkPhase = i * 1.3;
    });
    // delivery juice frozen at the handover: sparkles burst between the
    // courier and the recipient, and the wage pop lands on the clear
    // plaza path south-west of them — clear of the POST plate, the
    // UPGRADES plate, the quest board and the bottom chip.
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
      ...Array.from({ length: 5 }, (_, i) => ({
        x: p.x - 30 - i * 22, y: p.y + 20 + i * 16,
        vx: 0, vy: 0, life: 1, size: 4,
        color: "#ffc845", text: null, frozen: true,
      })),
    ];
  }

  if (shot === "map") {
    state.tideTime = 64.5;
    state.dayTime = 300;
    state.time = 1.0;
    p.mode = "foot";
    p.x = 700; p.y = 1620; p.angle = -0.68;
    state.boat.x = 900; state.boat.y = 1560; state.boat.angle = -0.68;
    state.cart.x = 580; state.cart.y = 1640; state.cart.angle = -0.68;
    state.camera.x = 962; state.camera.y = 1296; state.camera.zoom = 0.88;
    state.objective = "12 isles · 48 parcels · 9 landmarks — gold roads drown at high tide";
    state.overlays.map = true;
  }
  for (const parcel of state.parcels) {
    if (parcel.status === "carried") parcel.takenAt = state.dayTime - 24;
  }
}
