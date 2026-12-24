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
  drawLamp, drawBuoy, drawHarborCrane,
} from "./sprites.js";
import { squallViewRadius } from "./weather.js";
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
  // drifting wave strokes, deterministic grid so they never shimmer randomly
  ctx.strokeStyle = "rgba(190,240,255,0.35)";
  ctx.lineWidth = 3; ctx.lineCap = "round";
  const step = 118;
  const startX = Math.floor(view.x / step) * step;
  const startY = Math.floor(view.y / step) * step;
  for (let gx = startX; gx < view.x + view.w + step; gx += step) {
    for (let gy = startY; gy < view.y + view.h + step; gy += step) {
      const seed = Math.sin(gx * 0.37 + gy * 0.91) * 40;
      const x = gx + seed + Math.sin(state.time * 0.9 + gx * 0.01 + gy * 0.013) * 9;
      const y = gy + Math.cos(seed) * 26;
      ctx.beginPath();
      ctx.arc(x, y, 17, Math.PI * 1.08, Math.PI * 1.72);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + 34, y + 22, 11, Math.PI * 1.1, Math.PI * 1.7);
      ctx.stroke();
    }
  }
  // current arrows once the chart is owned (or while sailing, faintly)
  if (state.upgrades.currentMap > 0 || state.player.mode === "boat") {
    ctx.strokeStyle = "rgba(125,240,255,0.85)";
    ctx.fillStyle = "rgba(125,240,255,0.85)";
    ctx.lineWidth = 5.2; ctx.lineCap = "round";
    for (let gx = startX + 60; gx < view.x + view.w; gx += 230) {
      for (let gy = startY + 60; gy < view.y + view.h; gy += 230) {
        const current = currentAt(gx, gy);
        const strength = Math.hypot(current.x, current.y);
        if (strength < 7) continue;
        const angle = Math.atan2(current.y, current.x);
        const len = 46 + strength * 1.05;
        ctx.beginPath();
        ctx.moveTo(gx - Math.cos(angle) * len / 2, gy - Math.sin(angle) * len / 2);
        ctx.lineTo(gx + Math.cos(angle) * len / 2, gy + Math.sin(angle) * len / 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(gx + Math.cos(angle) * (len / 2 + 15), gy + Math.sin(angle) * (len / 2 + 15));
        ctx.lineTo(gx + Math.cos(angle + 2.6) * 17, gy + Math.sin(angle + 2.6) * 17);
        ctx.lineTo(gx + Math.cos(angle - 2.6) * 17, gy + Math.sin(angle - 2.6) * 17);
        ctx.closePath(); ctx.fill();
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
      ctx.fillStyle = "rgba(232,251,255,0.75)";
      ctx.beginPath();
      ctx.ellipse(x, y, 34, 14, angle, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.95)"; ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.ellipse(x, y, 40, 17, angle, 0, Math.PI * 2);
      ctx.stroke();
      continue;
    }
    const wet = clamp(localDepth, 0, 1);
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle);
    ctx.fillStyle = wet > 0.55 ? "#54626b" : wet > 0.18 ? "#77828a" : "#9aa0a6";
    roundRect(ctx, -27, -32, 54, 64, 10); ctx.fill();
    // sea wash climbing the stone as submergence grows
    if (wet > 0.12) {
      ctx.fillStyle = `rgba(57,181,196,${0.35 + wet * 0.45})`;
      roundRect(ctx, -27, 32 - 64 * wet, 54, 64 * wet, 8); ctx.fill();
    } else {
      ctx.fillStyle = "rgba(255,255,255,0.20)";
      roundRect(ctx, -27, -32, 54, 15, 8); ctx.fill();
    }
    ctx.strokeStyle = "rgba(40,55,65,0.5)"; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-9, -32); ctx.lineTo(-9, 32);
    ctx.moveTo(13, -32); ctx.lineTo(13, 32);
    ctx.stroke();
    ctx.restore();
    if (wet > 0.22) {
      // foam sheet + ring breaking over the half-drowned stones
      ctx.fillStyle = `rgba(232,251,255,${0.28 + wet * 0.4})`;
      ctx.beginPath();
      ctx.ellipse(x, y + 8, 38, 17, angle, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${0.55 + wet * 0.45})`;
      ctx.lineWidth = 5.5;
      const foamR = 38 + Math.sin(state.time * 2.6 + i * 1.7) * 5;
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
  traceOutline(ctx, island, 1.05);
  ctx.strokeStyle = `rgba(232,251,255,${0.55 + Math.sin(state.time * 1.8 + island.id) * 0.18})`;
  ctx.lineWidth = 6; ctx.stroke();
  // sand then grass, same outline the map uses
  traceOutline(ctx, island, 1.0);
  ctx.fillStyle = PALETTE.sand; ctx.fill();
  traceOutline(ctx, island, 0.86);
  ctx.fillStyle = grassTone(island); ctx.fill();
  traceOutline(ctx, island, 0.62);
  ctx.fillStyle = "rgba(255,255,255,0.10)"; ctx.fill();
  // village path cross
  const post = postOfficeOf(island);
  ctx.strokeStyle = "rgba(223,186,114,0.85)";
  ctx.lineWidth = 21; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(island.x - island.r * 0.72, island.y + island.r * 0.3);
  ctx.quadraticCurveTo(post.x, post.y, island.x + island.r * 0.7, island.y - island.r * 0.22);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(island.x - island.r * 0.2, island.y - island.r * 0.68);
  ctx.quadraticCurveTo(post.x + 30, post.y - 20, island.x + island.r * 0.3, island.y + island.r * 0.66);
  ctx.stroke();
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

  // Y-sorted actors + buildings for a believable 2.5D village
  const drawables = [];
  for (const tree of state.decor.trees) if (near(tree)) drawables.push({ y: tree.y, draw: () => drawTree(ctx, tree) });
  for (const house of state.decor.houses) if (near(house)) drawables.push({ y: house.y + 20, draw: () => drawHouse(ctx, house) });
  for (const stall of state.decor.stalls) if (near(stall)) drawables.push({ y: stall.y + 16, draw: () => drawStall(ctx, stall) });
  for (const well of state.decor.wells) if (near(well)) drawables.push({ y: well.y + 18, draw: () => drawWell(ctx, well) });
  for (const sign of state.decor.signs) if (near(sign)) drawables.push({ y: sign.y + 14, draw: () => drawSignpost(ctx, sign) });
  for (const lamp of state.decor.lamps) if (near(lamp)) drawables.push({ y: lamp.y + 12, draw: () => drawLamp(ctx, lamp, state.time) });
  for (const island of visibleIslands) {
    const post = postOfficeOf(island);
    const waiting = parcelsWaitingAt(state.parcels, island.id, state.dayTime).length;
    drawables.push({ y: post.y + 46, draw: () => drawPostOffice(ctx, post.x, post.y, waiting, state.time) });
    const boardLines = state.parcels
      .filter((parcel) => parcel.status === "waiting" && parcel.from === island.id && parcel.availableAt <= state.dayTime)
      .slice(0, 3)
      .map((parcel) => `${ISLANDS[parcel.to].name} ${parcel.pay}c`);
    drawables.push({
      y: post.y + 128,
      draw: () => drawQuestBoard(ctx, post.x - 118, post.y + 86,
        boardLines.length ? boardLines : ["no mail today", "try the next isle", "mind the tide!"]),
    });
    const stallSx = 640 + (post.x + 196 - camera.x) * camera.zoom;
    const stallSy = 360 + (post.y + 92 - camera.y) * camera.zoom;
    const stallClear = stallSx > 400 && stallSx < 880 && stallSy > 230 && stallSy < 460;
    drawables.push({
      y: post.y + 132,
      draw: () => drawUpgradeStall(ctx, post.x + 196, post.y + 92, state.time,
        stallClear ? UPGRADES.map((u) => upgradePrice(u, state.upgrades[u.id] || 0)) : []),
    });
    const dock = dockOf(island);
    drawables.push({ y: dock.y + 34, draw: () => drawHarborCrane(ctx, dock.x - 40, dock.y - 30, state.time) });
  }
  for (const landmark of LANDMARKS) {
    const pos = landmarkPosition(landmark);
    if (!near(pos)) continue;
    drawables.push({
      y: pos.y + 30,
      draw: () => drawLandmark(ctx, landmark, pos.x, pos.y, state.time, state.discovered.has(landmark.id)),
    });
  }
  for (const npc of state.npcs) if (near(npc)) drawables.push({ y: npc.y + 14, draw: () => drawNpc(ctx, npc) });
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
        drawCourier(ctx, { ...p, x: p.x - 18, y: p.y - 6, moving: false }, carriedParcels(state.parcels).length, state.time);
      } else if (p.mode === "cart") {
        drawCart(ctx, state.cart, state.time, true);
        drawCourier(ctx, { ...p, x: p.x + 46, y: p.y - 4 }, carriedParcels(state.parcels).length, state.time);
      } else {
        drawCourier(ctx, p, carriedParcels(state.parcels).length, state.time);
      }
    },
  });
  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) item.draw();

  // particles: delivery sparkles, splashes, coin pops
  for (const particle of state.particles) {
    ctx.globalAlpha = clamp(particle.life, 0, 1);
    ctx.fillStyle = particle.color;
    ctx.beginPath(); ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2); ctx.fill();
    if (particle.text) {
      ctx.font = "900 21px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(particle.text, particle.x, particle.y - 14);
    }
  }
  ctx.globalAlpha = 1;

  // island + landmark name plates, kept clear of HUD panels and frame edges:
  // a label that would clip under a panel is shifted a little or skipped.
  const panelRects = [
    [0, 0, 1280, 70], [12, 78, 332, 176], [955, 78, 325, 425],
    [0, 534, 1280, 186], [444, 120, 392, 42],
  ];
  const drawSafeLabel = (wx, wy, label, options) => {
    const rawSx = 640 + (wx - camera.x) * camera.zoom;
    const rawSy = 360 + (wy - camera.y) * camera.zoom;
    if (rawSy > 534) return;              // under the bottom panels: skip
    let sx = rawSx;
    let sy = rawSy;
    const halfW = 34 + label.length * (options.size || 17) * 0.31;
    sx = clamp(sx, halfW + 8, 1280 - halfW - 8);
    if (Math.abs(sx - rawSx) > 150) return;   // never detach from its isle
    if (sy < 140) sy = 140;               // below top bar + objective
    if (sy - rawSy > 150) return;
    if (sx + halfW > 950 && sy < 510) sx = 950 - halfW;   // right HUD column
    if (sx - halfW < 352 && sy < 262) sx = 352 + halfW;   // parcel panel
    if (Math.abs(sx - rawSx) > 150) return;
    // compass strip: drop the label just below it instead of hiding it
    if (sx + halfW > 444 && sx - halfW < 836 && sy > 104 && sy < 178) sy = 186;
    for (const [rx, ry, rw, rh] of panelRects) {
      if (sx + halfW > rx && sx - halfW < rx + rw && sy + 16 > ry && sy - 16 < ry + rh) return;
    }
    const bx = camera.x + (sx - 640) / camera.zoom;
    const by = camera.y + (sy - 360) / camera.zoom;
    drawLabelPlate(ctx, bx, by, label, options);
  };
  for (const island of visibleIslands) {
    drawSafeLabel(island.x, island.y - island.r * 0.92, island.name, { size: 22 });
  }
  for (const landmark of LANDMARKS) {
    const pos = landmarkPosition(landmark);
    const d = dist(p.x, p.y, pos.x, pos.y);
    const lanternBonus = (state.upgrades.lantern || 0) * 260;
    if (d < 760 + lanternBonus || state.shot) {
      drawSafeLabel(pos.x, pos.y - 238, "★ " + landmark.name, {
        size: 18, bg: "rgba(122,74,99,0.88)", edge: "rgba(255,200,69,0.8)",
      });
    }
  }

  // gulls overhead
  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.lineWidth = 3.4; ctx.lineCap = "round";
  for (const bird of state.birds) {
    if (!near(bird)) continue;
    const flap = Math.sin(bird.flap) * 8;
    ctx.beginPath();
    ctx.moveTo(bird.x - 15, bird.y - flap);
    ctx.quadraticCurveTo(bird.x - 5, bird.y + 3, bird.x, bird.y);
    ctx.quadraticCurveTo(bird.x + 5, bird.y + 3, bird.x + 15, bird.y - flap);
    ctx.stroke();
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
