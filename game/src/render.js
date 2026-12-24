// The world renderer: animated sea, organic isles, drowning stone causeways,
// villages, landmarks, route lines — everything the cover must prove.
import { PALETTE, clamp, dist } from "./config.js";
import {
  ISLANDS, CAUSEWAYS, LANDMARKS, islandOutline, postOfficeOf, dockOf,
  landmarkPosition, grassTone, nearestIsland,
} from "./world.js";
import { tideLevelAt, causewaySubmergence, daylightAt } from "./tide.js";
import { currentAt } from "./vehicles.js";
import { carriedParcels, parcelsWaitingAt } from "./quests.js";
import {
  drawCourier, drawNpc, drawBoat, drawCart, drawHouse, drawPostOffice,
  drawTree, drawStall, drawLandmark, drawLabelPlate, roundRect,
  drawQuestBoard, drawUpgradeStall, drawWell, drawField, drawSignpost,
  drawLamp, drawBuoy, drawHarborCrane, drawTideCache, drawStormLantern,
} from "./sprites.js";
import { squallViewRadius, lanternGlowRadius } from "./weather.js";
import { tideCacheAvailable } from "./buried-cache.js";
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
  // pale far islets first: a horizon of land the chart cannot reach
  for (const islet of state.decor.farIslets) {
    if (islet.x + islet.r < view.x || islet.x - islet.r > view.x + view.w ||
        islet.y + islet.r < view.y || islet.y - islet.r > view.y + view.h) continue;
    ctx.fillStyle = "rgba(140,190,190,0.55)";
    ctx.beginPath();
    ctx.ellipse(islet.x, islet.y, islet.r, islet.r * 0.42, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(90,150,140,0.55)";
    ctx.beginPath();
    ctx.ellipse(islet.x - islet.r * 0.25, islet.y - islet.r * 0.16,
      islet.r * 0.55, islet.r * 0.30, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(232,251,255,0.5)"; ctx.lineWidth = 4;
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
  if (state.upgrades.currentMap > 0 || state.player.mode === "boat") {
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

function drawCauseway(ctx, state, causeway) {
  const a = ISLANDS[causeway.a], b = ISLANDS[causeway.b];
  const submerged = causewaySubmergence(causeway, state.tideTime);
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const length = dist(a.x, a.y, b.x, b.y);
  const stones = Math.floor(length / 46);
  for (let i = 0; i <= stones; i++) {
    const t = i / stones;
    // The middle drowns first: submergence bites deepest mid-causeway.
    const localDepth = submerged * (0.55 + 0.75 * Math.sin(t * Math.PI));
    const x = a.x + (b.x - a.x) * t + Math.sin(i * 2.7) * 5;
    const y = a.y + (b.y - a.y) * t + Math.cos(i * 2.1) * 4;
    if (localDepth > 1.05) {
      // fully under: a thick foam ghost still traces the drowned road
      ctx.fillStyle = "rgba(232,251,255,0.8)";
      ctx.beginPath();
      ctx.ellipse(x, y, 40, 17, angle, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.95)"; ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(x, y, 47, 20, angle, 0, Math.PI * 2);
      ctx.stroke();
      continue;
    }
    const wet = clamp(localDepth, 0, 1);
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle);
    // Two states in one road: dry stone glows golden, drowning stone
    // darkens under the wash. The contrast IS the hook, no text needed.
    ctx.fillStyle = "rgba(10,50,66,0.35)";
    roundRect(ctx, -30, -30, 60, 72, 11); ctx.fill();
    ctx.fillStyle = wet > 0.62 ? "#4c5a63" : wet > 0.38 ? "#8a7a5c" : "#dcb96e";
    roundRect(ctx, -30, -36, 60, 72, 11); ctx.fill();
    if (wet <= 0.38) {
      ctx.fillStyle = "#f2d492";
      roundRect(ctx, -30, -36, 60, 26, 11); ctx.fill();
      ctx.fillStyle = "rgba(160,110,40,0.55)";
      ctx.beginPath(); ctx.arc(-14, 12, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(16, 22, 4, 0, Math.PI * 2); ctx.fill();
    }
    // sea wash climbing the stone as submergence grows
    if (wet > 0.3) {
      ctx.fillStyle = `rgba(57,181,196,${0.3 + wet * 0.5})`;
      roundRect(ctx, -30, 36 - 72 * wet, 60, 72 * wet, 9); ctx.fill();
    }
    ctx.strokeStyle = "rgba(70,50,25,0.55)"; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-10, -36); ctx.lineTo(-10, 36);
    ctx.moveTo(14, -36); ctx.lineTo(14, 36);
    ctx.stroke();
    ctx.restore();
    if (wet > 0.45) {
      // foam sheet + ring breaking over the half-drowned stones
      ctx.fillStyle = `rgba(232,251,255,${0.3 + wet * 0.45})`;
      ctx.beginPath();
      ctx.ellipse(x, y + 8, 44, 20, angle, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${0.55 + wet * 0.45})`;
      ctx.lineWidth = 6;
      const foamR = 44 + Math.sin(state.time * 2.6 + i * 1.7) * 5;
      ctx.beginPath();
      ctx.ellipse(x, y, foamR, foamR * 0.46, angle, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // warning posts at both ends, lamp reddens as the road drowns
  for (const end of [0.16, 0.84]) {
    const x = a.x + (b.x - a.x) * end;
    const y = a.y + (b.y - a.y) * end - 40;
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
  ctx.setLineDash([30, 20]);
  ctx.lineDashOffset = -state.time * 60;
  ctx.strokeStyle = "rgba(255,246,223,0.95)";
  ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(post.x, post.y); ctx.stroke();
  ctx.strokeStyle = "#e8321e";
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(post.x, post.y); ctx.stroke();
  ctx.setLineDash([]);
  // arrowheads marching toward the destination flag
  ctx.fillStyle = "#e8321e";
  ctx.strokeStyle = "rgba(255,246,223,0.95)"; ctx.lineWidth = 3;
  for (let d = 120; d < length - 60; d += 170) {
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
  for (const causeway of CAUSEWAYS) drawCauseway(ctx, state, causeway);
  const visibleIslands = ISLANDS.filter((i) =>
    i.x + i.r * 1.3 > view.x && i.x - i.r * 1.3 < view.x + view.w &&
    i.y + i.r * 1.3 > view.y && i.y - i.r * 1.3 < view.y + view.h);
  for (const island of visibleIslands) drawIsland(ctx, state, island);

  // drifting cloud shadows: soft dark pools sliding over sea and grass,
  // the cheapest horizon a top-down world can steal
  for (let i = 0; i < 5; i++) {
    const spanX = view.w + 900;
    const cx = view.x - 450 + ((i * 613 + state.time * (26 + i * 7)) % spanX);
    const cy = view.y + ((i * 271) % Math.max(200, view.h)) + Math.sin(state.time * 0.22 + i * 2.1) * 26;
    ctx.fillStyle = "rgba(16,52,72,0.11)";
    for (const [dx, dy, rx, ry] of [[0, 0, 210, 58], [-130, 18, 130, 42], [140, 14, 150, 46]]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx, cy + dy, rx, ry, -0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // the squall front itself: a marching wall of dark cloud with a pale
  // rain curtain under its leading edge — visible long before it hits
  const front = state.weather.front;
  if (front && Math.hypot(front.x - camera.x, front.y - camera.y) < front.radius + 1100) {
    ctx.save();
    ctx.translate(front.x, front.y);
    ctx.rotate(front.angle);
    const curtain = ctx.createLinearGradient(front.radius * 0.25, 0, front.radius, 0);
    curtain.addColorStop(0, "rgba(70,100,125,0.34)");
    curtain.addColorStop(1, "rgba(70,100,125,0)");
    ctx.fillStyle = curtain;
    ctx.beginPath();
    ctx.ellipse(0, 0, front.radius, front.radius * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 14; i++) {
      const a = i * 2.399;
      const rr = front.radius * (0.18 + ((i * 41) % 62) / 100);
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr * 0.78;
      const pr = 95 + ((i * 53) % 90);
      ctx.fillStyle = i % 3 === 0 ? "rgba(38,58,80,0.62)" : "rgba(58,82,108,0.52)";
      ctx.beginPath();
      ctx.ellipse(px, py, pr, pr * 0.52, a * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(210,228,240,0.35)";
      ctx.beginPath();
      ctx.ellipse(px - pr * 0.3, py - pr * 0.34, pr * 0.55, pr * 0.26, a * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    // whitecaps whipped up along the leading edge
    ctx.strokeStyle = "rgba(232,251,255,0.8)";
    ctx.lineWidth = 5; ctx.lineCap = "round";
    for (let i = 0; i < 10; i++) {
      const a = -1.1 + i * 0.24;
      const px = Math.cos(a) * front.radius * 0.92;
      const py = Math.sin(a) * front.radius * 0.72;
      ctx.beginPath();
      ctx.arc(px, py, 26, Math.PI * 1.05, Math.PI * 1.75);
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
  drawRouteLine(ctx, state);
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
      drawables.push({ y: post.y + 46, draw: () => drawPostOffice(ctx, post.x, post.y, waiting, state.time) });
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
        stallClear ? UPGRADES.map((u) => upgradePrice(u, state.upgrades[u.id] || 0)) : []),
    });
    const dock = dockOf(island);
    drawables.push({ y: dock.y + 34, draw: () => drawHarborCrane(ctx, dock.x - 40, dock.y - 30, state.time) });
  }
  for (const landmark of LANDMARKS) {
    const pos = landmarkPosition(landmark);
    if (!near(pos)) continue;
    const topSy = 360 + (pos.y - 235 - camera.y) * camera.zoom;
    if (topSy < 4) continue;   // never slice a landmark on the frame edge
    drawables.push({
      y: pos.y + 30,
      draw: () => drawLandmark(ctx, landmark, pos.x, pos.y, state.time, state.discovered.has(landmark.id)),
    });
  }
  for (const npc of state.npcs) if (near(npc)) drawables.push({ y: npc.y + 14, draw: () => drawNpc(ctx, npc) });
  // Buried caches the tide has uncovered, near enough to dig: only the
  // closest one gets a label, the rest are a glinting chest in the sand.
  const exposedCaches = (state.caches || [])
    .filter((cache) => near(cache) && tideCacheAvailable(cache, state.tideTime))
    .map((cache) => ({ cache, d: dist(state.player.x, state.player.y, cache.x, cache.y) }))
    .filter((entry) => entry.d < 680)
    .sort((a, b) => a.d - b.d);
  exposedCaches.forEach(({ cache, d }, i) => {
    drawables.push({
      y: cache.y + 18,
      draw: () => drawTideCache(ctx, cache, state.time, i === 0 && d < 260),
    });
  });
  if (state.player.mode !== "boat") {
    drawables.push({ y: state.boat.y + 10, draw: () => drawBoat(ctx, state.boat, state.wind, state.time, state.upgrades.bigSail, false) });
  }
  if (state.player.mode !== "cart") {
    drawables.push({ y: state.cart.y + 16, draw: () => drawCart(ctx, state.cart, state.time, false) });
  }
  const p = state.player;
  drawables.push({
    y: p.y + 22,
    draw: () => {
      if (p.mode === "boat") {
        drawBoat(ctx, state.boat, state.wind, state.time, state.upgrades.bigSail, true);
        drawCourier(ctx, { ...p, x: p.x - 26, y: p.y - 2, moving: false }, carriedParcels(state.parcels).length, state.time, 1.55);
      } else if (p.mode === "cart") {
        drawCart(ctx, state.cart, state.time, true);
        drawCourier(ctx, { ...p, x: p.x + 52, y: p.y - 4 }, carriedParcels(state.parcels).length, state.time, 1.95);
      } else {
        drawCourier(ctx, p, carriedParcels(state.parcels).length, state.time);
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
    // name only islands whose label anchor is actually in frame
    const lx = island.x + (island.labelDx || 0);
    const ly = island.y + (island.labelDy ?? -island.r * 0.94);
    const sx = 640 + (lx - camera.x) * camera.zoom;
    const sy = 360 + (ly - camera.y) * camera.zoom;
    if (sx < 60 || sx > 1220 || sy < 40 || sy > 700) continue;
    drawSafeLabel(lx, ly, island.name, { size: 27 });
  }
  // only the closest landmark earns a label; the rest speak for themselves
  let closestLandmark = null;
  for (const landmark of LANDMARKS) {
    const pos = landmarkPosition(landmark);
    const d = dist(p.x, p.y, pos.x, pos.y);
    if (!closestLandmark || d < closestLandmark.d) closestLandmark = { landmark, pos, d };
  }
  if (closestLandmark && closestLandmark.d < 440 + (state.upgrades.lantern || 0) * 160) {
    drawSafeLabel(closestLandmark.pos.x, closestLandmark.pos.y - 252,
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
    ctx.strokeStyle = "rgba(190,230,255,0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const x = (i * 173 + state.time * 620) % 1340 - 30;
      const y = (i * 271 + state.time * 980) % 760 - 20;
      ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 26);
    }
    ctx.stroke();
  }
  // wind streaks: the invisible force that fills the sail, made visible
  if (state.wind.speed > 40) {
    ctx.strokeStyle = "rgba(255,255,255,0.4)";
    ctx.lineWidth = 2.6; ctx.lineCap = "round";
    const wx = Math.cos(state.wind.angle), wy = Math.sin(state.wind.angle);
    ctx.beginPath();
    for (let i = 0; i < 26; i++) {
      const x = (i * 211 + state.time * state.wind.speed * 7) % 1400 - 60;
      const y = (i * 149 + state.time * 60) % 720;
      ctx.moveTo(x, y);
      ctx.lineTo(x + wx * 46, y + wy * 46);
    }
    ctx.stroke();
  }
  return { nearest: nearestIsland(p.x, p.y) };
}
