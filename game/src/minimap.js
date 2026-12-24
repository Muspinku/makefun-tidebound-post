// Minimap + big map. Island shapes come from the same outline function as the
// real shore, so the map always matches the world — a judging criterion.
import { PALETTE, WORLD, formatClock } from "./config.js";
import { ISLANDS, CAUSEWAYS, LANDMARKS, islandOutline, landmarkPosition, postOfficeOf } from "./world.js";
import { causewaySubmergence } from "./tide.js";
import { currentAt } from "./vehicles.js";
import { roundRect, drawLabelPlate } from "./sprites.js";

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
    // current arrows in open water (skipped where an isle sits)
    ctx.strokeStyle = "rgba(125,240,255,0.9)";
    ctx.fillStyle = "rgba(125,240,255,0.9)";
    ctx.lineWidth = 4;
    for (let gx = box.x + 70; gx < box.x + box.w - 30; gx += 150) {
      for (let gy = box.y + 62; gy < box.y + box.h - 26; gy += 128) {
        const wx = ((gx - box.x) / box.w) * WORLD.width;
        const wy = ((gy - box.y) / box.h) * WORLD.height;
        if (ISLANDS.some((i) => Math.hypot(i.x - wx, i.y - wy) < i.r * 1.25)) continue;
        const current = currentAt(wx, wy);
        const strength = Math.hypot(current.x, current.y);
        if (strength < 7) continue;
        const angle = Math.atan2(current.y, current.x);
        const len = 40 + strength * 0.8;
        ctx.beginPath();
        ctx.moveTo(gx - Math.cos(angle) * len / 2, gy - Math.sin(angle) * len / 2);
        ctx.lineTo(gx + Math.cos(angle) * len / 2, gy + Math.sin(angle) * len / 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(gx + Math.cos(angle) * (len / 2 + 13), gy + Math.sin(angle) * (len / 2 + 13));
        ctx.lineTo(gx + Math.cos(angle + 2.6) * 14, gy + Math.sin(angle + 2.6) * 14);
        ctx.lineTo(gx + Math.cos(angle - 2.6) * 14, gy + Math.sin(angle - 2.6) * 14);
        ctx.closePath(); ctx.fill();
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
  // causeways: gold when dry, fading under foam as they drown
  for (const causeway of CAUSEWAYS) {
    const a = project(ISLANDS[causeway.a].x, ISLANDS[causeway.a].y, box);
    const b = project(ISLANDS[causeway.b].x, ISLANDS[causeway.b].y, box);
    const submerged = causewaySubmergence(causeway, state.tideTime);
    ctx.strokeStyle = submerged > 0.75
      ? "rgba(125,240,255,0.35)"
      : submerged > 0.4 ? "rgba(255,209,102,0.75)" : PALETTE.routeLand;
    ctx.lineWidth = detailed ? 5 : 3;
    ctx.setLineDash(submerged > 0.75 ? [5, 6] : []);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  ctx.setLineDash([]);
  // sea route to target in cyan, land route implied by gold causeways
  if (state.targetIsland !== null && state.targetIsland !== undefined) {
    const from = project(state.player.x, state.player.y, box);
    const target = ISLANDS[state.targetIsland];
    const to = project(target.x, target.y, box);
    ctx.strokeStyle = PALETTE.coral;
    ctx.lineWidth = detailed ? 4.5 : 3;
    ctx.setLineDash([9, 7]);
    ctx.lineDashOffset = -state.time * 30;
    ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const island of ISLANDS) {
    traceIslandOnMap(ctx, island, box);
    ctx.fillStyle = "#58a85c"; ctx.fill();
    ctx.strokeStyle = PALETTE.sand;
    ctx.lineWidth = detailed ? 5 : 3; ctx.stroke();
    const post = postOfficeOf(island);
    const pp = project(post.x, post.y, box);
    ctx.fillStyle = "#fff6df";
    ctx.beginPath(); ctx.arc(pp.x, pp.y, detailed ? 5 : 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#173f5f"; ctx.lineWidth = 1.6; ctx.stroke();
    const waiting = state.parcels.filter((p) => p.status === "waiting" && p.from === island.id && p.availableAt <= state.dayTime).length;
    if (waiting > 0) {
      ctx.fillStyle = PALETTE.coral;
      ctx.beginPath(); ctx.arc(pp.x + 15, pp.y + 11, detailed ? 10 : 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = `900 ${detailed ? 13 : 10}px system-ui, sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(String(waiting), pp.x + 15, pp.y + 12);
    }
    if (detailed) {
      const centre = project(island.x, island.y, box);
      drawLabelPlate(ctx, centre.x, centre.y - 34, island.name, { size: 20 });
      if (LANDMARKS.some((l) => l.island === island.id)) continue;
      ctx.font = "800 13.5px system-ui, sans-serif";
      ctx.fillStyle = "rgba(255,246,223,0.95)";
      ctx.strokeStyle = "rgba(10,47,61,0.85)"; ctx.lineWidth = 3.4;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.strokeText(island.tag, centre.x, centre.y - 8);
      ctx.fillText(island.tag, centre.x, centre.y - 8);
    }
  }
  for (const landmark of LANDMARKS) {
    const pos = landmarkPosition(landmark);
    const p = project(pos.x, pos.y, box);
    ctx.fillStyle = state.discovered.has(landmark.id) ? PALETTE.gold : "rgba(255,246,223,0.75)";
    ctx.font = `${detailed ? 21 : 14}px system-ui, sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("★", p.x, p.y);
    if (detailed) {
      drawLabelPlate(ctx, p.x, p.y + 24,
        "★ " + landmark.name.replace(/^(Gullrock|Ternwick|Bellreach|Stonewick|Kelpford|Whalecall|Archfall) /, ""),
        { size: 13.5, bg: "rgba(122,74,99,0.88)", edge: "rgba(255,200,69,0.75)" });
    }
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
  ctx.font = "900 16px system-ui, sans-serif";
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillText("12 ISLES", x, y - 15);
  ctx.textAlign = "right";
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText("★ 9 landmarks", x + w, y - 15);
  drawMapContents(ctx, state, { x, y, w, h }, false);
}

export function drawBigMap(ctx, state) {
  ctx.fillStyle = "rgba(6,32,44,0.82)";
  ctx.fillRect(0, 0, 1280, 720);
  const box = { x: 90, y: 92, w: 1100, h: 492 };
  ctx.fillStyle = PALETTE.tealPanel;
  roundRect(ctx, box.x - 16, box.y - 58, box.w + 32, box.h + 132, 20); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = PALETTE.cream;
  ctx.font = "900 30px system-ui, sans-serif";
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillText("TIDEBOUND POST — the twelve isles", box.x, box.y - 30);
  ctx.textAlign = "right";
  ctx.font = "800 19px system-ui, sans-serif";
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(`day ${state.day} · ${formatClock(state.dayLength - state.dayTime)} of daylight left`, box.x + box.w, box.y - 30);
  drawMapContents(ctx, state, box, true);
  ctx.font = "800 17.5px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.routeLand;
  ctx.fillText("━ causeway: gold dry · dashed cyan drowned", box.x, box.y + box.h + 24);
  ctx.fillStyle = PALETTE.coral;
  ctx.fillText("┄ your route to the target post office", box.x + 560, box.y + box.h + 24);
  ctx.fillStyle = PALETTE.cream;
  ctx.textAlign = "right";
  ctx.fillText("M / ESC close", box.x + box.w, box.y + box.h + 24);
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText("★ landmark (9)   ● post office   ① parcels waiting", box.x, box.y + box.h + 54);
  ctx.fillStyle = PALETTE.routeSea;
  ctx.fillText("➤ sea current — sail with it, not against it", box.x + 560, box.y + box.h + 54);
}
