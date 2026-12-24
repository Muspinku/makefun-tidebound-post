// Screenshot staging: ?shot=cover|sail|village|map arranges REAL game state
// (position, tide, parcels, camera) and then the normal renderer draws it.
// Nothing here paints pixels — screenshots are honest renders of play.
import { ISLANDS, postOfficeOf } from "./world.js";

function stageCommon(state) {
  state.coins = 342;
  state.reputation = 18;
  state.upgrades.postBag = 1;
  state.upgrades.bigSail = 1;
  state.upgrades.currentMap = 1;
  state.discovered = new Set(["lighthouse", "windmill", "bell-tower", "whale-statue"]);
  // One coherent morning across all four shots: village 240s -> cover/map
    // 300s -> sail 360s, same 342c, same 7 delivered, same 3 carried parcels.
    // seven parcels already delivered today, three on the courier's back
  state.parcels.forEach((parcel, i) => {
    if (i >= 3 && i < 10) parcel.status = "delivered";
    if (i < 3) {
      parcel.status = "carried";
      parcel.takenAt = state.dayTime - 24;
      parcel.from = 0;
      parcel.to = i === 2 ? 5 : 1;
    }
  });
  state.tutorialStep = 99;
}

export function applyShot(state, shot) {
  if (!shot) return;
  state.shot = shot;
  stageCommon(state);
  const p = state.player;

  if (shot === "cover") {
    // On the drowning causeway Posthaven -> Gullrock, boat alongside,
    // cart left on the shore, lighthouse ahead: the whole hook in one frame.
    state.tideTime = 66;              // Posthaven road half drowned, foam over stone
    state.dayTime = 300;
    p.mode = "foot";
    p.x = 917; p.y = 1346; p.angle = -0.68; p.moving = true; p.walkPhase = 1.2;
    state.boat.x = 1080; state.boat.y = 1460; state.boat.angle = -0.68;
    state.cart.x = 838; state.cart.y = 1408; state.cart.angle = -0.68;
    state.camera.x = 980; state.camera.y = 1270; state.camera.zoom = 0.95;
    state.targetIsland = 1;
    state.objective = "3 parcels to Gullrock — road drowning!";
    state.nearbyHint = null;
    state.wind.angle = -0.6; state.wind.speed = 42;
  }

  if (shot === "sail") {
    // Mid-sea at high tide: every road drowned, sail and current carry the mail.
    state.tideTime = 112;
    state.dayTime = 360;
    p.mode = "boat";
    p.x = 1536; p.y = 902; p.angle = -0.18; p.vx = 120; p.vy = -22;
    state.boat.x = p.x; state.boat.y = p.y; state.boat.angle = p.angle;
    state.cart.x = 760; state.cart.y = 1492; state.cart.angle = 0.4;
    state.camera.x = 1660; state.camera.y = 880; state.camera.zoom = 0.88;
    state.targetIsland = 7;
    state.objective = "High tide: sail to Bellreach!";
    state.wind.angle = -0.15; state.wind.speed = 58;
  }

  if (shot === "village") {
    // Posthaven village: post office, stalls, islanders, cart, upgrade shop.
    state.tideTime = 30;
    state.dayTime = 240;
    const post = postOfficeOf(ISLANDS[0]);
    p.mode = "foot";
    p.x = post.x - 30; p.y = post.y + 190; p.angle = -2.2; p.moving = true; p.walkPhase = 2.1;
    state.cart.x = post.x + 300; state.cart.y = post.y + 150; state.cart.angle = 0.5;
    state.boat.x = 210; state.boat.y = 1180; state.boat.angle = -0.5;
    state.camera.x = 640; state.camera.y = 1680; state.camera.zoom = 1.08;
    state.targetIsland = 1;
    state.objective = "Posthaven village — quest board, upgrade stall, next parcels";
    state.parcels[10].status = "waiting"; state.parcels[10].from = 0; state.parcels[10].to = 2; state.parcels[10].availableAt = 0;
    state.parcels[11].status = "waiting"; state.parcels[11].from = 0; state.parcels[11].to = 10; state.parcels[11].availableAt = 0;
    const spots = [[-215, -6], [-168, 92], [128, -96], [300, -110], [-96, 178], [96, 186], [-262, 118]];
    state.npcs.slice(0, 7).forEach((npc, i) => {
      npc.x = post.x + spots[i][0]; npc.y = post.y + spots[i][1];
      npc.moving = i % 2 === 0; npc.walkPhase = i * 1.3;
    });
  }

  if (shot === "map") {
    state.tideTime = 64;
    state.dayTime = 300;
    p.mode = "foot";
    p.x = 848; p.y = 1402; p.angle = -0.68;
    state.boat.x = 938; state.boat.y = 1496; state.boat.angle = -0.68;
    state.cart.x = 742; state.cart.y = 1492; state.cart.angle = -0.68;
    state.camera.x = 962; state.camera.y = 1296; state.camera.zoom = 0.88;
    state.targetIsland = 1;
    state.objective = "12 isles · 48 parcels · 9 landmarks — gold roads drown at high tide";
    state.overlays.map = true;
  }
  for (const parcel of state.parcels) {
    if (parcel.status === "carried") parcel.takenAt = state.dayTime - 24;
  }
}
