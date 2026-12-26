// The world renderer: animated sea, organic isles each with its own
// terrain signature, causeways visibly drowning under foam over stone,
// a squall wall with a sharp leading edge that shoves the boat off its
// route, reef teeth revealed by lantern light, layered pale horizon
// islets, villages, oversized landmarks, route lines — the cover proof.
import { PALETTE, clamp, dist } from "./config.js";
import {
  ISLANDS, CAUSEWAYS, LANDMARKS, REEFS, ISLAND_TERRAIN, islandOutline,
  SUNKEN_DISTRICTS, SUNKEN_STRUCTURES, sunkenDistrictAt,
  islandRadiusAt, postOfficeOf, dockOf, landmarkPosition, grassTone,
  nearestIsland, terrainAt,
} from "./world.js";
import { tideLevelAt, causewaySubmergence, daylightAt, seabedExposure, seabedOpenAt } from "./tide.js";
import { currentAt } from "./vehicles.js";
import { carriedParcels, parcelsWaitingAt } from "./quests.js";
import {
  drawCourier, drawNpc, drawBoat, drawCart, drawHouse, drawPostOffice,
  drawTree, drawStall, drawLandmark, drawLabelPlate, roundRect,
  drawQuestBoard, drawUpgradeStall, drawWell, drawField, drawSignpost,
  drawLamp, drawBuoy, drawHarborCrane, drawTideCache, drawStormLantern,
} from "./sprites.js";
import { squallViewRadius, lanternGlowRadius, squallPush } from "./weather.js";
import { tideCacheAvailable, tideCacheLanternVisible } from "./buried-cache.js";
import { reefRevealed } from "./player.js";
import { UPGRADES, upgradePrice } from "./economy.js";

function traceOutline(ctx, island, scale = 1) {
  const points = islandOutline(island, 48);
  ctx.beginPath();
  points.forEach((point, i) => {
    const x = island.x + (point.x - island.x) * scale;
    const y = island.y + (point.y - island.y) * scale;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

function drawSea(ctx, state, view) {
  const grad = ctx.createLinearGradient(view.x, view.y, view.x, view.y + view.h);
  grad.addColorStop(0, "#0d6284");
  grad.addColorStop(0.55, PALETTE.sea);
  grad.addColorStop(1, "#0a4a68");
  ctx.fillStyle = grad;
  ctx.fillRect(view.x - 40, view.y - 40, view.w + 80, view.h + 80);
  // Pale far islets first, two layers deep: a paler ridge behind each
  // islet, a nearer hill with pine silhouettes — land the chart cannot
  // reach, so the world continues past every frame edge.
  for (const islet of state.decor.farIslets) {
    if (islet.x + islet.r < view.x || islet.x - islet.r > view.x + view.w ||
        islet.y + islet.r < view.y || islet.y - islet.r > view.y + view.h) continue;
    ctx.fillStyle = "rgba(165,205,205,0.42)";
    ctx.beginPath();
    ctx.ellipse(islet.x + islet.r * 0.34, islet.y - islet.r * 0.14,
      islet.r * 0.82, islet.r * 0.34, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(120,180,175,0.58)";
    ctx.beginPath();
    ctx.ellipse(islet.x, islet.y, islet.r, islet.r * 0.42, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(80,140,130,0.60)";
    ctx.beginPath();
    ctx.ellipse(islet.x - islet.r * 0.25, islet.y - islet.r * 0.16,
      islet.r * 0.55, islet.r * 0.30, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    // pine silhouettes on the ridge: distant land, not a teal smudge
    ctx.fillStyle = "rgba(46,96,88,0.65)";
    for (let i = 0; i < 5; i++) {
      const px = islet.x - islet.r * 0.55 + i * islet.r * 0.27;
      const py = islet.y - islet.r * (0.30 - Math.abs(i - 2) * 0.055);
      const ph = islet.r * 0.20;
      ctx.beginPath();
      ctx.moveTo(px, py - ph); ctx.lineTo(px - ph * 0.34, py); ctx.lineTo(px + ph * 0.34, py);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = "rgba(232,251,255,0.55)"; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(islet.x, islet.y + 4, islet.r * 1.04, islet.r * 0.16, 0, 0, Math.PI);
    ctx.stroke();
  }
  // layered waves: a deep swell band under bright foam caps, deterministic
  // grid so they never shimmer randomly between frames
  const step = 118;
  const startX = Math.floor(view.x / step) * step;
  const startY = Math.floor(view.y / step) * step;
  ctx.lineCap = "round";
  for (let gx = startX; gx < view.x + view.w + step; gx += step) {
    for (let gy = startY; gy < view.y + view.h + step; gy += step) {
      const seed = Math.sin(gx * 0.37 + gy * 0.91) * 40;
      const x = gx + seed + Math.sin(state.time * 0.9 + gx * 0.01 + gy * 0.013) * 9;
      const y = gy + Math.cos(seed) * 26;
      ctx.strokeStyle = "rgba(8,70,100,0.45)";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(x, y + 7, 21, Math.PI * 1.08, Math.PI * 1.72);
      ctx.stroke();
      ctx.strokeStyle = "rgba(190,240,255,0.5)";
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(x, y, 19, Math.PI * 1.08, Math.PI * 1.72);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + 38, y + 24, 12, Math.PI * 1.1, Math.PI * 1.7);
      ctx.stroke();
      if (Math.sin(gx * 1.7 + gy * 2.3) > 0.55) {
        ctx.fillStyle = "rgba(232,251,255,0.75)";
        ctx.beginPath();
        ctx.ellipse(x - 24, y + 16, 13, 4.5, -0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // current arrows once the chart is owned (or while sailing, faintly)
  if (!state.minimalHud && (state.upgrades.currentMap > 0 || state.player.mode === "boat")) {
    // fat cyan arrows with a dark casing: the current is a road, draw it so
    for (let gx = startX + 60; gx < view.x + view.w; gx += 230) {
      for (let gy = startY + 60; gy < view.y + view.h; gy += 230) {
        const current = currentAt(gx, gy);
        const strength = Math.hypot(current.x, current.y);
        if (strength < 7) continue;
        const angle = Math.atan2(current.y, current.x);
        const len = 74 + strength * 1.5;
        ctx.lineCap = "round";
        for (const [style, width] of [["rgba(8,70,100,0.55)", 13], ["rgba(125,240,255,0.95)", 7.5]]) {
          ctx.strokeStyle = style; ctx.fillStyle = style; ctx.lineWidth = width;
          ctx.beginPath();
          ctx.moveTo(gx - Math.cos(angle) * len / 2, gy - Math.sin(angle) * len / 2);
          ctx.lineTo(gx + Math.cos(angle) * len / 2, gy + Math.sin(angle) * len / 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(gx + Math.cos(angle) * (len / 2 + 24), gy + Math.sin(angle) * (len / 2 + 24));
          ctx.lineTo(gx + Math.cos(angle + 2.6) * 26, gy + Math.sin(angle + 2.6) * 26);
          ctx.lineTo(gx + Math.cos(angle - 2.6) * 26, gy + Math.sin(angle - 2.6) * 26);
          ctx.closePath(); ctx.fill();
        }
      }
    }
  }
  // jumping fish
  ctx.strokeStyle = "rgba(232,251,255,0.9)";
  ctx.lineWidth = 3;
  for (const fish of state.fish) {
    const lift = Math.sin(fish.t * Math.PI) * 26;
    ctx.beginPath();
    ctx.arc(fish.x, fish.y - lift, 10, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath(); ctx.ellipse(fish.x, fish.y, 15, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
  }
}

// One ruin structure with a long south-east shadow: broken towers and
// the gate are the skyline the sea gives back at extreme low water.
function drawRuin(ctx, ruin, exposure, time) {
  const alpha = 0.30 + exposure * 0.70;
  const stone = `rgba(128,114,92,${alpha})`;
  const stoneDark = `rgba(70,62,50,${alpha})`;
  const stoneLight = `rgba(196,184,156,${alpha})`;
  ctx.save();
  ctx.translate(ruin.x, ruin.y);
  // long shadow, the height cue a top-down frame otherwise lacks
  ctx.fillStyle = `rgba(30,60,70,${0.34 * exposure + 0.08})`;
  ctx.beginPath();
  ctx.ellipse(ruin.h * 0.42, 16, ruin.h * 0.55, 15, 0.18, 0, Math.PI * 2);
  ctx.fill();
  if (ruin.kind === "tower") {
    const w = 68, h = ruin.h;
    ctx.fillStyle = stoneDark;
    ctx.beginPath();
    ctx.moveTo(-w / 2, 8); ctx.lineTo(-w / 2 + 7, -h);
    ctx.lineTo(-8, -h + 26); ctx.lineTo(10, -h + 8);
    ctx.lineTo(w / 2 - 6, -h + 34); ctx.lineTo(w / 2, 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = stone;
    ctx.fillRect(-w / 2, -h * 0.55, w, h * 0.55 + 8);
    ctx.fillStyle = stoneLight;
    ctx.fillRect(-w / 2, -h * 0.55, 13, h * 0.55 + 8);
    ctx.fillStyle = `rgba(40,52,58,${alpha})`;
    for (let i = 0; i < 3; i++) {
      roundRect(ctx, -11, -h * (0.78 - i * 0.22), 22, 30, 10); ctx.fill();
    }
    // seaweed + barnacle band where the waterline usually sits
    ctx.fillStyle = `rgba(46,120,84,${alpha})`;
    ctx.fillRect(-w / 2, -34, w, 15);
  } else if (ruin.kind === "gate") {
    const h = ruin.h;
    ctx.fillStyle = stoneDark;
    ctx.fillRect(-86, -h, 34, h + 10);
    ctx.fillRect(52, -h + 22, 34, h - 12);
    ctx.fillStyle = stone;
    ctx.fillRect(-96, -h - 22, 192, 30);
    ctx.fillStyle = stoneLight;
    ctx.fillRect(-96, -h - 22, 192, 10);
    ctx.fillStyle = `rgba(255,200,69,${alpha})`;
    ctx.beginPath(); ctx.arc(0, -h - 7, 9, 0, Math.PI * 2); ctx.fill();
    // open archway between the gate posts: walk through, not a slab
    ctx.fillStyle = `rgba(52,64,66,${alpha * 0.55})`;
    ctx.beginPath();
    ctx.moveTo(-42, 10); ctx.lineTo(-42, -h + 44);
    ctx.quadraticCurveTo(0, -h - 2, 42, -h + 44);
    ctx.lineTo(42, 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(46,120,84,${alpha})`;
    ctx.fillRect(-86, -30, 34, 13); ctx.fillRect(52, -30, 34, 13);
  } else if (ruin.kind === "market") {
    // stone market stalls: column rows under a broken slab roof
    for (let i = -2; i <= 2; i++) {
      ctx.fillStyle = i % 2 ? stone : stoneLight;
      ctx.fillRect(i * 34 - 8, -ruin.h, 16, ruin.h);
    }
    ctx.fillStyle = stoneDark;
    ctx.save(); ctx.rotate(-0.045);
    ctx.fillRect(-104, -ruin.h - 20, 128, 20);
    ctx.fillRect(38, -ruin.h - 14, 66, 16);
    ctx.restore();
    ctx.strokeStyle = stoneDark; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-88, -ruin.h + 6); ctx.lineTo(88, -ruin.h + 6); ctx.stroke();
    ctx.fillStyle = `rgba(255,200,69,${0.75 * alpha})`;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(-58 + i * 38, -16 - (i % 2) * 8, 8, 0, Math.PI * 2); ctx.fill();
    }
  } else if (ruin.kind === "columns") {
    for (let i = 0; i < 4; i++) {
      const cx = -66 + i * 44;
      const ch = ruin.h * (i === 2 ? 0.45 : 0.8 + (i % 2) * 0.2);
      ctx.fillStyle = stone;
      ctx.fillRect(cx - 11, -ch, 22, ch);
      ctx.fillStyle = stoneLight;
      ctx.fillRect(cx - 15, -ch - 9, 30, 11);
    }
    ctx.fillStyle = stoneDark;
    ctx.save(); ctx.translate(30, 12); ctx.rotate(0.5);
    ctx.fillRect(-40, -9, 80, 18); ctx.restore();
  } else { // roofless house: walls, doorway, drowned hearth
    const w = 92, h = ruin.h;
    ctx.fillStyle = stone;
    ctx.fillRect(-w / 2, -h, w, h);
    ctx.fillStyle = stoneDark;
    ctx.fillRect(-w / 2, -h, w, 13);
    ctx.fillRect(w / 2 - 14, -h, 14, h);
    ctx.fillStyle = `rgba(52,64,66,${alpha})`;
    ctx.fillRect(-13, -42, 26, 42);
    ctx.fillRect(-36, -h + 22, 20, 24);
    ctx.fillRect(18, -h + 22, 20, 24);
    ctx.fillStyle = `rgba(46,120,84,${alpha})`;
    ctx.fillRect(-w / 2, -22, w, 11);
  }
  ctx.restore();
}

// The seabed districts: wet sand + stone streets emerge as the tide
// falls; a foam tide-wall rings the exposed ground and visibly
// advances as the window closes. Under a high sea only ghost
// silhouettes and tower tips show — the city is still down there.
function drawSunkenDistricts(ctx, state, view) {
  const exposure = seabedExposure(state.tideTime);
  const open = seabedOpenAt(state.tideTime);
  for (const d of SUNKEN_DISTRICTS) {
    if (d.x + d.rx < view.x || d.x - d.rx > view.x + view.w ||
        d.y + d.ry < view.y || d.y - d.ry > view.y + view.h) continue;
    ctx.save();
    ctx.translate(d.x, d.y); ctx.rotate(d.rot);
    if (exposure > 0.04) {
      // exposed seabed: pale wet sand over darker mud, stone streets
      ctx.fillStyle = `rgba(203,178,122,${0.25 + exposure * 0.75})`;
      ctx.beginPath(); ctx.ellipse(0, 0, d.rx, d.ry, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(160,132,88,${exposure * 0.55})`;
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4 + d.id;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * d.rx * 0.55, Math.sin(a) * d.ry * 0.55,
          d.rx * 0.30, d.ry * 0.24, a, 0, Math.PI * 2);
        ctx.fill();
      }
      // stone street cross + plaza ring: a city plan, not a sandbar
      ctx.strokeStyle = `rgba(122,112,92,${0.35 + exposure * 0.6})`;
      ctx.lineCap = "round";
      ctx.lineWidth = 30;
      ctx.beginPath(); ctx.moveTo(-d.rx * 0.92, 0); ctx.lineTo(d.rx * 0.92, 0); ctx.stroke();
      ctx.lineWidth = 24;
      ctx.beginPath(); ctx.moveTo(0, -d.ry * 0.9); ctx.lineTo(0, d.ry * 0.9); ctx.stroke();
      ctx.strokeStyle = `rgba(90,82,66,${exposure * 0.8})`;
      ctx.lineWidth = 5;
      for (let i = -6; i <= 6; i++) {
        ctx.beginPath();
        ctx.moveTo(i * d.rx * 0.14, -17); ctx.lineTo(i * d.rx * 0.14, 17); ctx.stroke();
      }
      ctx.beginPath();
      ctx.ellipse(0, 0, d.rx * 0.34, d.ry * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
      // tide pools left in the streets
      ctx.fillStyle = `rgba(57,181,196,${exposure * 0.8})`;
      for (let i = 0; i < 6; i++) {
        const a = i * 1.9 + d.id * 2;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * d.rx * 0.68, Math.sin(a) * d.ry * 0.66,
          44, 17, a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // foam tide-wall on the exposed edge: thick, bright, advancing
    ctx.strokeStyle = `rgba(255,255,255,${open ? 0.95 : 0.45})`;
    ctx.lineWidth = open ? 13 : 6;
    ctx.setLineDash([46, 26]);
    ctx.lineDashOffset = -state.time * 46;
    ctx.beginPath(); ctx.ellipse(0, 0, d.rx + 8, d.ry + 8, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  // structures + caches, south-sorted so towers overlap streets right
  const ruins = SUNKEN_STRUCTURES
    .filter((r) => r.x > view.x - 160 && r.x < view.x + view.w + 160
      && r.y > view.y - 260 && r.y < view.y + view.h + 120)
    .sort((a, b) => a.y - b.y);
  for (const ruin of ruins) drawRuin(ctx, ruin, exposure, state.time);
  if (open) {
    for (const cache of state.sunkenCaches || []) {
      if (cache.collectedCycle === Math.floor(state.tideTime / 240)) continue;
      if (cache.x < view.x || cache.x > view.x + view.w
        || cache.y < view.y || cache.y > view.y + view.h) continue;
      const glint = 0.6 + Math.sin(state.time * 4 + cache.id * 1.7) * 0.4;
      ctx.save();
      ctx.translate(cache.x, cache.y);
      ctx.fillStyle = "rgba(30,60,70,0.35)";
      ctx.beginPath(); ctx.ellipse(8, 12, 30, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#8a5a2b";
      roundRect(ctx, -24, -16, 48, 30, 5); ctx.fill();
      ctx.fillStyle = "#ffc845";
      roundRect(ctx, -24, -24, 48, 13, 6); ctx.fill();
      ctx.fillStyle = "#7a4a14";
      ctx.fillRect(-4, -24, 8, 38);
      ctx.fillStyle = `rgba(255,246,180,${glint})`;
      ctx.beginPath(); ctx.arc(0, -34, 7, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
}

function drawCauseway(ctx, state, causeway) {
  const a = ISLANDS[causeway.a], b = ISLANDS[causeway.b];
  const submerged = causewaySubmergence(causeway, state.tideTime);
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const length = dist(a.x, a.y, b.x, b.y);
  const stones = Math.floor(length / 44);
  // A stone is buried only once it is well inside an isle's grass; the
  // road runs visibly across sand and shallows right up to the village.
  const buried = (x, y) => [a, b].some((isle) => {
    const dx = x - isle.x, dy = (y - isle.y) / 0.86;
    return Math.hypot(dx, dy) < islandRadiusAt(isle, Math.atan2(dy, dx)) * 0.84;
  });
  for (let i = 0; i <= stones; i++) {
    const t = i / stones;
    // The middle drowns first: submergence bites deepest mid-causeway.
    const localDepth = submerged * (0.68 + 0.72 * Math.sin(t * Math.PI));
    const x = a.x + (b.x - a.x) * t + Math.sin(i * 2.7) * 5;
    const y = a.y + (b.y - a.y) * t + Math.cos(i * 2.1) * 4;
    if (buried(x, y)) continue;
    const wet = clamp(localDepth, 0, 1.25);
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle);
    // The stone slab is ALWAYS there — dry it glows golden, drowning it
    // darkens, fully under it is a dark ghost under translucent sea.
    // Foam breaks OVER the stone; the road never just vanishes.
    ctx.fillStyle = "rgba(10,50,66,0.40)";
    roundRect(ctx, -30, -24, 60, 66, 11); ctx.fill();
    ctx.fillStyle = wet > 0.85 ? "#3d5a63" : wet > 0.55 ? "#5d6a63"
      : wet > 0.32 ? "#9a8458" : "#dcb96e";
    roundRect(ctx, -30, -33, 60, 66, 11); ctx.fill();
    if (wet <= 0.32) {
      ctx.fillStyle = "#f2d492";
      roundRect(ctx, -30, -33, 60, 24, 11); ctx.fill();
      ctx.fillStyle = "rgba(160,110,40,0.55)";
      ctx.beginPath(); ctx.arc(-14, 12, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(16, 22, 4, 0, Math.PI * 2); ctx.fill();
    }
    // Sea wash sheet climbing over the slab as submergence grows.
    if (wet > 0.22) {
      ctx.fillStyle = `rgba(57,181,196,${0.24 + Math.min(wet, 1) * 0.42})`;
      roundRect(ctx, -30, -33, 60, 66, 11); ctx.fill();
    }
    ctx.strokeStyle = "rgba(70,50,25,0.5)"; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-10, -33); ctx.lineTo(-10, 33);
    ctx.moveTo(14, -33); ctx.lineTo(14, 33);
    ctx.stroke();
    // Foam crest breaking along BOTH long edges of the drowning road:
    // white water over stone, readable shrunk, no caption needed.
    if (wet > 0.30) {
      const foamA = 0.55 + Math.min(wet, 1) * 0.45;
      ctx.strokeStyle = `rgba(255,255,255,${foamA})`;
      ctx.lineCap = "round";
      for (const edge of [-31, 31]) {
        ctx.lineWidth = 9 + Math.min(wet, 1) * 6;
        ctx.beginPath();
        for (let k = 0; k <= 4; k++) {
          const fx = -30 + k * 15;
          const fy = edge + Math.sin(state.time * 3 + i * 1.7 + k * 1.9) * 4;
          if (k === 0) ctx.moveTo(fx, fy); else ctx.lineTo(fx, fy);
        }
        ctx.stroke();
      }
      // foam sheet + bubbles across the slab top
      ctx.fillStyle = `rgba(255,255,255,${0.3 + Math.min(wet, 1) * 0.45})`;
      ctx.beginPath();
      ctx.ellipse(0, 6, 34, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      for (let k = 0; k < 4; k++) {
        const bx = -20 + ((i * 17 + k * 23) % 42);
        const by = -22 + ((i * 11 + k * 19) % 46);
        ctx.beginPath(); ctx.arc(bx, by, 3 + (k % 3), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }
  // warning posts at both ends, lamp reddens as the road drowns
  for (const end of [0.16, 0.84]) {
    const x = a.x + (b.x - a.x) * end;
    const y = a.y + (b.y - a.y) * end - 40;
    if (buried(x, y + 40)) continue;
    ctx.strokeStyle = "#5d3d1c"; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x, y + 30); ctx.lineTo(x, y - 12); ctx.stroke();
    ctx.fillStyle = submerged > 0.7 ? PALETTE.danger : submerged > 0.35 ? PALETTE.gold : PALETTE.good;
    ctx.beginPath(); ctx.arc(x, y - 18, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,246,223,0.8)"; ctx.lineWidth = 2; ctx.stroke();
  }
}

function drawIsland(ctx, state, island) {
  const tide = tideLevelAt(state.tideTime);
  // shallow halo + foam ring that breathes with the tide
  traceOutline(ctx, island, 1.16 + tide * 0.02);
  ctx.fillStyle = "rgba(57,181,196,0.5)"; ctx.fill();
  // southern cliff shadow: the island stands UP out of the sea, it does
  // not float on it. Offset dark outline first, then the lit shore.
  ctx.save();
  ctx.translate(10, 26);
  traceOutline(ctx, island, 1.0);
  ctx.fillStyle = "rgba(24,74,66,0.85)"; ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(5, 13);
  traceOutline(ctx, island, 1.0);
  ctx.fillStyle = "#b98d4f"; ctx.fill();
  ctx.restore();
  traceOutline(ctx, island, 1.05);
  ctx.strokeStyle = `rgba(232,251,255,${0.55 + Math.sin(state.time * 1.8 + island.id) * 0.18})`;
  ctx.lineWidth = 6; ctx.stroke();
  // sand then grass, same outline the map uses
  traceOutline(ctx, island, 1.0);
  ctx.fillStyle = PALETTE.sand; ctx.fill();
  traceOutline(ctx, island, 0.87);
  ctx.fillStyle = grassTone(island); ctx.fill();
  // hill shading: a darker south-east slope and a lit north-west crown
  ctx.save();
  traceOutline(ctx, island, 0.87);
  ctx.clip();
  ctx.fillStyle = "rgba(20,80,40,0.28)";
  ctx.beginPath();
  ctx.ellipse(island.x + island.r * 0.34, island.y + island.r * 0.30,
    island.r * 0.72, island.r * 0.52, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,220,0.20)";
  ctx.beginPath();
  ctx.ellipse(island.x - island.r * 0.30, island.y - island.r * 0.34,
    island.r * 0.58, island.r * 0.40, -0.4, 0, Math.PI * 2);
  ctx.fill();
  // grass texture: deterministic tufts and worn patches, never flat green
  ctx.strokeStyle = "rgba(24,90,40,0.5)";
  ctx.lineWidth = 2.6; ctx.lineCap = "round";
  for (let i = 0; i < 46; i++) {
    const a = i * 2.399 + island.id * 1.7;
    const rr = island.r * (0.18 + ((i * 37) % 68) / 100);
    const gx = island.x + Math.cos(a) * rr;
    const gy = island.y + Math.sin(a) * rr * 0.84;
    ctx.beginPath();
    ctx.moveTo(gx - 5, gy + 4); ctx.lineTo(gx - 2, gy - 6);
    ctx.moveTo(gx + 2, gy + 4); ctx.lineTo(gx + 5, gy - 7);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(223,186,114,0.35)";
  for (let i = 0; i < 7; i++) {
    const a = i * 1.93 + island.id;
    const rr = island.r * (0.3 + ((i * 29) % 50) / 100);
    ctx.beginPath();
    ctx.ellipse(island.x + Math.cos(a) * rr, island.y + Math.sin(a) * rr * 0.84,
      26 + (i % 3) * 12, 12 + (i % 2) * 6, a, 0, Math.PI * 2);
    ctx.fill();
  }
  // Terrain signature: each isle's famous ground, painted inside the
  // shore so no two islands are the same green blob — Brinewick's white
  // salt pans, Kelpford's dark kelp, Wreckshore's grey rock, Shellhaven's
  // pink shell sand, Ternwick's wheat, Whalecall's teal lagoon...
  const signature = ISLAND_TERRAIN[island.id].signature;
  const patch = (dx, dy, rx, ry, style, rot = 0) => {
    ctx.fillStyle = style;
    ctx.beginPath();
    ctx.ellipse(island.x + dx * island.r, island.y + dy * island.r, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
  };
  if (signature === "salt-pans") {
    for (let i = 0; i < 6; i++) {
      const px = island.x + (-0.52 + (i % 3) * 0.42) * island.r;
      const py = island.y + (-0.34 + Math.floor(i / 3) * 0.5) * island.r;
      ctx.fillStyle = "rgba(255,255,252,0.97)";
      roundRect(ctx, px - 62, py - 36, 124, 72, 8); ctx.fill();
      ctx.strokeStyle = "rgba(170,150,110,0.8)"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "rgba(190,230,240,0.75)";
      roundRect(ctx, px - 40, py - 20, 80, 40, 6); ctx.fill();
    }
  } else if (signature === "kelp") {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + 0.7;
      patch(Math.cos(a) * 0.55, Math.sin(a) * 0.46, 78, 44, "rgba(10,52,28,0.72)", a);
    }
    ctx.strokeStyle = "rgba(20,70,38,0.7)"; ctx.lineWidth = 5; ctx.lineCap = "round";
    for (let i = 0; i < 12; i++) {
      const a = i * 1.93;
      const gx = island.x + Math.cos(a) * island.r * 0.62;
      const gy = island.y + Math.sin(a) * island.r * 0.52;
      ctx.beginPath(); ctx.moveTo(gx, gy + 16);
      ctx.quadraticCurveTo(gx + 8, gy - 6, gx - 4, gy - 26); ctx.stroke();
    }
  } else if (signature === "wheat") {
    for (let i = 0; i < 5; i++) {
      patch(-0.45 + (i % 3) * 0.4, -0.3 + Math.floor(i / 3) * 0.52, 74, 42, "rgba(214,178,84,0.75)", i * 0.4);
    }
  } else if (signature === "shell-sand") {
    patch(0, 0, island.r * 0.80, island.r * 0.58, "rgba(255,190,212,0.75)");
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    for (let i = 0; i < 16; i++) {
      const a = i * 2.399;
      ctx.beginPath();
      ctx.arc(island.x + Math.cos(a) * island.r * 0.55,
        island.y + Math.sin(a) * island.r * 0.44, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (signature === "lagoon") {
    patch(0.28, 0.3, island.r * 0.42, island.r * 0.26, "rgba(57,181,196,0.75)");
    patch(0.28, 0.3, island.r * 0.3, island.r * 0.17, "rgba(125,240,255,0.7)");
  } else if (signature === "rocky" || signature === "wreck-rock" || signature === "grey-rock") {
    // rust brown on Wreckshore, pale grey on Stonewick/Gullrock
    const rock = signature === "wreck-rock" ? "rgba(94,44,24,0.78)" : "rgba(96,108,120,0.78)";
    const rockHi = signature === "wreck-rock" ? "rgba(214,120,64,0.7)" : "rgba(205,216,224,0.75)";
    for (let i = 0; i < 9; i++) {
      const a = i * 2.1 + island.id;
      patch(Math.cos(a) * 0.58, Math.sin(a) * 0.48, 62, 36, rock, a);
      patch(Math.cos(a) * 0.58 - 0.04, Math.sin(a) * 0.48 - 0.04, 34, 18, rockHi, a);
    }
  } else if (signature === "market") {
    const tentColors = ["#ff6b57", "#ffc845", "#39b5c4", "#7cc46a", "#ff8fab", "#fff6df"];
    for (let i = 0; i < 6; i++) {
      const px = island.x + (-0.5 + (i % 3) * 0.42) * island.r;
      const py = island.y + (0.18 + Math.floor(i / 3) * 0.34) * island.r;
      ctx.fillStyle = tentColors[i];
      ctx.beginPath();
      ctx.moveTo(px - 34, py + 18); ctx.lineTo(px, py - 26); ctx.lineTo(px + 34, py + 18);
      ctx.closePath(); ctx.fill();
    }
  } else if (signature === "stone-plaza" || signature === "plaza") {
    patch(0, 0.05, island.r * 0.46, island.r * 0.3, "rgba(216,201,168,0.65)");
    ctx.strokeStyle = "rgba(150,130,95,0.55)"; ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(island.x, island.y + island.r * 0.05,
        island.r * (0.46 - Math.abs(i) * 0.07), island.r * (0.3 - Math.abs(i) * 0.045), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (signature === "lanterns") {
    ctx.fillStyle = "rgba(255,200,69,0.95)";
    for (let i = 0; i < 14; i++) {
      const a = i * 2.399;
      ctx.beginPath();
      ctx.arc(island.x + Math.cos(a) * island.r * 0.6,
        island.y + Math.sin(a) * island.r * 0.5, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  traceOutline(ctx, island, 0.60);
  ctx.fillStyle = "rgba(255,255,255,0.08)"; ctx.fill();
  // village path cross: worn dirt with a darker edge, trodden by couriers
  const post = postOfficeOf(island);
  ctx.lineCap = "round";
  for (const [style, width] of [["rgba(150,105,55,0.8)", 30], ["rgba(238,205,140,0.95)", 22]]) {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(island.x - island.r * 0.72, island.y + island.r * 0.3);
    ctx.quadraticCurveTo(post.x, post.y, island.x + island.r * 0.7, island.y - island.r * 0.22);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(island.x - island.r * 0.2, island.y - island.r * 0.68);
    ctx.quadraticCurveTo(post.x + 30, post.y - 20, island.x + island.r * 0.3, island.y + island.r * 0.66);
    ctx.stroke();
  }
  // dock planks
  const dock = dockOf(island);
  ctx.save();
  ctx.translate(dock.x, dock.y); ctx.rotate(dock.angle);
  ctx.fillStyle = "#9a6a35";
  roundRect(ctx, -58, -13, 92, 26, 4); ctx.fill();
  ctx.strokeStyle = "#6e4520"; ctx.lineWidth = 2.4;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath(); ctx.moveTo(-52 + i * 16, -13); ctx.lineTo(-52 + i * 16, 13); ctx.stroke();
  }
  ctx.restore();
}

function drawRouteLine(ctx, state) {
  const targetId = state.targetIsland;
  if (targetId === null || targetId === undefined) return;
  const target = ISLANDS[targetId];
  const post = postOfficeOf(target);
  const p = state.player;
  const angle = Math.atan2(post.y - p.y, post.x - p.x);
  const length = dist(p.x, p.y, post.x, post.y);
  ctx.save();
  ctx.lineCap = "round";
  // white casing under a thick red dashed route: reads at thumbnail size
  // The route starts a clear gap ahead of the courier: dashes and the
  // first arrowhead never pierce the courier or the sail beside him.
  const startX = p.x + Math.cos(angle) * 112, startY = p.y + Math.sin(angle) * 112;
  ctx.setLineDash([30, 20]);
  ctx.lineDashOffset = -state.time * 60;
  ctx.strokeStyle = "rgba(255,246,223,0.95)";
  ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(startX, startY); ctx.lineTo(post.x, post.y); ctx.stroke();
  ctx.strokeStyle = "#e8321e";
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(startX, startY); ctx.lineTo(post.x, post.y); ctx.stroke();
  ctx.setLineDash([]);
  // arrowheads marching toward the destination flag
  ctx.fillStyle = "#e8321e";
  ctx.strokeStyle = "rgba(255,246,223,0.95)"; ctx.lineWidth = 3;
  for (let d = 210; length > 420 && d < length - 60; d += 190) {
    const ax = p.x + Math.cos(angle) * d, ay = p.y + Math.sin(angle) * d;
    ctx.beginPath();
    ctx.moveTo(ax + Math.cos(angle) * 26, ay + Math.sin(angle) * 26);
    ctx.lineTo(ax + Math.cos(angle + 2.55) * 22, ay + Math.sin(angle + 2.55) * 22);
    ctx.lineTo(ax + Math.cos(angle - 2.55) * 22, ay + Math.sin(angle - 2.55) * 22);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  // Destination off-frame: an edge arrow points the way instead of a
  // flag clipped by the screen border.
  const cam = state.camera;
  const destSx = 640 + (post.x - cam.x) * cam.zoom;
  const destSy = 360 + (post.y - cam.y) * cam.zoom;
  if (destSx < 70 || destSx > 1210 || destSy < 90 || destSy > 640) {
    const edgeX = clamp(destSx, 64, 1216);
    const edgeY = clamp(destSy, 110, 620);
    const edgeWorld = {
      x: cam.x + (edgeX - 640) / cam.zoom,
      y: cam.y + (edgeY - 360) / cam.zoom,
    };
    ctx.save();
    ctx.translate(edgeWorld.x, edgeWorld.y);
    ctx.rotate(angle);
    ctx.fillStyle = "#e8321e";
    ctx.strokeStyle = "rgba(255,246,223,0.95)"; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(38, 0); ctx.lineTo(-22, 26); ctx.lineTo(-8, 0); ctx.lineTo(-22, -26);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    return;
  }
  // pulsing destination ring + big flag
  const pulse = 42 + Math.sin(state.time * 4) * 8;
  ctx.strokeStyle = "#e8321e"; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.ellipse(post.x, post.y + 40, pulse, pulse * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "#5d3d1c"; ctx.lineWidth = 6; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(post.x + 52, post.y + 38); ctx.lineTo(post.x + 52, post.y - 58); ctx.stroke();
  ctx.fillStyle = "#e8321e";
  ctx.strokeStyle = "rgba(255,246,223,0.95)"; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(post.x + 52, post.y - 58);
  ctx.lineTo(post.x + 112, post.y - 40);
  ctx.lineTo(post.x + 52, post.y - 20);
  ctx.closePath(); ctx.fill(); ctx.stroke();
}

export function drawWorld(ctx, state) {
  const { camera } = state;
  const view = {
    x: camera.x - 660 / camera.zoom, y: camera.y - 380 / camera.zoom,
    w: 1320 / camera.zoom, h: 760 / camera.zoom,
  };
  ctx.save();
  ctx.translate(640, 360);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  drawSea(ctx, state, view);
  drawSunkenDistricts(ctx, state, view);
  const visibleIslands = ISLANDS.filter((i) =>
    i.x + i.r * 1.3 > view.x && i.x - i.r * 1.3 < view.x + view.w &&
    i.y + i.r * 1.3 > view.y && i.y - i.r * 1.3 < view.y + view.h);
  for (const island of visibleIslands) drawIsland(ctx, state, island);
  // Causeways over the sand ring and shallows: the road visibly runs
  // from village to village, drowning in the middle.
  for (const causeway of CAUSEWAYS) drawCauseway(ctx, state, causeway);

  // The squall front itself: a marching WALL of dark cloud with a sharp
  // pale leading edge and a rain curtain behind it — visible long before
  // it hits, and unmistakably a front, not a stain on the sea.
  const front = state.weather.front;
  if (front && Math.hypot(front.x - camera.x, front.y - camera.y) < front.radius + 1100) {
    ctx.save();
    ctx.translate(front.x, front.y);
    ctx.rotate(front.angle);
    const R = front.radius;
    // rain curtain: darkens only BEHIND the leading edge (west side)
    const curtain = ctx.createLinearGradient(R * 0.55, 0, -R, 0);
    curtain.addColorStop(0, "rgba(52,76,102,0.06)");
    curtain.addColorStop(0.35, "rgba(44,68,96,0.46)");
    curtain.addColorStop(1, "rgba(32,54,82,0.62)");
    ctx.fillStyle = curtain;
    ctx.beginPath();
    ctx.ellipse(0, 0, R, R * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    // cloud bank: puffs clustered along the curved leading edge, each
    // with a lit top — a wall you can point at, not scattered ovals
    for (let i = 0; i < 16; i++) {
      const a = -1.25 + i * (2.5 / 15);
      const px = Math.cos(a) * R * 0.88;
      const py = Math.sin(a) * R * 0.72;
      const pr = 105 + ((i * 53) % 70);
      ctx.fillStyle = i % 3 === 0 ? "rgba(28,48,72,0.88)" : "rgba(44,68,96,0.84)";
      ctx.beginPath();
      ctx.ellipse(px - pr * 0.35, py, pr, pr * 0.58, a * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(215,232,245,0.5)";
      ctx.beginPath();
      ctx.ellipse(px - pr * 0.55, py - pr * 0.36, pr * 0.58, pr * 0.27, a * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    // second rank behind the wall, darker and lower
    for (let i = 0; i < 10; i++) {
      const a = -1.1 + i * (2.2 / 9);
      const px = Math.cos(a) * R * 0.55 - R * 0.22;
      const py = Math.sin(a) * R * 0.62;
      const pr = 120 + ((i * 41) % 80);
      ctx.fillStyle = "rgba(30,50,74,0.55)";
      ctx.beginPath();
      ctx.ellipse(px, py, pr, pr * 0.52, a * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // sharp pale leading edge line + whitecaps whipped up along it
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = 9; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.ellipse(0, 0, R * 0.94, R * 0.76, 0, -1.15, 1.15);
    ctx.stroke();
    ctx.lineWidth = 5;
    for (let i = 0; i < 12; i++) {
      const a = -1.1 + i * 0.2;
      const px = Math.cos(a) * R * 1.0;
      const py = Math.sin(a) * R * 0.82;
      ctx.beginPath();
      ctx.arc(px, py, 27, Math.PI * 1.05, Math.PI * 1.75);
      ctx.stroke();
    }
    ctx.restore();
  }

  // decoration, sorted loosely by y so roofs overlap naturally
  const near = (e) => e.x > view.x - 90 && e.x < view.x + view.w + 90 && e.y > view.y - 120 && e.y < view.y + view.h + 90;
  for (const flower of state.decor.flowers) {
    if (!near(flower)) continue;
    ctx.fillStyle = flower.color;
    ctx.beginPath(); ctx.arc(flower.x, flower.y, 4, 0, Math.PI * 2); ctx.fill();
  }
  for (const rock of state.decor.rocks) {
    if (!near(rock)) continue;
    ctx.fillStyle = "#8d9299";
    ctx.beginPath(); ctx.ellipse(rock.x, rock.y, rock.s, rock.s * 0.62, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.beginPath(); ctx.ellipse(rock.x - rock.s * 0.3, rock.y - rock.s * 0.25, rock.s * 0.4, rock.s * 0.22, 0.4, 0, Math.PI * 2); ctx.fill();
  }

  for (const field of state.decor.fields) if (near(field)) drawField(ctx, field);
  for (const buoy of state.decor.buoys) if (near(buoy)) drawBuoy(ctx, buoy, state.time);
  // Reef teeth in the channels: a faint submerged shadow always, sharp
  // rock teeth + foam + warning ring once revealed by lantern or chart.
  let nearestReef = null, nearestReefD = Infinity, reefLabel = null;
  for (const reef of REEFS) {
    const d = dist(state.player.x, state.player.y, reef.x, reef.y);
    if (d < nearestReefD) { nearestReefD = d; nearestReef = reef; }
  }
  for (const reef of REEFS) {
    if (!near(reef)) continue;
    const revealed = !state.minimalHud && reefRevealed(state, reef);
    ctx.fillStyle = revealed ? "rgba(24,52,66,0.55)" : "rgba(24,52,66,0.30)";
    ctx.beginPath();
    ctx.ellipse(reef.x, reef.y + 8, reef.r, reef.r * 0.42, 0.3, 0, Math.PI * 2);
    ctx.fill();
    if (revealed) {
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4 + reef.x * 0.01;
        const rx = reef.x + Math.cos(a) * reef.r * 0.55;
        const ry = reef.y + Math.sin(a) * reef.r * 0.34;
        const rh = 26 + (i % 3) * 13;
        ctx.fillStyle = i % 2 ? "#5d6a72" : "#78858e";
        ctx.beginPath();
        ctx.moveTo(rx - 17, ry + 12); ctx.lineTo(rx, ry - rh); ctx.lineTo(rx + 17, ry + 12);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.75)";
        ctx.beginPath();
        ctx.moveTo(rx - 6, ry - rh + 12); ctx.lineTo(rx, ry - rh); ctx.lineTo(rx + 6, ry - rh + 12);
        ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = "rgba(255,209,102,0.9)"; ctx.lineWidth = 4;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.ellipse(reef.x, reef.y + 6, reef.r + 12, (reef.r + 12) * 0.46, 0.3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (reef === nearestReef && nearestReefD < 460) {
        const labelX = reef.x - 150, labelY = reef.y + 42;
        const labelSy = 360 + (labelY - camera.y) * camera.zoom;
        const labelSx = 640 + (labelX - camera.x) * camera.zoom;
        if (labelSy > 40 && labelSy < 655 && labelSx > 90 && labelSx < 1190) {
          const lanternLit = state.weather.squall > 0.06 && (state.upgrades.lantern || 0) > 0;
          reefLabel = {
            x: labelX, y: labelY,
            text: lanternLit ? "⚠ reef — lantern light" : "⚠ reef — chart marks it",
          };
        }
      }
    }
  }
  if (!state.minimalHud) drawRouteLine(ctx, state);
  // Drift trail: the boat's real foam path, curving where wind, current
  // and squall push bent it away from the red route line.
  for (const point of state.trail || []) {
    ctx.fillStyle = `rgba(10,74,104,${0.45 * point.life})`;
    ctx.beginPath();
    ctx.ellipse(point.x, point.y + 12, 34 * point.life + 10, 13 * point.life + 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${0.85 * point.life})`;
    ctx.beginPath();
    ctx.ellipse(point.x, point.y + 10, 30 * point.life + 8, 11 * point.life + 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Squall push arrows: three fat arrows shoving the hull downwind,
  // sized by the real force squallPush applies this frame.
  const push = squallPush(state, state.player.x, state.player.y);
  if (state.player.mode === "boat" && push.intensity > 0.18) {
    const pushAngle = Math.atan2(push.y, push.x);
    const pushLen = 90 + push.intensity * 130;
    ctx.lineCap = "round";
    for (const offset of [-120, 0, 120]) {
      const ox = state.player.x - Math.cos(pushAngle) * 150 - Math.sin(pushAngle) * offset;
      const oy = state.player.y - Math.sin(pushAngle) * 150 + Math.cos(pushAngle) * offset;
      for (const [style, width] of [["rgba(255,246,223,0.95)", 20], ["rgba(232,50,30,0.96)", 12]]) {
        ctx.strokeStyle = style; ctx.fillStyle = style; ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + Math.cos(pushAngle) * pushLen, oy + Math.sin(pushAngle) * pushLen);
        ctx.stroke();
        const hx = ox + Math.cos(pushAngle) * (pushLen + 30);
        const hy = oy + Math.sin(pushAngle) * (pushLen + 30);
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx + Math.cos(pushAngle + 2.6) * 30, hy + Math.sin(pushAngle + 2.6) * 30);
        ctx.lineTo(hx + Math.cos(pushAngle - 2.6) * 30, hy + Math.sin(pushAngle - 2.6) * 30);
        ctx.closePath(); ctx.fill();
      }
    }
  }
  // Mooring rope: a parked boat ties to the nearest dock within reach.
  if (state.player.mode !== "boat") {
    let bestDock = null, bestD = 300;
    for (const island of ISLANDS) {
      const dock = dockOf(island);
      const d = dist(state.boat.x, state.boat.y, dock.x, dock.y);
      if (d < bestD) { bestD = d; bestDock = dock; }
    }
    if (bestDock) {
      ctx.strokeStyle = "rgba(93,61,28,0.9)"; ctx.lineWidth = 4; ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(state.boat.x + 40, state.boat.y - 20);
      ctx.quadraticCurveTo(
        (state.boat.x + bestDock.x) / 2, (state.boat.y + bestDock.y) / 2 + 34,
        bestDock.x, bestDock.y);
      ctx.stroke();
      ctx.fillStyle = "#5d3d1c";
      ctx.beginPath(); ctx.arc(bestDock.x, bestDock.y, 8, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (state.marker) {
    ctx.strokeStyle = PALETTE.routeSea; ctx.lineWidth = 4;
    const r = 20 + Math.sin(state.time * 5) * 5;
    ctx.beginPath(); ctx.arc(state.marker.x, state.marker.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(state.marker.x - r - 8, state.marker.y); ctx.lineTo(state.marker.x + r + 8, state.marker.y);
    ctx.moveTo(state.marker.x, state.marker.y - r - 8); ctx.lineTo(state.marker.x, state.marker.y + r + 8);
    ctx.stroke();
  }

  // gulls overhead, with a soft shadow racing over the water below them
  ctx.lineCap = "round";
  for (const bird of state.birds) {
    if (!near(bird)) continue;
    const flap = Math.sin(bird.flap) * 11;
    ctx.strokeStyle = "rgba(16,52,72,0.35)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(bird.x - 20 + 26, bird.y - flap + 34);
    ctx.quadraticCurveTo(bird.x + 26, bird.y + 38, bird.x + 20 + 26, bird.y - flap + 34);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.97)";
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(bird.x - 21, bird.y - flap);
    ctx.quadraticCurveTo(bird.x - 7, bird.y + 4, bird.x, bird.y);
    ctx.quadraticCurveTo(bird.x + 7, bird.y + 4, bird.x + 21, bird.y - flap);
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.ellipse(bird.x, bird.y, 8, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  }

  // Y-sorted actors + buildings for a believable 2.5D village
  const drawables = [];
  for (const tree of state.decor.trees) if (near(tree)) drawables.push({ y: tree.y, draw: () => drawTree(ctx, tree) });
  for (const house of state.decor.houses) if (near(house)) drawables.push({ y: house.y + 20, draw: () => drawHouse(ctx, house) });
  for (const stall of state.decor.stalls) if (near(stall)) drawables.push({ y: stall.y + 16, draw: () => drawStall(ctx, stall) });
  for (const well of state.decor.wells) if (near(well)) drawables.push({ y: well.y + 18, draw: () => drawWell(ctx, well) });
  for (const sign of state.decor.signs) {
    const signPost = postOfficeOf(ISLANDS[sign.island]);
    if (near(sign) && dist(state.player.x, state.player.y, signPost.x, signPost.y) < 240) {
      drawables.push({ y: sign.y + 14, draw: () => drawSignpost(ctx, sign) });
    }
  }
  for (const lamp of state.decor.lamps) if (near(lamp)) drawables.push({ y: lamp.y + 12, draw: () => drawLamp(ctx, lamp, state.time) });
  for (const island of visibleIslands) {
    const post = postOfficeOf(island);
    // Plaza props (quest board, upgrade stall, waiting label, crane) draw
    // only when the courier is actually visiting that plaza — distant
    // islands stay landscape, not a wall of panels.
    const visiting = dist(state.player.x, state.player.y, post.x, post.y) < 240;
    const waiting = visiting
      ? parcelsWaitingAt(state.parcels, island.id, state.dayTime).length : 0;
    // never slice a post office on the frame edge: it appears whole or not
    const postSx = 640 + (post.x - camera.x) * camera.zoom;
    const postSy = 360 + (post.y - camera.y) * camera.zoom;
    if (postSx > 70 && postSx < 1210 && postSy > 60 && postSy < 680) {
      drawables.push({ y: post.y + 46, draw: () => drawPostOffice(ctx, post.x, post.y, state.minimalHud ? 0 : waiting, state.time) });
    }
    if (!visiting) continue;
    const boardLines = state.parcels
      .filter((parcel) => parcel.status === "waiting" && parcel.from === island.id && parcel.availableAt <= state.dayTime)
      .slice(0, 3)
      .map((parcel) => `${ISLANDS[parcel.to].name} ${parcel.pay}c`);
    drawables.push({
      y: post.y + 112,
      draw: () => drawQuestBoard(ctx, post.x - 150, post.y + 30,
        boardLines.length ? boardLines : ["no mail today", "try the next isle", "mind the tide!"]),
    });
    const stallSx = 640 + (post.x + 250 - camera.x) * camera.zoom;
    const stallSy = 360 + (post.y + 20 - camera.y) * camera.zoom;
    // price plates only when the whole plate fits inside the frame
    const stallClear = stallSx > 330 && stallSx < 950 && stallSy > 210 && stallSy < 600;
    drawables.push({
      y: post.y + 92,
      draw: () => drawUpgradeStall(ctx, post.x + 250, post.y + 20, state.time,
        stallClear
          ? (state.minimalHud
            ? [upgradePrice(UPGRADES[0], state.upgrades.bigSail || 0),
               upgradePrice(UPGRADES[4], state.upgrades.currentMap || 0)]
            : UPGRADES.map((u) => upgradePrice(u, state.upgrades[u.id] || 0)))
          : []),
    });
    const dock = dockOf(island);
    drawables.push({ y: dock.y + 34, draw: () => drawHarborCrane(ctx, dock.x - 40, dock.y - 30, state.time) });
  }
  for (const landmark of LANDMARKS) {
    const pos = landmarkPosition(landmark);
    if (!near(pos)) continue;
    const topSy = 360 + (pos.y - 305 - camera.y) * camera.zoom;
    if (topSy < 4) continue;   // never slice a landmark on the frame edge
    drawables.push({
      y: pos.y + 30,
      draw: () => {
        // 1.5x: landmarks tower over their isle with a long shadow —
        // silhouettes that pull the courier across the water.
        ctx.save();
        ctx.translate(pos.x, pos.y + 34);
        ctx.scale(1.5, 1.5);
        ctx.translate(-pos.x, -(pos.y + 34));
        drawLandmark(ctx, landmark, pos.x, pos.y, state.time, state.discovered.has(landmark.id));
        ctx.restore();
      },
    });
  }
  for (const npc of state.npcs) if (near(npc)) drawables.push({ y: npc.y + 14, draw: () => drawNpc(ctx, npc) });
  // Buried caches the tide has uncovered, near enough to dig: only the
  // closest one gets a label, the rest are a glinting chest in the sand.
  const exposedCaches = (state.minimalHud ? [] : state.caches || [])
    .filter((cache) => near(cache)
      && (tideCacheAvailable(cache, state.tideTime) || tideCacheLanternVisible(cache, state)))
    .map((cache) => ({ cache, d: dist(state.player.x, state.player.y, cache.x, cache.y) }))
    .filter((entry) => entry.d < 680)
    .sort((a, b) => a.d - b.d);
  exposedCaches.forEach(({ cache, d }, i) => {
    drawables.push({
      y: cache.y + 18,
      draw: () => drawTideCache(ctx, cache, state.time, i === 0 && d < 260 && !state.cleanHud),
    });
  });
  if (state.player.mode !== "boat") {
    drawables.push({ y: state.boat.y + 10, draw: () => drawBoat(ctx, state.boat, state.wind, state.time, state.upgrades.bigSail, false) });
  }
  if (state.player.mode !== "cart") {
    drawables.push({
      y: state.cart.y + 16,
      draw: () => {
        drawCart(ctx, state.cart, state.time, false);
        // Wheels in the wash: foam rings around a cart the tide caught.
        if (terrainAt(state.cart.x, state.cart.y) === "causeway") {
          ctx.strokeStyle = "rgba(255,255,255,0.92)"; ctx.lineWidth = 6; ctx.lineCap = "round";
          for (const side of [-1, 1]) {
            const wx = state.cart.x - Math.sin(state.cart.angle) * side * 40;
            const wy = state.cart.y + Math.cos(state.cart.angle) * side * 40;
            ctx.beginPath();
            ctx.ellipse(wx, wy + 14, 34, 13, state.cart.angle, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.fillStyle = "rgba(232,251,255,0.55)";
          ctx.beginPath();
          ctx.ellipse(state.cart.x, state.cart.y + 22, 72, 24, state.cart.angle, 0, Math.PI * 2);
          ctx.fill();
        }
      },
    });
  }
  const p = state.player;
  drawables.push({
    y: p.y + 22,
    draw: () => {
      if (p.mode === "boat") {
        drawBoat(ctx, state.boat, state.wind, state.time, state.upgrades.bigSail, true);
        drawCourier(ctx, { ...p, x: p.x - 26, y: p.y - 2, moving: false }, carriedParcels(state.parcels).length, state.time, 1.0);
      } else if (p.mode === "cart") {
        drawCart(ctx, state.cart, state.time, true);
        drawCourier(ctx, { ...p, x: p.x + 52, y: p.y - 4 }, carriedParcels(state.parcels).length, state.time, 1.25);
      } else {
        // Wading the drowning road: foam ring at the knees and splash
        // droplets kicked up with every step — the hook, on the body.
        const terrain = terrainAt(p.x, p.y);
        const wading = (terrain === "causeway" || terrain === "shallow")
          && !(sunkenDistrictAt(p.x, p.y) && seabedOpenAt(state.tideTime));
        if (wading) {
          ctx.strokeStyle = "rgba(255,255,255,0.95)"; ctx.lineWidth = 7; ctx.lineCap = "round";
          ctx.beginPath();
          ctx.ellipse(p.x, p.y + 34, 58, 20, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = "rgba(232,251,255,0.6)";
          ctx.beginPath();
          ctx.ellipse(p.x, p.y + 36, 52, 17, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        drawCourier(ctx, p, carriedParcels(state.parcels).length, state.time);
        if (wading && p.moving) {
          ctx.strokeStyle = "rgba(255,255,255,0.95)"; ctx.lineWidth = 5;
          for (let i = 0; i < 8; i++) {
            const a = -2.6 + i * 0.62 + Math.sin(state.time * 6 + i) * 0.14;
            const r0 = 30, r1 = 52 + (i % 3) * 12;
            ctx.beginPath();
            ctx.moveTo(p.x + Math.cos(a) * r0, p.y + 30 + Math.sin(a) * r0 * 0.5);
            ctx.lineTo(p.x + Math.cos(a) * r1, p.y + 30 + Math.sin(a) * r1 * 0.72 - 16);
            ctx.stroke();
          }
        }
      }
    },
  });
  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) item.draw();

  // Storm Lantern lit: in a squall (or golden evening) the courier carries
  // a burning halo; the upgrade makes it visibly bigger and brighter.
  const daylightNow = daylightAt(state.dayTime, state.dayLength);
  if (state.weather.squall > 0.06 || daylightNow.t > 0.8) {
    const lanternLevel = state.upgrades.lantern || 0;
    const glow = lanternGlowRadius(state);
    const grad = ctx.createRadialGradient(p.x, p.y - 30, 10, p.x, p.y - 30, glow);
    grad.addColorStop(0, "rgba(255,220,130,0.52)");
    grad.addColorStop(0.55, "rgba(255,195,90,0.24)");
    grad.addColorStop(1, "rgba(255,214,110,0)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(p.x, p.y - 30, glow, 0, Math.PI * 2); ctx.fill();
    drawStormLantern(ctx, p.x + 38, p.y - 52, state.time, lanternLevel);
  }

  // particles: delivery sparkles, splashes, coin pops
  for (const particle of state.particles) {
    ctx.globalAlpha = clamp(particle.life, 0, 1);
    ctx.fillStyle = particle.color;
    ctx.beginPath(); ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2); ctx.fill();
    if (particle.text) {
      const size = particle.textSize || 24;
      ctx.font = `900 ${size}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(23,50,63,0.9)";
      ctx.lineWidth = size / 6;
      ctx.strokeText(particle.text, particle.x, particle.y - 16);
      ctx.fillText(particle.text, particle.x, particle.y - 16);
    }
  }
  ctx.globalAlpha = 1;
  if (reefLabel) {
    drawLabelPlate(ctx, reefLabel.x, reefLabel.y, reefLabel.text,
      { size: 19, bg: "rgba(96,64,14,0.94)", edge: "rgba(255,209,102,0.95)" });
  }

  // Island + landmark name plates, kept clear of whatever HUD is up and of
  // the frame edges: a label that would clip is shifted a little or skipped,
  // never sliced. Clean HUD (H) leaves almost the whole frame to the world.
  const panelRects = state.cleanHud
    ? [[360, 10, 560, 66], [440, 72, 400, 56], [8, 8, 254, 132],
       [1040, 10, 232, 190], [0, 640, 1280, 80]]
    : [
      [0, 0, 1280, 70], [12, 78, 332, 176], [955, 78, 325, 425],
      [0, 534, 1280, 186], [444, 120, 392, 42],
    ];
  const drawSafeLabel = (wx, wy, label, options) => {
    const rawSx = 640 + (wx - camera.x) * camera.zoom;
    const rawSy = 360 + (wy - camera.y) * camera.zoom;
    const halfW = 34 + label.length * (options.size || 17) * 0.31 * camera.zoom;
    if (rawSx < -40 || rawSx > 1320 || rawSy < 42 || rawSy > 692) return;
    let sx = clamp(rawSx, halfW + 10, 1280 - halfW - 10);
    let sy = clamp(rawSy, 34, 700);
    if (Math.abs(sx - rawSx) > 170 || Math.abs(sy - rawSy) > 170) return;
    for (const [rx, ry, rw, rh] of panelRects) {
      if (sx + halfW > rx && sx - halfW < rx + rw && sy + 18 > ry && sy - 18 < ry + rh) {
        // nudge below the obstacle when there is room, else skip the label
        const nudged = ry + rh + 24;
        if (nudged - rawSy <= 170 && nudged < 700) sy = nudged;
        else return;
      }
    }
    const bx = camera.x + (sx - 640) / camera.zoom;
    const by = camera.y + (sy - 360) / camera.zoom;
    drawLabelPlate(ctx, bx, by, label, options);
  };
  for (const island of visibleIslands) {
    if (camera.zoom < 0.6) break; // zoomed-out cover: terrain speaks, names wait for the map
    // name only islands whose label anchor is actually in frame
    const lx = island.x + (island.labelDx || 0);
    const ly = island.y + (island.labelDy ?? -island.r * 0.94);
    const sx = 640 + (lx - camera.x) * camera.zoom;
    const sy = 360 + (ly - camera.y) * camera.zoom;
    if (sx < 60 || sx > 1220 || sy < 40 || sy > 700) continue;
    if (state.minimalHud && dist(p.x, p.y, island.x, island.y) > 460) continue;
    drawSafeLabel(lx, ly, island.name, { size: 27 });
  }
  // only the closest landmark earns a label; the rest speak for themselves
  let closestLandmark = null;
  for (const landmark of LANDMARKS) {
    const pos = landmarkPosition(landmark);
    const d = dist(p.x, p.y, pos.x, pos.y);
    if (!closestLandmark || d < closestLandmark.d) closestLandmark = { landmark, pos, d };
  }
  if (camera.zoom >= 0.6 && closestLandmark && closestLandmark.d < 300 + (state.upgrades.lantern || 0) * 160) {
    drawSafeLabel(closestLandmark.pos.x, closestLandmark.pos.y - 318,
      "★ " + closestLandmark.landmark.name,
      { size: 20, bg: "rgba(122,74,99,0.88)", edge: "rgba(255,200,69,0.8)" });
  }

  ctx.restore();

  // daylight warmth + squall vignette + rain, in screen space
  const daylight = daylightAt(state.dayTime, state.dayLength);
  ctx.fillStyle = daylight.overlay;
  ctx.fillRect(0, 0, 1280, 720);
  if (state.weather.squall > 0.03) {
    const radius = 760 * squallViewRadius(state);
    const grad = ctx.createRadialGradient(640, 360, radius * 0.45, 640, 360, radius);
    grad.addColorStop(0, "rgba(30,50,70,0)");
    grad.addColorStop(1, `rgba(30,50,70,${0.55 * state.weather.squall})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1280, 720);
  }
  if (state.weather.raining) {
    ctx.strokeStyle = "rgba(190,230,255,0.42)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 58; i++) {
      const x = (i * 173 + state.time * 620) % 1340 - 30;
      const y = (i * 271 + state.time * 980) % 760 - 20;
      ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 26);
    }
    ctx.stroke();
  }
  // wind streaks: the invisible force that fills the sail, made visible
  if (state.wind.speed > 40) {
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 2.6; ctx.lineCap = "round";
    const wx = Math.cos(state.wind.angle), wy = Math.sin(state.wind.angle);
    ctx.beginPath();
    for (let i = 0; i < 11; i++) {
      const x = (i * 211 + state.time * state.wind.speed * 7) % 1400 - 60;
      const y = (i * 149 + state.time * 60) % 720;
      ctx.moveTo(x, y);
      ctx.lineTo(x + wx * 34, y + wy * 34);
    }
    ctx.stroke();
  }
  return { nearest: nearestIsland(p.x, p.y) };
}
