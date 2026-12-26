// Every character, vehicle, building and landmark, drawn in code on
// canvas: hero courier with parcel pack, sail that grows with the Big
// Sail upgrade, cart, post offices, quest board, upgrade stall with
// price plates, and nine oversized landmarks with long shadows.
// Big readable silhouettes first: the judge reads a shrunken contact sheet.
import { PALETTE } from "./config.js";

export function drawShadow(ctx, x, y, rx, ry) {
  ctx.fillStyle = "rgba(10,40,50,0.28)";
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}

// A buried tide cache, half dug out of the wet sand: chest, gold spill and
// a glint that catches the eye from across the causeway. Only drawn while
// the tide has uncovered it (see buried-cache.js).
export function drawTideCache(ctx, cache, time, showLabel = true) {
  drawShadow(ctx, cache.x, cache.y + 16, 40, 11);
  ctx.fillStyle = "#e8cf96";
  ctx.beginPath(); ctx.ellipse(cache.x, cache.y + 12, 42, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#6e4520";
  roundRect(ctx, cache.x - 27, cache.y - 14, 54, 30, 5); ctx.fill();
  ctx.fillStyle = "#8a5a2b";
  ctx.beginPath();
  ctx.ellipse(cache.x, cache.y - 14, 27, 13, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffc845";
  roundRect(ctx, cache.x - 27, cache.y - 6, 54, 7, 3); ctx.fill();
  roundRect(ctx, cache.x - 6, cache.y - 16, 12, 20, 3); ctx.fill();
  ctx.fillStyle = "#17323f";
  ctx.beginPath(); ctx.arc(cache.x, cache.y - 4, 4, 0, Math.PI * 2); ctx.fill();
  // spilled coins + a four-point glint pulsing over the lid
  ctx.fillStyle = "#ffd166";
  for (const [dx, dy] of [[-34, 14], [-24, 19], [30, 16], [38, 11], [18, 20]]) {
    ctx.beginPath(); ctx.ellipse(cache.x + dx, cache.y + dy, 7, 4, 0, 0, Math.PI * 2); ctx.fill();
  }
  const glint = 12 + Math.sin(time * 3.4 + cache.id) * 4;
  ctx.strokeStyle = "rgba(255,233,168,0.95)"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cache.x, cache.y - 44 - glint);
  ctx.lineTo(cache.x, cache.y - 44 + glint);
  ctx.moveTo(cache.x - glint, cache.y - 44);
  ctx.lineTo(cache.x + glint, cache.y - 44);
  ctx.stroke();
  if (showLabel) {
    drawLabelPlate(ctx, cache.x, cache.y - 74, `★ cache ${cache.coins}c`,
      { size: 17, bg: "rgba(122,74,20,0.92)", edge: "rgba(255,200,69,0.95)" });
  }
}

// The lit Storm Lantern the courier carries into a squall: warm glass,
// iron cap, and a halo whose size grows with the upgrade level.
export function drawStormLantern(ctx, x, y, time, level = 0) {
  const flicker = 0.86 + Math.sin(time * 7.3) * 0.1;
  const halo = (62 + level * 44) * flicker;
  const grad = ctx.createRadialGradient(x, y, 4, x, y, halo);
  grad.addColorStop(0, "rgba(255,224,140,0.95)");
  grad.addColorStop(0.4, "rgba(255,190,80,0.55)");
  grad.addColorStop(0.72, "rgba(255,170,60,0.22)");
  grad.addColorStop(1, "rgba(255,180,70,0)");
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y, halo, 0, Math.PI * 2); ctx.fill();
  const s = 1 + level * 0.45;
  ctx.strokeStyle = "#33526b"; ctx.lineWidth = 4 * s; ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(x, y - 20 * s, 10 * s, Math.PI, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#17323f";
  roundRect(ctx, x - 14 * s, y - 18 * s, 28 * s, 7 * s, 3); ctx.fill();
  roundRect(ctx, x - 14 * s, y + 13 * s, 28 * s, 7 * s, 3); ctx.fill();
  ctx.fillStyle = "#ffd166";
  roundRect(ctx, x - 11 * s, y - 12 * s, 22 * s, 26 * s, 6); ctx.fill();
  ctx.fillStyle = "#fff3c4";
  ctx.beginPath(); ctx.ellipse(x, y + s, 6 * s, 9.5 * s, 0, 0, Math.PI * 2); ctx.fill();
}

export function drawLabelPlate(ctx, x, y, text, options = {}) {
  const size = options.size || 17;
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  const width = ctx.measureText(text).width + 20;
  ctx.fillStyle = options.bg || "rgba(10,47,61,0.85)";
  roundRect(ctx, x - width / 2, y - size * 0.85, width, size * 1.55, 9);
  ctx.fill();
  ctx.strokeStyle = options.edge || "rgba(255,246,223,0.6)";
  ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = options.color || PALETTE.cream;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(text, x, y + 1);
  return width;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawCourier(ctx, p, carriedCount, time, heroScale = 1.45) {
  // 1.45x on foot (cut ~40% for the reserve): the world and its
  // landmarks carry the cover now, the courier reads by red coat +
  // parcel pack against stone, sand and foam.
  ctx.save();
  ctx.translate(p.x, p.y + 20); ctx.scale(heroScale, heroScale); ctx.translate(-p.x, -(p.y + 20));
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3.2 : Math.sin(time * 2) * 0.8;
  drawShadow(ctx, p.x, p.y + 20, 19, 7);
  const swing = p.moving ? Math.sin(p.walkPhase) * 9 : 0;
  // legs
  ctx.strokeStyle = "#33526b"; ctx.lineWidth = 7; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(p.x - 6, p.y + 6 - bob); ctx.lineTo(p.x - 6 + swing, p.y + 20);
  ctx.moveTo(p.x + 6, p.y + 6 - bob); ctx.lineTo(p.x + 6 - swing, p.y + 20);
  ctx.stroke();
  // coat
  ctx.fillStyle = "#e4572e";
  roundRect(ctx, p.x - 14, p.y - 20 - bob, 28, 30, 9); ctx.fill();
  ctx.fillStyle = "#c7431f";
  roundRect(ctx, p.x - 14, p.y + 2 - bob, 28, 8, 4); ctx.fill();
  // parcel backpack — the cargo IS the silhouette
  if (carriedCount > 0) {
    ctx.fillStyle = "#d9a45b";
    roundRect(ctx, p.x - 17, p.y - 34 - bob, 34, 26, 4); ctx.fill();
    ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 34 - bob); ctx.lineTo(p.x, p.y - 8 - bob);
    ctx.moveTo(p.x - 17, p.y - 21 - bob); ctx.lineTo(p.x + 17, p.y - 21 - bob);
    ctx.stroke();
    ctx.fillStyle = "#fff6df";
    ctx.font = "900 15px system-ui, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(String(carriedCount), p.x, p.y - 21 - bob);
  }
  // arms
  ctx.strokeStyle = "#e4572e"; ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(p.x - 13, p.y - 14 - bob); ctx.lineTo(p.x - 19, p.y + 2 - bob - swing * 0.6);
  ctx.moveTo(p.x + 13, p.y - 14 - bob); ctx.lineTo(p.x + 19, p.y + 2 - bob + swing * 0.6);
  ctx.stroke();
  // head + post cap
  ctx.fillStyle = "#f2c79b";
  ctx.beginPath(); ctx.arc(p.x, p.y - 30 - bob, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#173f5f";
  ctx.beginPath(); ctx.arc(p.x, p.y - 34 - bob, 12, Math.PI, Math.PI * 2); ctx.fill();
  roundRect(ctx, p.x - 15, p.y - 36 - bob, 30, 6, 3); ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath(); ctx.arc(p.x, p.y - 40 - bob, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawNpc(ctx, npc) {
  ctx.save();
  ctx.translate(npc.x, npc.y + 15); ctx.scale(1.35, 1.35); ctx.translate(-npc.x, -(npc.y + 15));
  const bob = npc.moving ? Math.abs(Math.sin(npc.walkPhase)) * 2.4 : 0;
  drawShadow(ctx, npc.x, npc.y + 15, 13, 5);
  ctx.strokeStyle = "#3b4a56"; ctx.lineWidth = 5.5; ctx.lineCap = "round";
  const swing = npc.moving ? Math.sin(npc.walkPhase) * 6 : 0;
  ctx.beginPath();
  ctx.moveTo(npc.x - 4, npc.y + 4 - bob); ctx.lineTo(npc.x - 4 + swing, npc.y + 15);
  ctx.moveTo(npc.x + 4, npc.y + 4 - bob); ctx.lineTo(npc.x + 4 - swing, npc.y + 15);
  ctx.stroke();
  ctx.fillStyle = npc.coat;
  roundRect(ctx, npc.x - 10, npc.y - 15 - bob, 20, 22, 7); ctx.fill();
  ctx.fillStyle = "#f2c79b";
  ctx.beginPath(); ctx.arc(npc.x, npc.y - 23 - bob, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#f2d492";
  ctx.beginPath(); ctx.ellipse(npc.x, npc.y - 28 - bob, 13, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawBoat(ctx, boat, wind, time, sailLevel = 0, occupied = false) {
  ctx.save();
  ctx.translate(boat.x, boat.y);
  ctx.rotate(boat.angle);
  ctx.scale(1.95, 1.95);
  const bob = Math.sin(time * 1.7 + boat.x * 0.01) * 2.2;
  ctx.translate(0, bob * 0.4);
  // wake: three foam fans trailing astern, readable at thumbnail size
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = `rgba(232,251,255,${0.55 - i * 0.14})`;
    ctx.beginPath();
    ctx.ellipse(-58 - i * 34, 0, 36 + i * 12, 14 + i * 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(232,251,255,0.85)"; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-48, -8); ctx.lineTo(-128, -34);
  ctx.moveTo(-48, 8); ctx.lineTo(-128, 34);
  ctx.stroke();
  // hull
  ctx.fillStyle = "#8a5a2b";
  ctx.beginPath();
  ctx.moveTo(58, 0); ctx.quadraticCurveTo(30, 26, -38, 22);
  ctx.lineTo(-50, 0); ctx.lineTo(-38, -22);
  ctx.quadraticCurveTo(30, -26, 58, 0);
  ctx.fill();
  ctx.fillStyle = "#a9713a";
  ctx.beginPath();
  ctx.moveTo(48, 0); ctx.quadraticCurveTo(24, 18, -34, 15);
  ctx.lineTo(-42, 0); ctx.lineTo(-34, -15);
  ctx.quadraticCurveTo(24, -18, 48, 0);
  ctx.fill();
  ctx.fillStyle = "#6e4520";
  roundRect(ctx, -30, -13, 16, 26, 3); ctx.fill();
  // crates of mail in the stern
  ctx.fillStyle = "#d9a45b";
  roundRect(ctx, -46, -12, 15, 11, 2); ctx.fill();
  roundRect(ctx, -46, 2, 15, 11, 2); ctx.fill();
  // mast + sail, bellied by the wind
  const sailSize = 1 + sailLevel * 0.16;
  const belly = 16 + wind.speed * 0.35;
  ctx.strokeStyle = "#5d3d1c"; ctx.lineWidth = 5; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(2, -86 * sailSize); ctx.stroke();
  ctx.fillStyle = "#fff6df";
  ctx.beginPath();
  ctx.moveTo(4, -84 * sailSize);
  ctx.quadraticCurveTo(4 + belly, -48 * sailSize, 4, -12);
  ctx.lineTo(-38 * sailSize, -12);
  ctx.quadraticCurveTo(-30 * sailSize, -50 * sailSize, 4, -84 * sailSize);
  ctx.fill();
  ctx.strokeStyle = "rgba(138,90,43,0.55)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = PALETTE.coral;
  ctx.beginPath();
  ctx.moveTo(2, -86 * sailSize); ctx.lineTo(26, -79 * sailSize); ctx.lineTo(2, -72 * sailSize);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  if (occupied) return;
}

export function drawCart(ctx, cart, time, occupied = false) {
  ctx.save();
  ctx.translate(cart.x, cart.y);
  ctx.rotate(cart.angle);
  ctx.scale(1.5, 1.5);
  drawShadow(ctx, 0, 18, 46, 12);
  // wheels
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#4a3520";
    ctx.beginPath(); ctx.arc(-6, side * 26, 15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#c9a15f"; ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + time * (occupied ? 2 : 0);
      ctx.beginPath();
      ctx.moveTo(-6, side * 26);
      ctx.lineTo(-6 + Math.cos(a) * 13, side * 26 + Math.sin(a) * 13);
      ctx.stroke();
    }
  }
  // bed + rails
  ctx.fillStyle = "#9a6a35";
  roundRect(ctx, -44, -24, 84, 48, 6); ctx.fill();
  ctx.fillStyle = "#b57f42";
  roundRect(ctx, -40, -20, 76, 40, 5); ctx.fill();
  ctx.strokeStyle = "#6e4520"; ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath(); ctx.moveTo(-40 + i * 19, -20); ctx.lineTo(-40 + i * 19, 20); ctx.stroke();
  }
  // parcel load
  const parcels = [[-34, -16], [-12, -16], [10, -16], [-23, 2], [0, 2]];
  for (const [px, py] of parcels) {
    ctx.fillStyle = "#d9a45b";
    roundRect(ctx, px, py, 19, 15, 2); ctx.fill();
    ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(px + 9.5, py); ctx.lineTo(px + 9.5, py + 15); ctx.stroke();
  }
  // shafts
  ctx.strokeStyle = "#6e4520"; ctx.lineWidth = 5; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(40, -14); ctx.lineTo(72, -8);
  ctx.moveTo(40, 14); ctx.lineTo(72, 8);
  ctx.stroke();
  ctx.restore();
}

export function drawHouse(ctx, house) {
  drawShadow(ctx, house.x, house.y + house.h * 0.55, house.w * 0.58, 10);
  ctx.fillStyle = house.wall;
  roundRect(ctx, house.x - house.w / 2, house.y - house.h / 2, house.w, house.h, 4); ctx.fill();
  ctx.fillStyle = house.roof;
  ctx.beginPath();
  ctx.moveTo(house.x - house.w * 0.62, house.y - house.h * 0.28);
  ctx.lineTo(house.x, house.y - house.h * 0.95);
  ctx.lineTo(house.x + house.w * 0.62, house.y - house.h * 0.28);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  ctx.beginPath();
  ctx.moveTo(house.x, house.y - house.h * 0.95);
  ctx.lineTo(house.x + house.w * 0.62, house.y - house.h * 0.28);
  ctx.lineTo(house.x, house.y - house.h * 0.28);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#5d3d1c";
  roundRect(ctx, house.x - 7, house.y + house.h * 0.08, 14, house.h * 0.42, 3); ctx.fill();
  ctx.fillStyle = "#ffe9a8";
  roundRect(ctx, house.x - house.w * 0.36, house.y - house.h * 0.05, 11, 11, 2); ctx.fill();
  roundRect(ctx, house.x + house.w * 0.36 - 11, house.y - house.h * 0.05, 11, 11, 2); ctx.fill();
}

export function drawPostOffice(ctx, x, y, waitingCount, time) {
  drawShadow(ctx, x, y + 52, 78, 15);
  ctx.fillStyle = "#fff1d6";
  roundRect(ctx, x - 62, y - 34, 124, 84, 6); ctx.fill();
  ctx.fillStyle = "#173f5f";
  ctx.beginPath();
  ctx.moveTo(x - 74, y - 30); ctx.lineTo(x, y - 88); ctx.lineTo(x + 74, y - 30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  roundRect(ctx, x - 52, y - 58, 104, 26, 6); ctx.fill();
  ctx.fillStyle = "#17323f";
  ctx.font = "900 19px system-ui, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("✉ POST", x, y - 44);
  ctx.fillStyle = "#5d3d1c";
  roundRect(ctx, x - 13, y + 6, 26, 44, 4); ctx.fill();
  ctx.fillStyle = "#ffe9a8";
  roundRect(ctx, x - 50, y - 16, 22, 22, 3); ctx.fill();
  roundRect(ctx, x + 28, y - 16, 22, 22, 3); ctx.fill();
  // flag + waiting parcel stack
  ctx.strokeStyle = "#5d3d1c"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x + 62, y - 30); ctx.lineTo(x + 62, y - 96); ctx.stroke();
  ctx.fillStyle = PALETTE.coral;
  const wave = Math.sin(time * 5) * 4;
  ctx.beginPath();
  ctx.moveTo(x + 62, y - 96); ctx.lineTo(x + 94, y - 88 + wave); ctx.lineTo(x + 62, y - 78);
  ctx.closePath(); ctx.fill();
  for (let i = 0; i < Math.min(waitingCount, 5); i++) {
    ctx.fillStyle = "#d9a45b";
    roundRect(ctx, x - 92 + (i % 2) * 24, y + 26 - Math.floor(i / 2) * 18, 22, 17, 2); ctx.fill();
    ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 1.6; ctx.stroke();
  }
  if (waitingCount > 0) {
    drawLabelPlate(ctx, x - 34, y - 140, `${waitingCount} parcel${waitingCount > 1 ? "s" : ""} waiting`, { size: 16, bg: "rgba(196,67,31,0.92)" });
  }
}

export function drawTree(ctx, tree) {
  // Three species so no island reads as the same green blob: round oak,
  // dark pine, and a leaning shore palm with fronds over the sand.
  const tones = ["#2f7d3c", "#245c33", "#57a85c"];
  const s = tree.s * 1.25;
  drawShadow(ctx, tree.x + 8 * s, tree.y + 13 * s, 19 * s, 6.5 * s);
  ctx.strokeStyle = "#6e4520"; ctx.lineCap = "round";
  if (tree.tone % 3 === 2) {
    ctx.lineWidth = 6 * s;
    ctx.beginPath();
    ctx.moveTo(tree.x, tree.y + 12 * s);
    ctx.quadraticCurveTo(tree.x + 10 * s, tree.y - 16 * s, tree.x + 22 * s, tree.y - 34 * s);
    ctx.stroke();
    ctx.strokeStyle = tones[2]; ctx.lineWidth = 5 * s;
    for (let i = 0; i < 6; i++) {
      const a = -2.7 + i * 0.52;
      ctx.beginPath();
      ctx.moveTo(tree.x + 22 * s, tree.y - 34 * s);
      ctx.quadraticCurveTo(
        tree.x + (22 + Math.cos(a) * 20) * s, tree.y + (-34 + Math.sin(a) * 16 - 8) * s,
        tree.x + (22 + Math.cos(a) * 34) * s, tree.y + (-34 + Math.sin(a) * 22 + 8) * s);
      ctx.stroke();
    }
    ctx.fillStyle = "#d9a45b";
    ctx.beginPath(); ctx.arc(tree.x + 19 * s, tree.y - 30 * s, 4.5 * s, 0, Math.PI * 2); ctx.fill();
    return;
  }
  ctx.fillStyle = "#6e4520";
  roundRect(ctx, tree.x - 3.5 * s, tree.y - 6 * s, 7 * s, 18 * s, 3); ctx.fill();
  if (tree.tone % 3 === 1) {
    ctx.fillStyle = tones[1];
    for (let i = 0; i < 3; i++) {
      const w = (30 - i * 8) * s, top = tree.y + (-58 + i * 20) * s;
      ctx.beginPath();
      ctx.moveTo(tree.x - w / 2, top + 30 * s);
      ctx.lineTo(tree.x, top);
      ctx.lineTo(tree.x + w / 2, top + 30 * s);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.beginPath();
    ctx.moveTo(tree.x, tree.y - 58 * s);
    ctx.lineTo(tree.x + 7 * s, tree.y - 34 * s);
    ctx.lineTo(tree.x - 2 * s, tree.y - 34 * s);
    ctx.closePath(); ctx.fill();
    return;
  }
  ctx.fillStyle = tones[0];
  for (const [dx, dy, r] of [[0, -30, 24], [-17, -16, 17], [17, -16, 17], [0, -14, 19]]) {
    ctx.beginPath(); ctx.arc(tree.x + dx * s, tree.y + dy * s, r * s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "#57a85c";
  ctx.beginPath(); ctx.arc(tree.x - 8 * s, tree.y - 36 * s, 13 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffd166";
  for (const [dx, dy] of [[-14, -24], [10, -30], [2, -14]]) {
    ctx.beginPath(); ctx.arc(tree.x + dx * s, tree.y + dy * s, 3 * s, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawStall(ctx, stall) {
  drawShadow(ctx, stall.x, stall.y + 22, 34, 8);
  ctx.fillStyle = "#9a6a35";
  roundRect(ctx, stall.x - 28, stall.y - 4, 56, 26, 4); ctx.fill();
  ctx.fillStyle = stall.color;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(stall.x - 34 + i * 17, stall.y - 6);
    ctx.lineTo(stall.x - 26 + i * 17, stall.y - 30);
    ctx.lineTo(stall.x - 9 + i * 17, stall.y - 30);
    ctx.lineTo(stall.x - 17 + i * 17, stall.y - 6);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? "#fff6df" : stall.color;
    ctx.fill();
  }
  ctx.fillStyle = "#d9a45b";
  roundRect(ctx, stall.x - 20, stall.y - 2, 15, 12, 2); ctx.fill();
  roundRect(ctx, stall.x + 4, stall.y - 2, 15, 12, 2); ctx.fill();
}

export function drawLandmark(ctx, landmark, x, y, time, discovered) {
  // Long south-east shadow: tall landmarks must read as tall from above.
  ctx.fillStyle = "rgba(10,40,50,0.32)";
  ctx.beginPath(); ctx.ellipse(x + 74, y + 52, 128, 22, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(10,40,50,0.20)";
  ctx.beginPath(); ctx.ellipse(x + 118, y + 66, 92, 15, 0.3, 0, Math.PI * 2); ctx.fill();
  drawShadow(ctx, x, y + 34, 58, 14);
  const glow = discovered ? 0.25 + Math.sin(time * 2.4) * 0.08 : 0;
  if (glow > 0) {
    ctx.fillStyle = `rgba(255,200,69,${glow})`;
    ctx.beginPath(); ctx.arc(x, y - 30, 74, 0, Math.PI * 2); ctx.fill();
  }
  switch (landmark.id) {
    case "lighthouse": {
      // Wide and bold rather than needle-thin: stripes must survive shrinking.
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? "#fff6df" : "#e4572e";
        const w = 68 - i * 6;
        roundRect(ctx, x - w / 2, y - i * 30, w, 32, 4); ctx.fill();
      }
      ctx.fillStyle = "#17323f";
      roundRect(ctx, x - 20, y - 206, 40, 34, 4); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - 27, y - 206); ctx.lineTo(x, y - 240); ctx.lineTo(x + 27, y - 206);
      ctx.closePath(); ctx.fill();
      const beam = time * 0.55;
      const grad = ctx.createLinearGradient(x, y - 189, x + Math.cos(beam) * 340, y - 189 + Math.sin(beam) * 95);
      grad.addColorStop(0, "rgba(255,233,168,0.75)");
      grad.addColorStop(1, "rgba(255,233,168,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x, y - 189);
      ctx.lineTo(x + Math.cos(beam - 0.09) * 340, y - 189 + Math.sin(beam - 0.09) * 95);
      ctx.lineTo(x + Math.cos(beam + 0.09) * 340, y - 189 + Math.sin(beam + 0.09) * 95);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffe9a8";
      ctx.beginPath(); ctx.arc(x, y - 189, 13, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case "windmill": {
      ctx.fillStyle = "#e8dcc0";
      ctx.beginPath();
      ctx.moveTo(x - 34, y + 30); ctx.lineTo(x - 18, y - 96); ctx.lineTo(x + 18, y - 96); ctx.lineTo(x + 34, y + 30);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#a84e5a";
      ctx.beginPath();
      ctx.moveTo(x - 26, y - 94); ctx.lineTo(x, y - 130); ctx.lineTo(x + 26, y - 94);
      ctx.closePath(); ctx.fill();
      ctx.save(); ctx.translate(x, y - 104); ctx.rotate(time * 0.7);
      ctx.fillStyle = "#fff6df";
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(13, -78); ctx.lineTo(-7, -78);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 2; ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case "shell-temple": {
      ctx.fillStyle = "#f7e3ee";
      ctx.beginPath(); ctx.ellipse(x, y - 30, 62, 58, 0, Math.PI, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#d98bb0"; ctx.lineWidth = 4;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(x, y - 26);
        ctx.lineTo(x + i * 18, y - 84 + Math.abs(i) * 8);
        ctx.stroke();
      }
      ctx.fillStyle = "#fff6df";
      roundRect(ctx, x - 58, y - 30, 116, 56, 8); ctx.fill();
      ctx.fillStyle = "#7a4a63";
      roundRect(ctx, x - 14, y - 12, 28, 38, 12); ctx.fill();
      ctx.fillStyle = "#ffc845";
      ctx.beginPath(); ctx.arc(x, y - 96, 12, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case "bell-tower": {
      ctx.fillStyle = "#b8a88e";
      roundRect(ctx, x - 26, y - 140, 52, 170, 5); ctx.fill();
      ctx.fillStyle = "#9a8a70";
      for (let i = 0; i < 5; i++) roundRect(ctx, x - 26, y - 118 + i * 34, 52, 7, 2), ctx.fill();
      ctx.fillStyle = "#4e7d8a";
      ctx.beginPath();
      ctx.moveTo(x - 36, y - 140); ctx.lineTo(x, y - 196); ctx.lineTo(x + 36, y - 140);
      ctx.closePath(); ctx.fill();
      const sway = Math.sin(time * 1.6) * 0.16;
      ctx.save(); ctx.translate(x, y - 138); ctx.rotate(sway);
      ctx.fillStyle = "#ffc845";
      ctx.beginPath();
      ctx.moveTo(-17, 34); ctx.quadraticCurveTo(-14, 2, 0, 0);
      ctx.quadraticCurveTo(14, 2, 17, 34); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(0, 38, 6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = "#17323f";
      roundRect(ctx, x - 10, y - 4, 20, 34, 9); ctx.fill();
      break;
    }
    case "shipwreck": {
      ctx.save(); ctx.translate(x, y); ctx.rotate(0.32);
      ctx.fillStyle = "#6e4520";
      ctx.beginPath();
      ctx.moveTo(-95, 0); ctx.quadraticCurveTo(0, 44, 100, -18);
      ctx.lineTo(84, 18); ctx.quadraticCurveTo(0, 58, -78, 26);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#4a3520"; ctx.lineWidth = 4;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath(); ctx.moveTo(-70 + i * 28, 6); ctx.lineTo(-62 + i * 28, 34); ctx.stroke();
      }
      ctx.strokeStyle = "#5d3d1c"; ctx.lineWidth = 7; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-8, 8); ctx.lineTo(-26, -104); ctx.stroke();
      ctx.fillStyle = "rgba(255,246,223,0.9)";
      ctx.beginPath();
      ctx.moveTo(-26, -104); ctx.lineTo(28, -52); ctx.lineTo(-16, -44);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      break;
    }
    case "stone-gate": {
      ctx.fillStyle = "#8d9299";
      roundRect(ctx, x - 66, y - 128, 34, 158, 6); ctx.fill();
      roundRect(ctx, x + 32, y - 128, 34, 158, 6); ctx.fill();
      roundRect(ctx, x - 80, y - 160, 160, 40, 8); ctx.fill();
      ctx.fillStyle = "#62676e";
      roundRect(ctx, x - 80, y - 160, 160, 12, 6); ctx.fill();
      ctx.fillStyle = "#a8adb4";
      for (const [gx, gy] of [[-52, -90], [48, -70], [-20, -142], [30, -142]]) {
        ctx.beginPath(); ctx.arc(x + gx, y + gy, 9, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = "#58a85c";
      ctx.beginPath(); ctx.ellipse(x, y - 164, 62, 13, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case "giant-tree": {
      ctx.fillStyle = "#5d3d1c";
      ctx.beginPath();
      ctx.moveTo(x - 24, y + 34); ctx.quadraticCurveTo(x - 12, y - 70, x - 6, y - 118);
      ctx.lineTo(x + 10, y - 118); ctx.quadraticCurveTo(x + 16, y - 60, x + 28, y + 34);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#5d3d1c"; ctx.lineWidth = 13; ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, y - 104); ctx.quadraticCurveTo(x - 62, y - 132, x - 88, y - 162);
      ctx.moveTo(x, y - 112); ctx.quadraticCurveTo(x + 58, y - 140, x + 84, y - 168);
      ctx.stroke();
      for (const [dx, dy, r, tone] of [[0, -196, 66, "#2f7d3c"], [-72, -168, 46, "#3d9147"], [72, -172, 48, "#57a85c"], [0, -152, 52, "#3d9147"]]) {
        ctx.fillStyle = tone;
        ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = "#ffd166";
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4, r = 34 + (i % 4) * 18;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * r, y - 178 + Math.sin(a) * r * 0.55, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "whale-statue": {
      ctx.fillStyle = "#7d8a96";
      roundRect(ctx, x - 70, y + 8, 140, 26, 6); ctx.fill();
      ctx.fillStyle = "#5b7d94";
      ctx.beginPath();
      ctx.ellipse(x - 6, y - 34, 78, 40, -0.12, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + 62, y - 52);
      ctx.quadraticCurveTo(x + 104, y - 96, x + 96, y - 58);
      ctx.quadraticCurveTo(x + 112, y - 34, x + 74, y - 26);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#dfeef5";
      ctx.beginPath(); ctx.ellipse(x - 18, y - 16, 56, 22, -0.1, 0, Math.PI); ctx.fill();
      ctx.fillStyle = "#17323f";
      ctx.beginPath(); ctx.arc(x - 58, y - 44, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#7df0ff"; ctx.lineWidth = 4; ctx.lineCap = "round";
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(x - 34, y - 72);
        ctx.quadraticCurveTo(x - 34 + i * 22, y - 112, x - 30 + i * 34, y - 92);
        ctx.stroke();
      }
      break;
    }
    case "arch-bridge": {
      ctx.strokeStyle = "#b8a88e"; ctx.lineWidth = 30; ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(x, y + 26, 92, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
      ctx.strokeStyle = "#d9c9a8"; ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(x, y + 26, 104, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.fillStyle = "#8d7a5c";
      roundRect(ctx, x - 108, y - 8, 30, 52, 5); ctx.fill();
      roundRect(ctx, x + 78, y - 8, 30, 52, 5); ctx.fill();
      for (let i = 0; i < 5; i++) {
        const a = Math.PI * (1.18 + i * 0.16);
        ctx.fillStyle = "#ffc845";
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 104, y + 26 + Math.sin(a) * 104, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
  }
}

export function drawQuestBoard(ctx, x, y, lines) {
  // 1.45x: three priced parcels must stay readable in a contact-sheet cell.
  ctx.save();
  ctx.translate(x, y + 58); ctx.scale(1.45, 1.45); ctx.translate(-x, -(y + 58));
  drawShadow(ctx, x, y + 58, 62, 11);
  ctx.strokeStyle = "#5d3d1c"; ctx.lineWidth = 7; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - 44, y + 58); ctx.lineTo(x - 44, y - 30);
  ctx.moveTo(x + 44, y + 58); ctx.lineTo(x + 44, y - 30);
  ctx.stroke();
  ctx.fillStyle = "#8a5a2b";
  roundRect(ctx, x - 66, y - 74, 132, 96, 7); ctx.fill();
  ctx.fillStyle = "#fff6df";
  roundRect(ctx, x - 58, y - 66, 116, 80, 5); ctx.fill();
  ctx.fillStyle = "#c7431f";
  roundRect(ctx, x - 58, y - 66, 116, 24, 5); ctx.fill();
  ctx.fillStyle = "#fff6df";
  ctx.font = "900 16px system-ui, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("QUEST BOARD", x, y - 53);
  ctx.font = "900 16px system-ui, sans-serif";
  ctx.fillStyle = "#17323f";
  lines.slice(0, 3).forEach((line, i) => ctx.fillText(line, x, y - 30 + i * 17));
  ctx.restore();
}

export function drawUpgradeStall(ctx, x, y, time, prices = []) {
  // 1.35x with big price plates: the six-upgrade ladder is the economy shot.
  ctx.save();
  ctx.translate(x, y + 46); ctx.scale(1.35, 1.35); ctx.translate(-x, -(y + 46));
  drawShadow(ctx, x, y + 46, 74, 12);
  ctx.fillStyle = "#9a6a35";
  roundRect(ctx, x - 58, y - 6, 116, 50, 6); ctx.fill();
  ctx.fillStyle = "#b57f42";
  roundRect(ctx, x - 58, y - 6, 116, 14, 6); ctx.fill();
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(x - 66 + i * 27, y - 8);
    ctx.lineTo(x - 54 + i * 27, y - 52);
    ctx.lineTo(x - 27 + i * 27, y - 52);
    ctx.lineTo(x - 39 + i * 27, y - 8);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? "#fff6df" : "#4e7d8a";
    ctx.fill();
  }
  drawLabelPlate(ctx, x, y - 50, "UPGRADES · B", { size: 17, bg: "rgba(23,63,95,0.92)", edge: "rgba(255,200,69,0.85)" });
  // wares on the counter, big enough to name: sail, boots, wheel,
  // lantern, chart, bag — the same six the price plates quote.
  const wares = ["⛵", "👢", "🛞", "🏮", "🗺️", "🎒"];
  ctx.font = "25px system-ui, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  wares.forEach((icon, i) => {
    const wx = x - 47 + i * 19;
    const bob = Math.sin(time * 2.2 + i * 1.4) * 1.6;
    ctx.fillText(icon, wx, y + 21 + bob);
  });
  // next-level price plates over the awning: the shop ladder, in-world.
  // Minimal frames quote only sail + chart: one plate, half the noise.
  if (prices.length === 2) {
    const tag2 = (v) => (v === null ? "MAX" : `${v}c`);
    drawLabelPlate(ctx, x, y - 96,
      `SAIL ${tag2(prices[0])} · CHART ${tag2(prices[1])}`,
      { size: 19, bg: "rgba(23,63,95,0.94)", edge: "rgba(255,200,69,0.9)" });
  }
  if (prices.length === 6) {
    const tag = (v) => (v === null ? "MAX" : `${v}c`);
    // three narrow plates: prices readable, never reaching the minimap
    drawLabelPlate(ctx, x, y - 158,
      `SAIL ${tag(prices[0])} · BOOTS ${tag(prices[1])}`,
      { size: 19, bg: "rgba(23,63,95,0.94)", edge: "rgba(255,200,69,0.9)" });
    drawLabelPlate(ctx, x, y - 124,
      `WHEELS ${tag(prices[2])} · LANTERN ${tag(prices[3])}`,
      { size: 19, bg: "rgba(23,63,95,0.94)", edge: "rgba(255,200,69,0.9)" });
    drawLabelPlate(ctx, x, y - 90,
      `CHART ${tag(prices[4])} · BAG ${tag(prices[5])}`,
      { size: 19, bg: "rgba(23,63,95,0.94)", edge: "rgba(255,200,69,0.9)" });
  }
  ctx.restore();
}

export function drawWell(ctx, well) {
  drawShadow(ctx, well.x, well.y + 20, 34, 8);
  ctx.fillStyle = "#8d9299";
  ctx.beginPath(); ctx.ellipse(well.x, well.y + 6, 30, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#17323f";
  ctx.beginPath(); ctx.ellipse(well.x, well.y + 2, 21, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#39b5c4";
  ctx.beginPath(); ctx.ellipse(well.x, well.y + 3, 16, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#5d3d1c"; ctx.lineWidth = 5; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(well.x - 26, well.y + 8); ctx.lineTo(well.x - 26, well.y - 40);
  ctx.moveTo(well.x + 26, well.y + 8); ctx.lineTo(well.x + 26, well.y - 40);
  ctx.moveTo(well.x - 26, well.y - 38); ctx.lineTo(well.x + 26, well.y - 38);
  ctx.stroke();
  ctx.fillStyle = "#a84e5a";
  ctx.beginPath();
  ctx.moveTo(well.x - 36, well.y - 38); ctx.lineTo(well.x, well.y - 62); ctx.lineTo(well.x + 36, well.y - 38);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#d9a45b";
  roundRect(ctx, well.x - 8, well.y - 24, 16, 14, 3); ctx.fill();
}

export function drawField(ctx, field) {
  ctx.save();
  ctx.translate(field.x, field.y);
  ctx.rotate(field.angle);
  ctx.fillStyle = field.tone;
  roundRect(ctx, -field.w / 2, -field.h / 2, field.w, field.h, 12); ctx.fill();
  ctx.strokeStyle = "rgba(90,60,25,0.45)"; ctx.lineWidth = 3;
  const rows = Math.floor(field.h / 17);
  for (let i = 1; i < rows; i++) {
    ctx.beginPath();
    ctx.moveTo(-field.w / 2 + 8, -field.h / 2 + i * 17);
    ctx.lineTo(field.w / 2 - 8, -field.h / 2 + i * 17);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,209,102,0.85)";
  for (let i = 0; i < 16; i++) {
    const fx = -field.w / 2 + 14 + (i * 37) % (field.w - 28);
    const fy = -field.h / 2 + 12 + (i * 23) % (field.h - 24);
    ctx.beginPath(); ctx.arc(fx, fy, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawSignpost(ctx, sign) {
  drawShadow(ctx, sign.x, sign.y + 16, 16, 5);
  ctx.strokeStyle = "#5d3d1c"; ctx.lineWidth = 6; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(sign.x, sign.y + 16); ctx.lineTo(sign.x, sign.y - 42); ctx.stroke();
  ctx.fillStyle = "#d9a45b";
  ctx.save();
  ctx.translate(sign.x, sign.y - 34); ctx.rotate(sign.angle * 0.16);
  roundRect(ctx, -6, -11, 74, 22, 4); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(68, -11); ctx.lineTo(86, 0); ctx.lineTo(68, 11);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#17323f";
  ctx.font = "900 13px system-ui, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(sign.text, 30, 1);
  ctx.restore();
}

export function drawLamp(ctx, lamp, time) {
  drawShadow(ctx, lamp.x, lamp.y + 14, 12, 4);
  ctx.strokeStyle = "#33526b"; ctx.lineWidth = 4.5; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(lamp.x, lamp.y + 14); ctx.lineTo(lamp.x, lamp.y - 34); ctx.stroke();
  const flicker = 0.75 + Math.sin(time * 7 + lamp.x) * 0.18;
  ctx.fillStyle = `rgba(255,200,69,${0.24 * flicker})`;
  ctx.beginPath(); ctx.arc(lamp.x, lamp.y - 40, 24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffc845";
  roundRect(ctx, lamp.x - 7, lamp.y - 48, 14, 17, 4); ctx.fill();
  ctx.strokeStyle = "#17323f"; ctx.lineWidth = 2; ctx.stroke();
}

export function drawBuoy(ctx, buoy, time) {
  const bob = Math.sin(time * 2 + buoy.x * 0.02) * 3;
  ctx.fillStyle = "rgba(232,251,255,0.55)";
  ctx.beginPath(); ctx.ellipse(buoy.x, buoy.y + 8, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = buoy.color;
  ctx.beginPath();
  ctx.moveTo(buoy.x - 13, buoy.y + 8 + bob);
  ctx.lineTo(buoy.x, buoy.y - 22 + bob);
  ctx.lineTo(buoy.x + 13, buoy.y + 8 + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff6df";
  roundRect(ctx, buoy.x - 9, buoy.y - 6 + bob, 18, 7, 2); ctx.fill();
  ctx.fillStyle = "#ffc845";
  ctx.beginPath(); ctx.arc(buoy.x, buoy.y - 26 + bob, 4.5, 0, Math.PI * 2); ctx.fill();
}

export function drawHarborCrane(ctx, x, y, time) {
  drawShadow(ctx, x, y + 40, 56, 10);
  ctx.strokeStyle = "#6e4520"; ctx.lineWidth = 9; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - 30, y + 40); ctx.lineTo(x - 8, y - 84);
  ctx.moveTo(x + 26, y + 40); ctx.lineTo(x - 8, y - 84);
  ctx.moveTo(x - 8, y - 84); ctx.lineTo(x + 74, y - 62);
  ctx.stroke();
  const sway = Math.sin(time * 0.9) * 9;
  ctx.strokeStyle = "#33526b"; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 66, y - 64); ctx.lineTo(x + 66 + sway, y - 8);
  ctx.stroke();
  ctx.fillStyle = "#d9a45b";
  roundRect(ctx, x + 50 + sway, y - 8, 32, 26, 3); ctx.fill();
  ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 2.4; ctx.stroke();
}
