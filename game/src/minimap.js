// Minimap + big map: a decision tool, not a poster. Island shapes and
// terrain tones match the real shore; the big map compares the foot
// causeway route against the boat arc with ETAs, forecasts when each
// road drowns, and marks exposed caches only once the Current Chart
// (or a dug cache's chart scrap) has revealed them.
import { PALETTE, WORLD, formatClock, clamp } from "./config.js";
import { ISLANDS, CAUSEWAYS, LANDMARKS, SUNKEN_DISTRICTS, islandOutline, landmarkPosition, postOfficeOf, grassTone } from "./world.js";
import { causewaySubmergence, secondsUntilCausewayCloses, seabedOpenAt, secondsUntilSeabedCloses, secondsUntilSeabedOpens } from "./tide.js";
import { estimateAllRoutes } from "./quests.js";
import { currentAt } from "./vehicles.js";
import { roundRect, drawLabelPlate } from "./sprites.js";
import { tideCacheAvailable } from "./buried-cache.js";
import { dockOf } from "./world.js";

// Landmark icons drawn on the map itself, matching the sprite in the world:
// striped lighthouse, windmill, bell, tree, whale, arch, gate, temple, wreck.
function drawLandmarkIcon(ctx, id, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = "rgba(23,50,63,0.85)";
  if (id === "lighthouse") {
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i % 2 ? "#fff6df" : "#e4572e";
      ctx.fillRect(-s * 0.32 + i * s * 0.05, s * 0.5 - (i + 1) * s * 0.42, s * (0.64 - i * 0.1), s * 0.42);
    }
    ctx.fillStyle = "#17323f";
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, -s * 0.76); ctx.lineTo(0, -s * 1.15); ctx.lineTo(s * 0.3, -s * 0.76);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffe9a8";
    ctx.beginPath(); ctx.arc(0, -s * 0.62, s * 0.16, 0, Math.PI * 2); ctx.fill();
  } else if (id === "windmill") {
    ctx.fillStyle = "#e8dcc0";
    ctx.beginPath();
    ctx.moveTo(-s * 0.36, s * 0.55); ctx.lineTo(-s * 0.18, -s * 0.4);
    ctx.lineTo(s * 0.18, -s * 0.4); ctx.lineTo(s * 0.36, s * 0.55);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.6;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.5);
      ctx.lineTo(Math.cos(a) * s * 0.72, -s * 0.5 + Math.sin(a) * s * 0.72);
      ctx.stroke();
    }
  } else if (id === "bell-tower") {
    ctx.fillStyle = "#b8a88e";
    ctx.fillRect(-s * 0.3, -s * 0.55, s * 0.6, s * 1.1); ctx.strokeRect(-s * 0.3, -s * 0.55, s * 0.6, s * 1.1);
    ctx.fillStyle = "#4e7d8a";
    ctx.beginPath();
    ctx.moveTo(-s * 0.45, -s * 0.55); ctx.lineTo(0, -s * 1.05); ctx.lineTo(s * 0.45, -s * 0.55);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffc845";
    ctx.beginPath(); ctx.arc(0, -s * 0.28, s * 0.22, 0, Math.PI * 2); ctx.fill();
  } else if (id === "giant-tree") {
    ctx.strokeStyle = "#5d3d1c"; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, s * 0.55); ctx.lineTo(0, -s * 0.25); ctx.stroke();
    ctx.fillStyle = "#2f7d3c";
    for (const [dx, dy, r] of [[0, -0.62, 0.52], [-0.45, -0.3, 0.36], [0.45, -0.3, 0.36]]) {
      ctx.beginPath(); ctx.arc(dx * s, dy * s, r * s, 0, Math.PI * 2); ctx.fill();
    }
  } else if (id === "whale-statue") {
    ctx.fillStyle = "#5b7d94";
    ctx.beginPath(); ctx.ellipse(-s * 0.1, 0, s * 0.72, s * 0.38, -0.12, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(s * 0.5, -s * 0.2);
    ctx.quadraticCurveTo(s * 0.95, -s * 0.75, s * 0.85, -s * 0.15);
    ctx.quadraticCurveTo(s * 0.95, s * 0.2, s * 0.55, s * 0.15);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#17323f";
    ctx.beginPath(); ctx.arc(-s * 0.55, -s * 0.1, s * 0.08, 0, Math.PI * 2); ctx.fill();
  } else if (id === "arch-bridge") {
    ctx.strokeStyle = "#b8a88e"; ctx.lineWidth = s * 0.3; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(0, s * 0.45, s * 0.72, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.fillStyle = "#ffc845";
    for (let i = 0; i < 3; i++) {
      const a = Math.PI * (1.25 + i * 0.25);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * s * 0.82, s * 0.45 + Math.sin(a) * s * 0.82, s * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === "stone-gate") {
    ctx.fillStyle = "#8d9299";
    ctx.fillRect(-s * 0.62, -s * 0.5, s * 0.34, s * 1.05);
    ctx.fillRect(s * 0.28, -s * 0.5, s * 0.34, s * 1.05);
    ctx.fillRect(-s * 0.75, -s * 0.85, s * 1.5, s * 0.38);
    ctx.strokeRect(-s * 0.75, -s * 0.85, s * 1.5, s * 0.38);
  } else if (id === "shell-temple") {
    ctx.fillStyle = "#f7e3ee";
    ctx.beginPath(); ctx.ellipse(0, s * 0.1, s * 0.68, s * 0.62, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#d98bb0"; ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(0, s * 0.1); ctx.lineTo(i * s * 0.26, -s * 0.42); ctx.stroke();
    }
    ctx.fillStyle = "#ffc845";
    ctx.beginPath(); ctx.arc(0, -s * 0.58, s * 0.16, 0, Math.PI * 2); ctx.fill();
  } else {
    // the old wreck: broken hull and a leaning mast
    ctx.fillStyle = "#6e4520";
    ctx.beginPath();
    ctx.moveTo(-s * 0.85, s * 0.1);
    ctx.quadraticCurveTo(0, s * 0.62, s * 0.85, -s * 0.15);
    ctx.lineTo(s * 0.7, s * 0.25);
    ctx.quadraticCurveTo(0, s * 0.75, -s * 0.65, s * 0.4);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#5d3d1c"; ctx.lineWidth = 4.4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-s * 0.1, s * 0.15); ctx.lineTo(-s * 0.35, -s * 0.85); ctx.stroke();
    ctx.fillStyle = "rgba(255,246,223,0.92)";
    ctx.beginPath();
    ctx.moveTo(-s * 0.35, -s * 0.85); ctx.lineTo(s * 0.3, -s * 0.35); ctx.lineTo(-s * 0.2, -s * 0.28);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function project(x, y, box) {
  return {
    x: box.x + (x / WORLD.width) * box.w,
    y: box.y + (y / WORLD.height) * box.h,
  };
}

function traceIslandOnMap(ctx, island, box) {
  const points = islandOutline(island, 36);
  ctx.beginPath();
  points.forEach((point, i) => {
    const p = project(point.x, point.y, box);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
}

function drawMapContents(ctx, state, box, detailed) {
  ctx.fillStyle = "#0d5a7a";
  roundRect(ctx, box.x, box.y, box.w, box.h, detailed ? 18 : 12); ctx.fill();
  if (detailed) {
    // wave arcs so no sea is empty blue
    ctx.strokeStyle = "rgba(190,240,255,0.30)"; ctx.lineWidth = 2.6; ctx.lineCap = "round";
    for (let gx = box.x + 46; gx < box.x + box.w - 20; gx += 92) {
      for (let gy = box.y + 40; gy < box.y + box.h - 16; gy += 78) {
        const jx = gx + Math.sin(gx * 0.41 + gy * 0.73) * 16;
        ctx.beginPath(); ctx.arc(jx, gy, 13, Math.PI * 1.08, Math.PI * 1.72); ctx.stroke();
      }
    }
    // fat current arrows in open water (skipped where an isle sits)
    ctx.lineCap = "round";
    for (let gx = box.x + 70; gx < box.x + box.w - 30; gx += 168) {
      for (let gy = box.y + 62; gy < box.y + box.h - 26; gy += 138) {
        const wx = ((gx - box.x) / box.w) * WORLD.width;
        const wy = ((gy - box.y) / box.h) * WORLD.height;
        if (ISLANDS.some((i) => Math.hypot(i.x - wx, i.y - wy) < i.r * 1.25)) continue;
        const current = currentAt(wx, wy);
        const strength = Math.hypot(current.x, current.y);
        if (strength < 7) continue;
        const angle = Math.atan2(current.y, current.x);
        const len = 56 + strength * 1.1;
        for (const [style, width] of [["rgba(8,70,100,0.6)", 11], ["rgba(125,240,255,0.95)", 6.5]]) {
          ctx.strokeStyle = style; ctx.fillStyle = style; ctx.lineWidth = width;
          ctx.beginPath();
          ctx.moveTo(gx - Math.cos(angle) * len / 2, gy - Math.sin(angle) * len / 2);
          ctx.lineTo(gx + Math.cos(angle) * len / 2, gy + Math.sin(angle) * len / 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(gx + Math.cos(angle) * (len / 2 + 19), gy + Math.sin(angle) * (len / 2 + 19));
          ctx.lineTo(gx + Math.cos(angle + 2.6) * 20, gy + Math.sin(angle + 2.6) * 20);
          ctx.lineTo(gx + Math.cos(angle - 2.6) * 20, gy + Math.sin(angle - 2.6) * 20);
          ctx.closePath(); ctx.fill();
        }
      }
    }
    // compass rose in the empty south-west sea
    const rx = box.x + 74, ry = box.y + box.h - 66;
    ctx.save(); ctx.translate(rx, ry);
    ctx.strokeStyle = "rgba(255,246,223,0.75)"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const len = i % 2 === 0 ? 38 : 24;
      ctx.fillStyle = i === 0 ? PALETTE.coral : "rgba(255,246,223,0.9)";
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.lineTo(Math.cos(a + 0.32) * 9, Math.sin(a + 0.32) * 9);
      ctx.lineTo(Math.cos(a - 0.32) * 9, Math.sin(a - 0.32) * 9);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = PALETTE.cream;
    ctx.font = "900 19px system-ui, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("N", 0, -54);
    ctx.restore();
  }
  // The drowned city on the chart: sand-and-stone districts with a
  // foam ring, labelled inside their own zone so no island name is
  // ever covered. Gold = open now, ghost = under the sea.
  for (const district of SUNKEN_DISTRICTS) {
    const c = project(district.x, district.y, box);
    const rx = (district.rx / WORLD.width) * box.w;
    const ry = (district.ry / WORLD.height) * box.h;
    const open = seabedOpenAt(state.tideTime);
    ctx.save();
    ctx.translate(c.x, c.y); ctx.rotate(district.rot * 0.6);
    ctx.fillStyle = open ? "rgba(219,192,130,0.95)" : "rgba(150,160,150,0.45)";
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = open ? "rgba(255,255,255,0.95)" : "rgba(190,230,240,0.6)";
    ctx.lineWidth = detailed ? 4 : 2;
    ctx.setLineDash([10, 7]);
    ctx.beginPath(); ctx.ellipse(0, 0, rx + 3, ry + 3, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    // tower ticks: a skyline, not a sandbar
    ctx.fillStyle = open ? "#6e6250" : "rgba(110,98,80,0.7)";
    for (const [tx, th] of [[-0.45, 20], [0.05, 28], [0.48, 16]]) {
      ctx.fillRect(tx * rx - 4, -th * (detailed ? 1 : 0.5), 8, th * (detailed ? 1 : 0.5));
    }
    ctx.restore();
  }
  // causeways: thick gold when dry, thick dashed cyan when drowned —
  // the two states of every road, readable in the smallest map cell
  ctx.lineCap = "round";
  for (const causeway of CAUSEWAYS) {
    const a = project(ISLANDS[causeway.a].x, ISLANDS[causeway.a].y, box);
    const b = project(ISLANDS[causeway.b].x, ISLANDS[causeway.b].y, box);
    const submerged = causewaySubmergence(causeway, state.tideTime);
    if (detailed) {
      ctx.strokeStyle = "rgba(255,246,223,0.85)";
      ctx.lineWidth = 12;
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.strokeStyle = submerged > 0.62
      ? "#35c8e8"
      : submerged > 0.38 ? "#e8c96a" : "#ffb52e";
    ctx.lineWidth = detailed ? 7.5 : 3.4;
    ctx.setLineDash(submerged > 0.62 ? [11, 8] : []);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  ctx.setLineDash([]);
  // your route: thick red dashes with arrowheads and a destination flag
  if (state.targetIsland !== null && state.targetIsland !== undefined) {
    const from = project(state.player.x, state.player.y, box);
    const target = ISLANDS[state.targetIsland];
    const to = project(target.x, target.y, box);
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    for (const [style, width] of [["rgba(255,246,223,0.95)", detailed ? 13 : 6], ["#e8321e", detailed ? 8 : 3.6]]) {
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.setLineDash(detailed ? [16, 11] : [8, 6]);
      ctx.lineDashOffset = -state.time * 36;
      ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke();
    }
    ctx.setLineDash([]);
    if (detailed) {
      ctx.fillStyle = "#e8321e";
      ctx.strokeStyle = "rgba(255,246,223,0.95)"; ctx.lineWidth = 2.6;
      const mx = (from.x + to.x) / 2, my = (from.y + to.y) / 2;
      ctx.beginPath();
      ctx.moveTo(mx + Math.cos(angle) * 20, my + Math.sin(angle) * 20);
      ctx.lineTo(mx + Math.cos(angle + 2.55) * 17, my + Math.sin(angle + 2.55) * 17);
      ctx.lineTo(mx + Math.cos(angle - 2.55) * 17, my + Math.sin(angle - 2.55) * 17);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#5d3d1c"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(to.x + 16, to.y + 8); ctx.lineTo(to.x + 16, to.y - 34); ctx.stroke();
      ctx.fillStyle = "#e8321e";
      ctx.beginPath();
      ctx.moveTo(to.x + 16, to.y - 34);
      ctx.lineTo(to.x + 48, to.y - 24);
      ctx.lineTo(to.x + 16, to.y - 13);
      ctx.closePath(); ctx.fill();
    }
  }
  const waitingBadges = [];
  for (const island of ISLANDS) {
    if (detailed) {
      // cliff shadow + sand ring + hill, same recipe as the real shore
      ctx.save();
      ctx.translate(4, 9);
      traceIslandOnMap(ctx, island, box);
      ctx.fillStyle = "rgba(24,74,66,0.85)"; ctx.fill();
      ctx.restore();
    }
    traceIslandOnMap(ctx, island, box);
    ctx.fillStyle = grassTone(island); ctx.fill();
    ctx.strokeStyle = PALETTE.sand;
    ctx.lineWidth = detailed ? 7 : 3; ctx.stroke();
    if (detailed) {
      const centre = project(island.x, island.y, box);
      ctx.fillStyle = "rgba(255,255,220,0.22)";
      ctx.beginPath();
      ctx.ellipse(centre.x - 16, centre.y - 12, 34, 17, -0.4, 0, Math.PI * 2);
      ctx.fill();
      // dock planks jutting into the sea where the boat ties up
      const dock = dockOf(island);
      const dp = project(dock.x, dock.y, box);
      ctx.save();
      ctx.translate(dp.x, dp.y); ctx.rotate(dock.angle);
      ctx.fillStyle = "#9a6a35";
      ctx.fillRect(-16, -5, 30, 10);
      ctx.strokeStyle = "#6e4520"; ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.moveTo(-12 + i * 8, -5); ctx.lineTo(-12 + i * 8, 5); ctx.stroke();
      }
      ctx.restore();
    }
    const post = postOfficeOf(island);
    const pp = project(post.x, post.y, box);
    ctx.fillStyle = "#fff6df";
    ctx.beginPath(); ctx.arc(pp.x, pp.y, detailed ? 7 : 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#173f5f"; ctx.lineWidth = 2; ctx.stroke();
    const waiting = state.parcels.filter((p) => p.status === "waiting" && p.from === island.id && p.availableAt <= state.dayTime).length;
    if (waiting > 0) {
      // Detailed chart: badge sits south-west of the post dot, clear of the
      // landmark plate below the icon and the island name plate above;
      // drawn after every label (below) so it can never be covered.
      waitingBadges.push({
        bx: pp.x + (detailed ? -52 : 13),
        by: pp.y + (detailed ? 22 : 10),
        waiting,
      });
    }
    if (detailed) {
      const centre = project(island.x, island.y, box);
      drawLabelPlate(ctx, centre.x, centre.y - 54, island.name, { size: 25 });
      if (LANDMARKS.some((l) => l.island === island.id)) continue;
      ctx.font = "800 15px system-ui, sans-serif";
      ctx.fillStyle = "rgba(255,246,223,0.95)";
      ctx.strokeStyle = "rgba(10,47,61,0.85)"; ctx.lineWidth = 3.6;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const tagY = island.id === 2 ? centre.y + 34 : centre.y - 10;
      ctx.strokeText(island.tag, centre.x, tagY);
      ctx.fillText(island.tag, centre.x, tagY);
    }
  }
  // Exposed caches are marked ONLY with the Current Chart fitted (or
  // the one cache a dug chart scrap revealed): information is an upgrade.
  {
    for (const cache of state.caches || []) {
      const marked = (state.upgrades.currentMap || 0) > 0
        || state.revealedCacheId === cache.id;
      if (!marked || !tideCacheAvailable(cache, state.tideTime)) continue;
      const p = project(cache.x, cache.y, box);
      ctx.fillStyle = "#ffc845";
      ctx.strokeStyle = "#7a4a14"; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(p.x, p.y, detailed ? 10 : 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#7a4a14";
      ctx.font = `900 ${detailed ? 13 : 9}px system-ui, sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("★", p.x, p.y + 1);
    }
  }
  for (const landmark of LANDMARKS) {
    const pos = landmarkPosition(landmark);
    const p = project(pos.x, pos.y, box);
    if (detailed) {
      drawLandmarkIcon(ctx, landmark.id, p.x, p.y + 8, 25);
      drawLabelPlate(ctx, p.x, p.y + 38,
        "★ " + landmark.name.replace(/^(Gullrock|Ternwick|Bellreach|Stonewick|Kelpford|Whalecall|Archfall) /, ""),
        { size: 15.5, bg: "rgba(122,74,99,0.88)", edge: "rgba(255,200,69,0.75)" });
    } else {
      ctx.fillStyle = state.discovered.has(landmark.id) ? PALETTE.gold : "rgba(255,246,223,0.75)";
      ctx.font = "14px system-ui, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("★", p.x, p.y);
    }
  }
  if (detailed && state.targetIsland !== null && state.targetIsland !== undefined
      && state.routeFromId !== undefined && state.routeFromId !== state.targetIsland) {
    // Two routes to the same door, priced on the map itself: the gold
    // causeway the tide is eating vs the cyan boat arc that never closes.
    const from = ISLANDS[state.routeFromId], to = ISLANDS[state.targetIsland];
    const fp = project(postOfficeOf(from).x, postOfficeOf(from).y, box);
    const tp = project(postOfficeOf(to).x, postOfficeOf(to).y, box);
    const routes = estimateAllRoutes(from.id, to.id, state.tideTime, state.upgrades);
    const pace = { foot: 150, cart: 260, boat: 115 };
    const eta = (route) => {
      const bonus = route.mode === "boat" ? 1 + 0.12 * (state.upgrades.bigSail || 0)
        : route.mode === "foot" ? 1 + 0.1 * (state.upgrades.tideBoots || 0)
        : 1 + 0.11 * (state.upgrades.cartWheels || 0);
      return formatClock((route.distance / (pace[route.mode] * bonus)
        + (route.waitSeconds || 0) * 0.045) * 60);
    };
    const foot = routes.find((r) => r.mode === "foot");
    const boat = routes.find((r) => r.mode === "boat");
    // boat arc bowed south over open water
    const mx = (fp.x + tp.x) / 2, my = Math.max(fp.y, tp.y) + 74;
    ctx.strokeStyle = "rgba(255,246,223,0.9)"; ctx.lineWidth = 11; ctx.lineCap = "round";
    ctx.setLineDash([15, 11]);
    ctx.beginPath(); ctx.moveTo(fp.x, fp.y);
    ctx.quadraticCurveTo(mx, my, tp.x, tp.y); ctx.stroke();
    ctx.strokeStyle = "#35c8e8"; ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.moveTo(fp.x, fp.y);
    ctx.quadraticCurveTo(mx, my, tp.x, tp.y); ctx.stroke();
    ctx.setLineDash([]);
    const footRisky = foot.waitSeconds > 0 || (foot.closesIn !== undefined && foot.closesIn < foot.seconds + 60);
    // Two stacked comparison plates in the open sea east of the arc's
    // midpoint: both ETAs, both verdicts, and no island name or shore
    // underneath either plate (a single wide plate covered Whalecall).
    const plateX = clamp(mx + 292, box.x + 150, box.x + box.w - 150);
    const plateY = clamp(my + 30, box.y + 90, box.y + box.h - 96);
    drawLabelPlate(ctx, plateX, plateY,
      `👢 FOOT ${foot.waitSeconds > 0 ? "drowned ✕" : eta(foot) + (footRisky ? " ⚠" : " ✓")}`,
      { size: 21, bg: "rgba(10,47,61,0.96)", edge: "rgba(255,209,102,0.95)" });
    drawLabelPlate(ctx, plateX, plateY + 42,
      `vs ⛵ BOAT ${eta(boat)} ✓`,
      { size: 21, bg: "rgba(10,47,61,0.96)", edge: "rgba(123,228,149,0.95)" });
    // drowning forecast on the roads about to go under
    let forecastShown = 0;
    for (const [causewayIndex, causeway] of CAUSEWAYS.entries()) {
      if (forecastShown >= 3) break;
      const closes = secondsUntilCausewayCloses(causeway, state.tideTime, "cart");
      if (closes <= 0 || closes > 95) continue;
      const a = project(ISLANDS[causeway.a].x, ISLANDS[causeway.a].y, box);
      const b = project(ISLANDS[causeway.b].x, ISLANDS[causeway.b].y, box);
      // The Posthaven-Ternwick forecast sits in the empty sea west of
      // its road: at the default offset it covered the Posthaven name.
      const labelT = causewayIndex === 0 ? 0.30 : causewayIndex === 4 ? 0.58 : 0.32;
      const labelDx = causewayIndex === 4 ? -114 : 0;
      const labelDy = causewayIndex === 0 ? -80 : causewayIndex === 4 ? -8 : 34;
      drawLabelPlate(ctx, a.x + (b.x - a.x) * labelT + labelDx, a.y + (b.y - a.y) * labelT + labelDy,
        `🌊 drowns ${formatClock(closes)}`,
        { size: 16, bg: "rgba(90,40,32,0.92)", edge: "rgba(255,107,87,0.9)" });
      forecastShown++;
    }
  }
  for (const { bx, by, waiting } of waitingBadges) {
    ctx.fillStyle = PALETTE.coral;
    ctx.beginPath(); ctx.arc(bx, by, detailed ? 15 : 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#fff6df"; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = `900 ${detailed ? 18 : 10}px system-ui, sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(String(waiting), bx, by + 1);
  }
  if (detailed) {
    // district labels last, offset into open water inside each zone
    const labelOffsets = [[-16, 28], [72, -38], [-86, -16]]; // Bell Quarter NE: clear of Brinewick salt-pans tag
    SUNKEN_DISTRICTS.forEach((district, i) => {
      const c = project(district.x, district.y, box);
      drawLabelPlate(ctx, c.x + labelOffsets[i][0], c.y + labelOffsets[i][1],
        `🏛 ${district.name} · 12 caches`,
        { size: 15.5, bg: "rgba(84,66,32,0.96)", edge: "rgba(255,209,102,0.95)" });
    });
  }
  // boat + cart markers, then the courier arrow on top
  const boat = project(state.boat.x, state.boat.y, box);
  ctx.font = `${detailed ? 20 : 14}px system-ui, sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("⛵", boat.x, boat.y);
  const cart = project(state.cart.x, state.cart.y, box);
  ctx.fillText("🛒", cart.x, cart.y);
  const player = project(state.player.x, state.player.y, box);
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(state.player.angle);
  ctx.fillStyle = PALETTE.coral;
  ctx.strokeStyle = "#fff6df"; ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(detailed ? 20 : 11, 0);
  ctx.lineTo(detailed ? -14 : -8, detailed ? 12 : 7);
  ctx.lineTo(detailed ? -5 : -4, 0);
  ctx.lineTo(detailed ? -14 : -8, detailed ? -12 : -7);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function drawMinimap(ctx, state, x, y, w, h) {
  ctx.fillStyle = PALETTE.tealPanel;
  roundRect(ctx, x - 7, y - 30, w + 14, h + 40, 14); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = PALETTE.cream;
  ctx.font = `900 ${w < 240 ? 14.5 : 16}px system-ui, sans-serif`;
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillText("12 ISLES", x, y - 15);
  ctx.textAlign = "right";
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText("★ 9 landmarks", x + w, y - 15);
  drawMapContents(ctx, state, { x, y, w, h }, false);
}

export function drawBigMap(ctx, state) {
  // The chart fills the frame: archipelago edge to edge, legend as badges.
  ctx.fillStyle = "rgba(6,32,44,0.92)";
  ctx.fillRect(0, 0, 1280, 720);
  const box = { x: 36, y: 86, w: 1208, h: 502 };
  ctx.fillStyle = PALETTE.tealPanel;
  roundRect(ctx, 16, 14, 1248, 692, 20); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = PALETTE.cream;
  ctx.font = "900 34px system-ui, sans-serif";
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillText("⚓ TIDEBOUND POST — 12 isles + the drowned city", box.x, 50);
  ctx.textAlign = "right";
  ctx.font = "900 21px system-ui, sans-serif";
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(`day ${state.day} · ${formatClock(state.dayLength - state.dayTime)} of daylight left`, box.x + box.w, 50);
  drawMapContents(ctx, state, box, true);
  const badge = (x, y, label, color) => {
    ctx.font = "900 19px system-ui, sans-serif";
    const width = ctx.measureText(label).width + 36;
    ctx.fillStyle = "rgba(255,246,223,0.10)";
    roundRect(ctx, x, y - 19, width, 38, 19); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = color;
    ctx.textAlign = "left";
    ctx.fillText(label, x + 18, y + 1);
    return width;
  };
  let lx = box.x;
  lx += badge(lx, 618, "━ gold road dry", "#ffb52e") + 14;
  lx += badge(lx, 618, "┄ cyan road drowned", "#35c8e8") + 14;
  lx += badge(lx, 618, "┄ your route 🚩", "#ff7a6b") + 14;
  badge(lx, 618, "➤ current — sail with it", PALETTE.routeSea);
  lx = box.x;
  lx += badge(lx, 668, "★ landmark ×9", PALETTE.gold) + 14;
  lx += badge(lx, 668, "● post office", PALETTE.cream) + 14;
  lx += badge(lx, 668, "③ parcels waiting", "#ff9a8a") + 14;
  lx += badge(lx, 668, seabedOpenAt(state.tideTime)
    ? `🏛 drowned city OPEN ${formatClock(secondsUntilSeabedCloses(state.tideTime))} · 36 caches`
    : `🏛 drowned city opens ${formatClock(secondsUntilSeabedOpens(state.tideTime))} · 36 caches`, "#ffd166") + 14;
  badge(lx, 668, "M / ESC close", "#bfe6f2");
}
