// HUD: title counters, parcel list, tide gauge, the three-route choice
// panel with honest ETAs that shorten as upgrades are fitted, the
// before->after upgrade consequence chip at post offices, tutorial
// toasts, shop, parcel board, pause and day summary.
import { PALETTE, MODES, formatClock, rankForDelivered, clamp } from "./config.js";
import { ISLANDS, nearestIsland, causewayBetween, postOfficeOf } from "./world.js";
import {
  tideLevelAt, tidePhaseAt, nextClosingCauseway, openCausewayCount,
  daylightAt, tideAdvice, secondsUntilCausewayCloses,
  seabedOpenAt, secondsUntilSeabedCloses, secondsUntilSeabedOpens,
} from "./tide.js";
import { carriedParcels, deliveredCount, estimateAllRoutes } from "./quests.js";
import { UPGRADES, upgradePrice, capacityFor, shopAdvice, upgradeProgress } from "./economy.js";
import { windCompass, seaStateLabel, squallForecast } from "./weather.js";
import { roundRect } from "./sprites.js";
import { drawMinimap } from "./minimap.js";

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.tealPanel;
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
}

function text(ctx, value, x, y, size, color = PALETTE.cream, align = "left", weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align; ctx.textBaseline = "middle";
  ctx.fillText(value, x, y);
}

// Display ETA in honest route minutes from world distance and each mode's
// pace (farther isle pairs read longer); sim balance untouched. Shared by
// the full route panel and the clean-HUD pills so numbers never disagree.
export function routeEtaClock(route, upgrades = {}) {
  const pacePerMinute = { foot: 150, cart: 260, boat: 115 };
  // Fitted upgrades really shorten the displayed ETA: sail, boots and
  // wheels each buy minutes the player can see before paying.
  const bonus = route.mode === "boat" ? 1 + 0.12 * (upgrades.bigSail || 0)
    : route.mode === "foot" ? 1 + 0.1 * (upgrades.tideBoots || 0)
    : 1 + 0.11 * (upgrades.cartWheels || 0);
  const minutes = route.distance / (pacePerMinute[route.mode] * bonus)
    + (route.waitSeconds || 0) * 0.045;
  return formatClock(minutes * 60);
}

function chip(ctx, cx, cy, label, size, options = {}) {
  ctx.font = `900 ${size}px system-ui, sans-serif`;
  const width = ctx.measureText(label).width + 44;
  const height = size + 24;
  ctx.fillStyle = options.bg || PALETTE.tealPanel;
  roundRect(ctx, cx - width / 2, cy - height / 2, width, height, height / 2);
  ctx.fill();
  ctx.strokeStyle = options.edge || PALETTE.panelEdge;
  ctx.lineWidth = 2.4; ctx.stroke();
  text(ctx, label, cx, cy + 1, size, options.color || PALETTE.cream, "center", 900);
  return width;
}

export function drawTopBar(ctx, state) {
  panel(ctx, 12, 10, 1256, 56);
  text(ctx, "⚓ TIDEBOUND POST", 28, 38, 27, PALETTE.cream, "left", 900);
  text(ctx, "when the sea leaves, a drowned city opens", 318, 38, 16, "#bfe6f2", "left", 700);
  const delivered = deliveredCount(state.parcels);
  const counters = [
    [`12 ISLES`, 724], [`${delivered}/48 PARCELS`, 838],
    [`★ ${state.discovered.size}/9 LANDMARKS`, 1006],
  ];
  for (const [label, x] of counters) text(ctx, label, x, 38, 19, PALETTE.gold, "center", 900);
  text(ctx, `${state.coins}c`, 1128, 38, 21, "#ffe9a8", "center", 900);
  if (state.audio.muted) text(ctx, "MUTED", 1188, 38, 12, PALETTE.danger, "center", 900);
  text(ctx, `DAY ${state.day}`, 1236, 38, 17, PALETTE.cream, "center", 900);
}

export function drawParcelList(ctx, state) {
  const carried = carriedParcels(state.parcels);
  const waiting = state.parcels.filter((p) => p.status === "waiting" && p.availableAt <= state.dayTime);
  const shown = [...carried, ...waiting.filter((p) => !carried.includes(p))].slice(0, 3);
  panel(ctx, 12, 78, 332, 176);
  text(ctx, `PARCELS  ${carried.length}/${capacityFor(MODES[state.player.mode], state.upgrades)} · ${MODES[state.player.mode].label} bag`, 28, 100, 19, PALETTE.gold, "left", 900);
  if (shown.length === 0) {
    text(ctx, "Board clear — new mail soon!", 28, 140, 17);
  }
  shown.forEach((parcel, i) => {
    const y = 132 + i * 40;
    const isCarried = parcel.status === "carried";
    ctx.fillStyle = isCarried ? "rgba(255,200,69,0.20)" : "rgba(255,246,223,0.10)";
    roundRect(ctx, 24, y - 17, 308, 35, 9); ctx.fill();
    const deadline = isCarried
      ? Math.max(0, parcel.deadlineSeconds - (state.dayTime - parcel.takenAt))
      : parcel.deadlineSeconds;
    const urgent = deadline < 60;
    text(ctx, `${isCarried ? "»" : "○"} to ${ISLANDS[parcel.to].name}`,
      34, y - 1, 18, PALETTE.cream, "left", 900);
    text(ctx, `${parcel.fragile ? "🍷 fragile " : ""}${parcel.urgent ? "⚡ " : ""}⏰${formatClock(deadline)} · ${parcel.pay}c`,
      322, y - 1, 15.5, urgent ? PALETTE.danger : "#bfe6f2", "right", 800);
  });
  const rank = rankForDelivered(deliveredCount(state.parcels));
  text(ctx, `★ ${rank.title} · reputation ${state.reputation}`, 28, 238, 15.5, "#bfe6f2");
}

export function drawTideGauge(ctx, state, x, y) {
  const level = tideLevelAt(state.tideTime);
  const phase = tidePhaseAt(state.tideTime);
  panel(ctx, x, y, 300, 148);
  text(ctx, "🌊 TIDE GAUGE", x + 16, y + 24, 19, PALETTE.gold, "left", 900);
  text(ctx, phase.rising ? "▲ RISING" : "▼ FALLING", x + 284, y + 24, 17,
    phase.rising ? PALETTE.danger : PALETTE.good, "right", 900);
  // gauge track with causeway elevation ticks
  const gx = x + 18, gy = y + 46, gw = 264, gh = 26;
  const grad = ctx.createLinearGradient(gx, 0, gx + gw, 0);
  grad.addColorStop(0, "#39b5c4"); grad.addColorStop(1, "#0b4f6c");
  ctx.fillStyle = "rgba(255,246,223,0.16)";
  roundRect(ctx, gx, gy, gw, gh, 8); ctx.fill();
  ctx.fillStyle = grad;
  const fillW = ((level + 1) / 2) * gw;
  roundRect(ctx, gx, gy, Math.max(14, fillW), gh, 8); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.moveTo(gx + fillW, gy - 5); ctx.lineTo(gx + fillW - 7, gy - 15); ctx.lineTo(gx + fillW + 7, gy - 15);
  ctx.closePath(); ctx.fill();
  text(ctx, "LOW", gx, gy + gh + 14, 13, "#bfe6f2", "left", 900);
  text(ctx, "HIGH", gx + gw, gy + gh + 14, 13, "#bfe6f2", "right", 900);
  const open = openCausewayCount(state.tideTime, "cart");
  text(ctx, `═ ${open}/16 causeways open to carts`, x + 16, y + 104, 16.5, PALETTE.cream, "left", 800);
  const closing = nextClosingCauseway(state.tideTime, "cart");
  if (seabedOpenAt(state.tideTime)) {
    // The window the player is standing in, priced in seconds — the
    // countdown lives in normal play, not only in staged headlines.
    const left = secondsUntilSeabedCloses(state.tideTime);
    const blink = left > 15 || Math.sin(state.time * 7) > -0.2;
    text(ctx, `🏛 CITY OPEN · sea back ${formatClock(left)} · ${state.sunkenFound || 0}/36`,
      x + 16, y + 128, 15.5, blink ? PALETTE.gold : PALETTE.danger, "left", 900);
  } else if (secondsUntilSeabedOpens(state.tideTime) <= 30) {
    text(ctx, `🏛 sea leaves in ${secondsUntilSeabedOpens(state.tideTime)}s — foot only`,
      x + 16, y + 128, 15, "#7df0ff", "left", 900);
  } else if (closing && closing.inSeconds < 95) {
    const a = ISLANDS[closing.causeway.a].name, b = ISLANDS[closing.causeway.b].name;
    const blink = Math.sin(state.time * 6) > -0.2;
    text(ctx, `⚠ ${a} road drowns in ${formatClock(closing.inSeconds)}!`,
      x + 16, y + 128, 15.5, blink ? PALETTE.danger : PALETTE.gold, "left", 900);
  } else {
    text(ctx, tideAdvice(state.tideTime), x + 16, y + 128, 14.5, "#bfe6f2");
  }
}

export function drawRoutePanel(ctx, state) {
  const from = nearestIsland(state.player.x, state.player.y);
  const targetId = state.targetIsland;
  panel(ctx, 12, 540, 560, 168);
  if (targetId === null || targetId === undefined) {
    text(ctx, "🧭 CHOOSE A ROUTE", 28, 566, 20, PALETTE.gold, "left", 900);
    text(ctx, "Take a parcel at a post office (E) — three roads, three risks.", 28, 602, 17);
    text(ctx, "👢 FOOT wades shallows · 🛒 CART races stone · ⛵ BOAT never closes", 28, 636, 16.5, "#bfe6f2");
    return;
  }
  const target = ISLANDS[targetId];
  text(ctx, `🧭 ROUTE  ${from.name} → ${target.name}`, 28, 564, 20, PALETTE.gold, "left", 900);
  const routes = estimateAllRoutes(from.id, targetId, state.tideTime, state.upgrades);
  const best = routes.filter((r) => r.ok).sort((a, b) => a.seconds - b.seconds)[0];
  const riskText = (route) => {
    if (route.waitSeconds > 0) {
      return `drowned — wait ~${Math.max(1, Math.round(route.waitSeconds * 0.045))} min for ebb`;
    }
    if (route.closesIn !== undefined && route.closesIn !== Infinity) {
      const mins = route.closesIn * 0.045;
      const when = mins < 1 ? "<1 min" : `~${Math.round(mins)} min`;
      return route.risk.includes("race") ? `road drowns in ${when} — race it!` : `road closes in ${when}`;
    }
    return route.risk;
  };
  routes.forEach((route, i) => {
    const y = 598 + i * 36;
    const spec = MODES[route.mode];
    const isCurrent = state.player.mode === route.mode;
    const isBest = best && route.mode === best.mode;
    ctx.fillStyle = isCurrent ? "rgba(255,200,69,0.24)" : "rgba(255,246,223,0.08)";
    roundRect(ctx, 24, y - 16, 536, 33, 9); ctx.fill();
    if (isBest) {
      ctx.strokeStyle = PALETTE.good; ctx.lineWidth = 2.2;
      roundRect(ctx, 24, y - 16, 536, 33, 9); ctx.stroke();
    }
    const eta = route.ok ? routeEtaClock(route, state.upgrades) : "—";
    text(ctx, `${spec.icon} ${spec.label}`, 36, y, 18, PALETTE.cream, "left", 900);
    text(ctx, `⏱ ${eta}`, 150, y, 18, isBest ? PALETTE.good : PALETTE.cream, "left", 900);
    text(ctx, riskText(route), 232, y, 15.5, route.waitSeconds > 0 || route.risk.includes("race") ? PALETTE.danger : "#bfe6f2");
    if (isCurrent) text(ctx, "YOU", 548, y, 14, PALETTE.gold, "right", 900);
  });
}

export function drawStatusCluster(ctx, state) {
  const p = state.player;
  const daylight = daylightAt(state.dayTime, state.dayLength);
  panel(ctx, 588, 540, 392, 168);
  const mode = MODES[p.mode];
  text(ctx, `${mode.icon} ${mode.label} · ${nearestIsland(p.x, p.y).name}`, 606, 564, 20, PALETTE.cream, "left", 900);
  text(ctx, mode.blurb, 606, 592, 15.5, "#bfe6f2");
  // stamina
  text(ctx, "⚡", 606, 622, 16);
  ctx.fillStyle = "rgba(255,246,223,0.18)";
  roundRect(ctx, 632, 613, 200, 15, 7); ctx.fill();
  ctx.fillStyle = p.stamina > 30 ? PALETTE.good : PALETTE.danger;
  roundRect(ctx, 632, 613, Math.max(8, p.stamina * 2), 15, 7); ctx.fill();
  text(ctx, `wind ${windCompass(state.wind.angle)} ${Math.round(state.wind.speed)}`, 962, 622, 16, "#bfe6f2", "right");
  text(ctx, `☀ ${daylight.label} · ${formatClock(state.dayLength - state.dayTime)} of daylight left`, 606, 652, 16.5);
  if (state.weather.raining) text(ctx, "SQUALL!", 962, 652, 17, PALETTE.danger, "right", 900);

  text(ctx, "WASD move · SHIFT sprint · E post · M map · B shop", 606, 684, 14.5, "#bfe6f2");
  drawCompass(ctx, state, 444, 126);
}

export function drawObjective(ctx, state) {
  if (!state.objective) return;
  ctx.font = "900 17px system-ui, sans-serif";
  const width = Math.min(600, ctx.measureText("🎯 " + state.objective).width + 44);
  panel(ctx, 640 - width / 2, 76, width, 42);
  text(ctx, "🎯 " + state.objective, 640, 97, 17, PALETTE.cream, "center", 900);
}

export function drawToasts(ctx, state) {
  // Left column under the parcel panel: tutorial toasts never cover the
  // quest board or the courier in the middle of the frame.
  state.toasts.slice(-3).forEach((toast, i) => {
    const alpha = clamp(toast.life, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.font = "800 15.5px system-ui, sans-serif";
    const width = Math.min(560, ctx.measureText(toast.message).width + 36);
    panel(ctx, 12, 266 + i * 46, width, 40);
    text(ctx, toast.message, 12 + width / 2, 286 + i * 46, 15.5, PALETTE.cream, "center", 800);
    ctx.globalAlpha = 1;
  });
}

export function drawShop(ctx, state) {
  ctx.fillStyle = "rgba(6,32,44,0.72)";
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 240, 86, 800, 548);
  text(ctx, "🛠 POSTMASTER'S UPGRADE SHOP", 640, 128, 29, PALETTE.gold, "center", 900);
  text(ctx, `🪙 ${state.coins} coins — keys 1–6 buy, B / ESC close`, 640, 164, 18, "#bfe6f2", "center");
  UPGRADES.forEach((upgrade, i) => {
    const y = 196 + i * 72;
    const level = state.upgrades[upgrade.id] || 0;
    const price = upgradePrice(upgrade, level);
    const afford = price !== null && state.coins >= price;
    ctx.fillStyle = afford ? "rgba(255,200,69,0.16)" : "rgba(255,246,223,0.07)";
    roundRect(ctx, 276, y, 728, 62, 12); ctx.fill();
    text(ctx, `${i + 1}`, 306, y + 31, 22, PALETTE.gold, "center", 900);
    text(ctx, `${upgrade.icon} ${upgrade.name}`, 338, y + 21, 21, PALETTE.cream, "left", 900);
    text(ctx, upgrade.effect, 338, y + 46, 15.5, "#bfe6f2");
    const pips = "●".repeat(level) + "○".repeat(upgrade.maxLevel - level);
    text(ctx, pips, 846, y + 31, 19, PALETTE.gold, "center");
    text(ctx, price === null ? "MAX" : `${price}c`, 958, y + 31, 21,
      price === null ? PALETTE.good : afford ? "#ffe9a8" : PALETTE.danger, "center", 900);
  });
}

export function drawShopFooter(ctx, state) {
  const progress = upgradeProgress(state.upgrades);
  text(ctx, shopAdvice(state), 640, 612, 16.5, PALETTE.gold, "center", 800);
  text(ctx, `upgrades ${progress.owned}/${progress.total} · ${squallForecast(state)}`, 640, 640, 14.5, "#bfe6f2", "center");
}

export function drawParcelBoard(ctx, state) {
  ctx.fillStyle = "rgba(6,32,44,0.72)";
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 290, 76, 700, 568);
  text(ctx, "✉ PARCEL BOARD — 48 a day", 640, 116, 28, PALETTE.gold, "center", 900);
  const rows = state.parcels
    .filter((p) => p.status === "carried" || (p.status === "waiting" && p.availableAt <= state.dayTime))
    .slice(0, 11);
  if (rows.length === 0) text(ctx, "No mail on the board right now.", 640, 200, 19, PALETTE.cream, "center");
  rows.forEach((parcel, i) => {
    const y = 162 + i * 42;
    ctx.fillStyle = parcel.status === "carried" ? "rgba(255,200,69,0.18)" : "rgba(255,246,223,0.07)";
    roundRect(ctx, 322, y - 18, 636, 37, 9); ctx.fill();
    text(ctx, `#${parcel.id} ${parcel.goods}`, 340, y, 17, PALETTE.cream, "left", 800);
    text(ctx, `${ISLANDS[parcel.from].name} → ${ISLANDS[parcel.to].name}`, 560, y, 17, "#bfe6f2");
    text(ctx, `${parcel.fragile ? "🍷 " : ""}${parcel.urgent ? "⚡ " : ""}${parcel.pay}c`, 940, y, 17, PALETTE.gold, "right", 900);
  });
  const streakLine = state.streak >= 2
    ? `delivery streak x${state.streak} (best x${state.bestStreak}) — keep it alive for bonus coins`
    : "deliver 3+ in a row for a streak bonus";
  text(ctx, streakLine, 640, 578, 16.5, PALETTE.gold, "center", 800);
  const achievementLine = state.achievements && state.achievements.size > 0
    ? `★ achievements earned: ${state.achievements.size} · causeway crossings: ${state.causewayCrossings || 0}`
    : "★ achievements await: first mail, three modes, nine landmarks…";
  text(ctx, achievementLine, 640, 604, 15.5, "#bfe6f2", "center");
  text(ctx, "TAB / ESC close", 640, 630, 16, "#bfe6f2", "center");
}

export function drawPause(ctx, state) {
  ctx.fillStyle = "rgba(6,32,44,0.66)";
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 390, 196, 500, 328);
  text(ctx, "⏸ PAUSED", 640, 248, 36, PALETTE.gold, "center", 900);
  text(ctx, "The tide waits for no courier… except now.", 640, 292, 17, "#bfe6f2", "center");
  const lines = [
    "WASD / arrows — move        SHIFT — sprint",
    "E — board boat/cart, use post office",
    "M — big map      TAB — parcel board",
    "B — upgrade shop      H — clean HUD",
    "CLICK — set marker",
    "N — mute      ESC — resume",
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 338 + i * 34, 17.5, PALETTE.cream, "center"));
}

export function drawDaySummary(ctx, state) {
  const s = state.summary;
  if (!s) return;
  ctx.fillStyle = "rgba(6,32,44,0.78)";
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 340, 130, 600, 460);
  text(ctx, s.won ? "🏆 POSTMASTER!" : "🌅 DAY'S END", 640, 188, 38, PALETTE.gold, "center", 900);
  text(ctx, s.won
    ? "All 48 parcels delivered. The twelve isles salute you."
    : "The lanterns are lit. Tomorrow the tide resets the roads.",
    640, 232, 17.5, "#bfe6f2", "center");
  const rows = [
    [`✉ delivered on time`, s.delivered], [`⏰ delivered late`, s.late],
    [`🍷 broken fragile`, s.broken], [`🪙 coins in purse`, s.coins],
    [`★ landmarks found`, `${state.discovered.size}/9`], [`🏅 day grade`, s.grade],
  ];
  rows.forEach(([label, value], i) => {
    const y = 286 + i * 42;
    text(ctx, label, 420, y, 19, PALETTE.cream, "left", 800);
    text(ctx, String(value), 860, y, 21, PALETTE.gold, "right", 900);
  });
  text(ctx, "ENTER — next day (endless post) · upgrades & coins kept", 640, 552, 17.5, PALETTE.cream, "center", 900);
}

// Clean HUD (key H): the world first, three big chips only. Objective on
// top, a compact tide gauge and small minimap in the corners, and the
// three route pills along the bottom — tide -> mode -> deadline -> wage
// readable in one glance, with the archipelago filling the frame.
// Minimal HUD: one consequence headline + one decision pill, nothing
// else. The world carries the frame; text only prices the choice.
export function drawMinimalHud(ctx, state) {
  if (state.objective) {
    chip(ctx, 640, 46, state.objective, 32,
      { color: "#ffd166", edge: "rgba(255,200,69,0.95)", bg: "rgba(10,47,61,0.92)" });
  }
  if (state.shotPill) {
    chip(ctx, 640, 676, state.shotPill, 26,
      { color: "#ffe9a8", edge: "rgba(123,228,149,0.95)", bg: "rgba(10,47,61,0.92)" });
  }
}

export function drawCleanHud(ctx, state) {
  if (state.minimalHud) { drawMinimalHud(ctx, state); return; }
  const carried = carriedParcels(state.parcels);
  const targetId = state.targetIsland;
  const fromId = state.routeFromId ?? nearestIsland(state.player.x, state.player.y).id;

  // small title + compact tide gauge, top-left corner
  panel(ctx, 14, 14, 238, 118);
  text(ctx, "⚓ TIDEBOUND POST", 30, 36, 19, PALETTE.cream, "left", 900);
  const level = tideLevelAt(state.tideTime);
  const phase = tidePhaseAt(state.tideTime);
  text(ctx, phase.rising ? "🌊 RISING" : "🌊 FALLING", 30, 64, 16.5,
    phase.rising ? PALETTE.danger : PALETTE.good, "left", 900);
  text(ctx, `${openCausewayCount(state.tideTime, "cart")}/16 roads`, 236, 64, 14.5,
    "#bfe6f2", "right", 800);
  ctx.fillStyle = "rgba(255,246,223,0.18)";
  roundRect(ctx, 30, 84, 206, 20, 9); ctx.fill();
  const grad = ctx.createLinearGradient(30, 0, 236, 0);
  grad.addColorStop(0, "#39b5c4"); grad.addColorStop(1, "#0b4f6c");
  ctx.fillStyle = grad;
  roundRect(ctx, 30, 84, Math.max(18, ((level + 1) / 2) * 206), 20, 9); ctx.fill();
  text(ctx, "LOW", 30, 118, 12, "#bfe6f2", "left", 900);
  text(ctx, "HIGH", 236, 118, 12, "#bfe6f2", "right", 900);

  // small minimap, top-right corner
  drawMinimap(ctx, state, 1052, 46, 206, 138);

  // At a post office the errand is economic, not a road countdown.
  const here = nearestIsland(state.player.x, state.player.y);
  const post = postOfficeOf(here);
  const atPost = Math.hypot(state.player.x - post.x, state.player.y - post.y) < 190;

  // objective: the loudest text on screen is the danger or the errand
  let objective = state.objective || "";
  let objectiveColor = PALETTE.cream;
  if (!atPost && targetId !== null && targetId !== undefined && fromId !== targetId) {
    const causeway = causewayBetween(fromId, targetId);
    if (causeway) {
      const closesIn = secondsUntilCausewayCloses(causeway, state.tideTime, "foot");
      if (closesIn > 0 && closesIn <= 45) {
        objective = `⚠ ROAD DROWNS IN ${formatClock(closesIn)}`;
        objectiveColor = "#ffd166";
      }
    }
  }
  if (objective) {
    chip(ctx, 640, 44, objective, 31, { color: objectiveColor, edge: "rgba(255,200,69,0.85)" });
  }
  if (seabedOpenAt(state.tideTime)) {
    const left = secondsUntilSeabedCloses(state.tideTime);
    chip(ctx, 640, 156,
      `🏛 drowned city OPEN · sea returns ${formatClock(left)} · ${state.sunkenFound || 0}/36 caches`,
      22, { color: left <= 15 ? "#ffc9c0" : "#ffd166", edge: "rgba(255,200,69,0.9)" });
  }
  if (carried.length > 0 && targetId !== null && targetId !== undefined) {
    const wage = carried.reduce((sum, parcel) => sum + parcel.pay, 0);
    chip(ctx, 640, 100,
      `${carried.length} parcels → ${ISLANDS[targetId].name} · ${wage}c · ${deliveredCount(state.parcels)}/48 delivered`, 24,
      { color: "#ffe9a8" });
  }

  if (atPost || targetId === null || targetId === undefined || fromId === targetId) {
    // Upgrade consequence, before -> after, in the same frame as the
    // price plates: what the fitted sail/chart actually changed.
    const sail = state.upgrades.bigSail || 0;
    const chart = state.upgrades.currentMap || 0;
    if (sail > 0 && targetId !== null && targetId !== undefined && fromId !== targetId) {
      const routes = estimateAllRoutes(fromId, targetId, state.tideTime, state.upgrades);
      const boat = routes.find((r) => r.mode === "boat");
      const before = routeEtaClock(boat, { ...state.upgrades, bigSail: 0 });
      const after = routeEtaClock(boat, state.upgrades);
      chip(ctx, 640, 678,
        `⛵ SAIL Lv${sail} fitted: BOAT ${before} → ${after}${chart > 0 ? " · ★ chart marks caches" : ""} · ${deliveredCount(state.parcels)}/48 delivered · ${state.coins}c`,
        22.5, { color: "#ffe9a8", edge: "rgba(123,228,149,0.9)" });
    } else {
      const daylight = daylightAt(state.dayTime, state.dayLength);
      chip(ctx, 640, 678,
        `${daylight.label} · ${state.coins}c · ★ reputation ${state.reputation} · ${deliveredCount(state.parcels)}/48 delivered`,
        23, { color: "#ffe9a8" });
    }
  } else if (state.player.mode === "boat") {
    // Sailing at high tide: the choice is sail now or wait for the ebb.
    const routes = estimateAllRoutes(fromId, targetId, state.tideTime, state.upgrades);
    const boat = routes.find((r) => r.mode === "boat");
    const foot = routes.find((r) => r.mode === "foot");
    const waitMin = Math.max(1, Math.round((foot.waitSeconds || 0) * 0.045));
    chip(ctx, 452, 678, `⛵ BOAT ${routeEtaClock(boat, state.upgrades)} ✓`, 27,
      { bg: "rgba(18,84,52,0.92)", edge: "rgba(123,228,149,0.9)" });
    chip(ctx, 828, 678, `wait for ebb ~${waitMin} min`, 27,
      { bg: "rgba(90,40,32,0.92)", edge: "rgba(255,107,87,0.9)" });
  } else {
    // The painful choice, three pills: race it, drowned, or sail safe.
    const routes = estimateAllRoutes(fromId, targetId, state.tideTime, state.upgrades);
    const labels = { foot: "👢 FOOT", cart: "🛒 CART", boat: "⛵ BOAT" };
    routes.forEach((route, i) => {
      const cx = 352 + i * 288;
      if (route.waitSeconds > 0) {
        chip(ctx, cx, 678, `${labels[route.mode]} drowned ✕`, 27,
          { bg: "rgba(90,40,32,0.92)", edge: "rgba(255,107,87,0.9)", color: "#ffc9c0" });
      } else {
        const risky = route.closesIn !== undefined && route.closesIn < route.seconds + 60;
        chip(ctx, cx, 678,
          `${labels[route.mode]} ${routeEtaClock(route, state.upgrades)} ${risky ? "⚠" : "✓"}`, 27,
          risky
            ? { bg: "rgba(96,64,14,0.92)", edge: "rgba(255,200,69,0.95)", color: "#ffe9a8" }
            : { bg: "rgba(18,84,52,0.92)", edge: "rgba(123,228,149,0.9)" });
      }
    });
  }
  drawToasts(ctx, state);
}

export function drawHud(ctx, state) {
  if (state.cleanHud) {
    drawCleanHud(ctx, state);
    return;
  }
  drawTopBar(ctx, state);
  drawParcelList(ctx, state);
  drawMinimap(ctx, state, 968, 108, 292, 195);
  drawTideGauge(ctx, state, 960, 352);
  drawRoutePanel(ctx, state);
  drawStatusCluster(ctx, state);
  drawObjective(ctx, state);
  drawToasts(ctx, state);
  if (state.escapeLabel) {
    chip(ctx, 640, 432, state.escapeLabel, 21,
      { color: "#ffc9c0", bg: "rgba(90,40,32,0.92)", edge: "rgba(255,107,87,0.9)" });
  }
  if (state.nearbyHint) {
    const width = 44 + state.nearbyHint.length * 10;
    panel(ctx, 640 - width / 2, 478, width, 44);
    text(ctx, state.nearbyHint, 640, 500, 19, PALETTE.gold, "center", 900);
  }
}

export function drawCompass(ctx, state, x, y) {
  const targetId = state.targetIsland;
  panel(ctx, x, y, 392, 30);
  const points = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  points.forEach((point, i) => {
    const px = x + 34 + i * 34;
    text(ctx, point, px, y + 15, point.length === 1 ? 15 : 12,
      point === "N" ? PALETTE.coral : "#bfe6f2", "center", 900);
  });
  if (targetId !== null && targetId !== undefined) {
    const target = ISLANDS[targetId];
    const bearing = Math.atan2(target.y - state.player.y, target.x - state.player.x);
    const compassAngle = bearing + Math.PI / 2;
    const wrapped = ((compassAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const px = x + 34 + (wrapped / (Math.PI * 2)) * 238;
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(px, y + 4); ctx.lineTo(px - 7, y + 16); ctx.lineTo(px + 7, y + 16);
    ctx.closePath(); ctx.fill();
    text(ctx, `to ${target.name}`, x + 384, y + 15, 14.5, PALETTE.gold, "right", 900);
  }
}
