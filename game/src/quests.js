// 48 parcels a day: pickup, deadline, fragile, pay = distance + urgency.
// Pure logic, no DOM — simulated headlessly to prove the day is winnable.
import { PARCELS_PER_DAY, PARCEL_GOODS, MODES, clamp } from "./config.js";
import { ISLANDS, seaDistance, landDistance, causewayPath, causewayBetween } from "./world.js";
import { causewayPassable, secondsUntilCausewayCloses, secondsUntilCausewayOpens } from "./tide.js";
import { makeRng } from "./rng.js";

export function parcelPay(parcel) {
  const distance = seaDistance(parcel.from, parcel.to);
  const base = 9 + distance / 52;
  const urgencyBonus = parcel.urgent ? 9 : 0;
  const fragileBonus = parcel.fragile ? 7 : 0;
  return Math.round(base + urgencyBonus + fragileBonus);
}

// A full day's board. First three parcels teach the game: Posthaven -> Gullrock
// across the drowning causeway, then onward hops. The rest spread over isles.
export function generateParcels(seedText) {
  const rng = makeRng(seedText + ":parcels");
  const parcels = [];
  const teaching = [
    { from: 0, to: 1, fragile: false, urgent: true },
    { from: 0, to: 1, fragile: true, urgent: false },
    { from: 0, to: 5, fragile: false, urgent: false },
  ];
  for (let i = 0; i < PARCELS_PER_DAY; i++) {
    let spec = teaching[i];
    if (!spec) {
      const from = rng.int(0, ISLANDS.length - 1);
      let to = rng.int(0, ISLANDS.length - 1);
      if (to === from) to = (to + 1 + rng.int(0, 5)) % ISLANDS.length;
      spec = { from, to, fragile: rng.chance(0.28), urgent: rng.chance(0.3) };
    }
    const distance = seaDistance(spec.from, spec.to);
    const parcel = {
      id: i + 1,
      from: spec.from, to: spec.to,
      goods: PARCEL_GOODS[i % PARCEL_GOODS.length],
      fragile: spec.fragile, urgent: spec.urgent,
      status: "waiting",           // waiting | carried | delivered | late | broken
      condition: 100,
      availableAt: i < 3 ? 0 : Math.floor((i / PARCELS_PER_DAY) * 520),
      deadlineSeconds: Math.round(150 + distance / 4.2 + (spec.urgent ? -45 : 70)),
      takenAt: null,
    };
    parcel.pay = parcelPay(parcel);
    parcels.push(parcel);
  }
  return parcels;
}

export function parcelsWaitingAt(parcels, islandId, daySeconds) {
  return parcels.filter((p) => p.status === "waiting" && p.from === islandId && p.availableAt <= daySeconds);
}

export function carriedParcels(parcels) {
  return parcels.filter((p) => p.status === "carried");
}

export function deliveredCount(parcels) {
  return parcels.filter((p) => p.status === "delivered" || p.status === "late").length;
}

// Route estimate for one mode between two isles at a given tide moment.
// This is the painful choice the HUD shows: fast-but-drowning vs slow-but-sure.
export function estimateRoute(fromId, toId, mode, tideSeconds, upgradeLevels = {}) {
  const spec = MODES[mode];
  if (fromId === toId) return { mode, seconds: 0, risk: "already here", ok: true, distance: 0 };
  if (mode === "boat") {
    const sailBonus = 1 + 0.12 * (upgradeLevels.bigSail || 0);
    const distance = seaDistance(fromId, toId) * 1.12;
    const seconds = distance / (spec.speed * sailBonus) + 14; // cast off + dock
    return { mode, seconds, distance, ok: true, risk: "safe — sea never closes" };
  }
  const path = causewayPath(fromId, toId);
  if (!path) return { mode, seconds: Infinity, distance: 0, ok: false, risk: "no stone road" };
  let distance = landDistance(fromId, toId);
  let wait = 0;
  let worstClosing = Infinity;
  for (let i = 0; i < path.length - 1; i++) {
    const causeway = causewayBetween(path[i], path[i + 1]);
    if (!causewayPassable(causeway, tideSeconds, mode)) {
      wait = Math.max(wait, secondsUntilCausewayOpens(causeway, tideSeconds, mode));
    } else {
      worstClosing = Math.min(worstClosing, secondsUntilCausewayCloses(causeway, tideSeconds, mode));
    }
  }
  const speedBonus = mode === "foot"
    ? 1 + 0.1 * (upgradeLevels.tideBoots || 0)
    : 1 + 0.11 * (upgradeLevels.cartWheels || 0);
  const travel = distance / (spec.speed * speedBonus);
  if (wait > 0) {
    return {
      mode, seconds: wait + travel, distance, ok: wait < 200, waitSeconds: wait,
      risk: `road drowned — wait ${Math.ceil(wait)}s for the ebb`,
    };
  }
  const risk = worstClosing < travel
    ? `⚠ road drowns in ${Math.ceil(worstClosing)}s — race it!`
    : worstClosing < travel + 60
      ? `road closes in ${Math.ceil(worstClosing)}s`
      : "road dry and safe";
  return { mode, seconds: travel, distance, ok: true, risk, closesIn: worstClosing };
}

export function estimateAllRoutes(fromId, toId, tideSeconds, upgradeLevels = {}) {
  return ["foot", "cart", "boat"].map((mode) => estimateRoute(fromId, toId, mode, tideSeconds, upgradeLevels));
}

export function bestRoute(fromId, toId, tideSeconds, upgradeLevels = {}) {
  return estimateAllRoutes(fromId, toId, tideSeconds, upgradeLevels)
    .filter((r) => r.ok)
    .sort((a, b) => a.seconds - b.seconds)[0];
}

// Fragile parcels take damage from fast cart bumps and squall sailing.
export function applyParcelShake(parcel, intensity) {
  if (!parcel.fragile || parcel.status !== "carried") return 0;
  const damage = clamp(intensity, 0, 6);
  parcel.condition = clamp(parcel.condition - damage, 0, 100);
  if (parcel.condition <= 0) parcel.status = "broken";
  return damage;
}

export function deliveryReward(parcel, daySeconds) {
  const elapsed = daySeconds - (parcel.takenAt ?? daySeconds);
  const onTime = elapsed <= parcel.deadlineSeconds;
  const conditionFactor = parcel.fragile ? 0.55 + 0.45 * (parcel.condition / 100) : 1;
  const coins = Math.round(parcel.pay * (onTime ? 1 : 0.45) * conditionFactor);
  return { coins, onTime, reputation: onTime ? 2 : -1 };
}

export function daySummary(parcels, coins) {
  const delivered = parcels.filter((p) => p.status === "delivered").length;
  const late = parcels.filter((p) => p.status === "late").length;
  const broken = parcels.filter((p) => p.status === "broken").length;
  return {
    delivered, late, broken,
    total: parcels.length,
    coins,
    won: delivered + late >= PARCELS_PER_DAY,
    grade: delivered >= 44 ? "S" : delivered >= 36 ? "A" : delivered >= 26 ? "B" : delivered >= 16 ? "C" : "D",
  };
}

// One plain sentence of courier wisdom for the route panel and toasts.
export function routeAdvice(fromId, toId, tideSeconds, upgradeLevels = {}) {
  const routes = estimateAllRoutes(fromId, toId, tideSeconds, upgradeLevels);
  const ok = routes.filter((r) => r.ok).sort((a, b) => a.seconds - b.seconds);
  if (ok.length === 0) return "No safe route — wait for the ebb.";
  const best = ok[0];
  const boat = routes.find((r) => r.mode === "boat");
  const cart = routes.find((r) => r.mode === "cart");
  if (best.mode === "cart" && cart.closesIn !== undefined && cart.closesIn < 75) {
    return `Cart now or never: the road drowns in ${Math.ceil(cart.closesIn)}s.`;
  }
  if (best.mode === "boat" && cart && !cart.ok) {
    return "Stone is drowned. The sea is the only road — sail.";
  }
  if (best.mode === "foot") return "Short hop: wade it on foot, save the cart for bulk.";
  if (boat && best.mode !== "boat" && boat.seconds < best.seconds * 1.25) {
    return "Road is quicker, but the boat is nearly as fast and never closes.";
  }
  return `Fastest honest route: ${best.mode}. ${best.risk}.`;
}

export function parcelFlavour(parcel) {
  const fragileNote = parcel.fragile ? "Wrapped in straw, marked THIS SIDE UP in red." : "Sturdy brown paper, string twice round.";
  const urgentNote = parcel.urgent ? "The sender paid extra and looked worried." : "No rush, said the sender, rushing.";
  return `${parcel.goods} for ${parcel.to}. ${fragileNote} ${urgentNote}`;
}

export function boardPressure(parcels, daySeconds) {
  const waiting = parcels.filter((p) => p.status === "waiting" && p.availableAt <= daySeconds).length;
  const carried = parcels.filter((p) => p.status === "carried").length;
  const remaining = parcels.filter((p) => p.status === "waiting" || p.status === "carried").length;
  return { waiting, carried, remaining };
}
