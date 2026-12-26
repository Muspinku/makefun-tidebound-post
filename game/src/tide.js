// The tide: a 240-second cycle — roads drown, then the sea leaves.
// Pure math, no DOM — the simulation imports this to prove route balance.
import { TIDE_PERIOD_SECONDS, clamp } from "./config.js";
import { CAUSEWAYS } from "./world.js";

// level in -1 (dead low) .. +1 (dead high). Starts near low, rising.
export function tideLevelAt(timeSeconds) {
  const phase = (timeSeconds % TIDE_PERIOD_SECONDS) / TIDE_PERIOD_SECONDS;
  return Math.sin(phase * Math.PI * 2 - Math.PI / 2);
}

export function tidePhaseAt(timeSeconds) {
  const level = tideLevelAt(timeSeconds);
  const rising = tideLevelAt(timeSeconds + 1) > level;
  if (level > 0.82) return { id: "high", label: "HIGH TIDE — roads drowned", rising };
  if (level < -0.82) return { id: "low", label: "LOW TIDE — all roads open", rising };
  return rising
    ? { id: "rising", label: "TIDE RISING — roads drowning", rising }
    : { id: "falling", label: "TIDE FALLING — roads returning", rising };
}

// 0 = bone dry, 1 = fully under. The visual + gameplay submergence of a road.
export function causewaySubmergence(causeway, timeSeconds) {
  const level = tideLevelAt(timeSeconds);
  return clamp((level - (causeway.elevation - 0.16)) / 0.32, 0, 1);
}

export function causewayPassable(causeway, timeSeconds, mode) {
  const submerged = causewaySubmergence(causeway, timeSeconds);
  if (mode === "foot") return submerged < 0.92;   // wades ankle-deep foam
  if (mode === "cart") return submerged < 0.45;   // wheels bog in deep wash
  return false;                                    // boats never use roads
}

export function causewayStateLabel(causeway, timeSeconds) {
  const s = causewaySubmergence(causeway, timeSeconds);
  if (s <= 0.02) return "dry stone";
  if (s < 0.4) return "wet stone";
  if (s < 0.75) return "awash in foam";
  if (s < 1) return "nearly gone";
  return "under the sea";
}

// Seconds until this causeway stops being passable for the mode (Infinity if
// it stays open for the rest of the cycle, 0 if already closed).
export function secondsUntilCausewayCloses(causeway, timeSeconds, mode) {
  if (!causewayPassable(causeway, timeSeconds, mode)) return 0;
  for (let dt = 1; dt <= TIDE_PERIOD_SECONDS; dt += 1) {
    if (!causewayPassable(causeway, timeSeconds + dt, mode)) return dt;
  }
  return Infinity;
}

export function secondsUntilCausewayOpens(causeway, timeSeconds, mode) {
  if (causewayPassable(causeway, timeSeconds, mode)) return 0;
  for (let dt = 1; dt <= TIDE_PERIOD_SECONDS; dt += 1) {
    if (causewayPassable(causeway, timeSeconds + dt, mode)) return dt;
  }
  return Infinity;
}

export function openCausewayCount(timeSeconds, mode = "cart") {
  return CAUSEWAYS.filter((c) => causewayPassable(c, timeSeconds, mode)).length;
}

// The next road anywhere that is about to drown — drives HUD warnings.
export function nextClosingCauseway(timeSeconds, mode = "cart") {
  let best = null;
  for (const causeway of CAUSEWAYS) {
    const dt = secondsUntilCausewayCloses(causeway, timeSeconds, mode);
    if (dt > 0 && dt !== Infinity && (!best || dt < best.inSeconds)) {
      best = { causeway, inSeconds: dt };
    }
  }
  return best;
}

// Extreme low water: below this level the sea has left the seabed
// and the drowned city stands open (foot only). The window is the
// third state of the tide — dry road, drowned road, open ruins.
export const SEABED_LEVEL = -0.72;
export function seabedOpenAt(timeSeconds) {
  return tideLevelAt(timeSeconds) < SEABED_LEVEL;
}
// 0 = deep under, 1 = fully exposed wet sand and stone streets.
export function seabedExposure(timeSeconds) {
  return clamp((-0.25 - tideLevelAt(timeSeconds)) / 0.6, 0, 1);
}
export function secondsUntilSeabedCloses(timeSeconds) {
  if (!seabedOpenAt(timeSeconds)) return 0;
  for (let dt = 1; dt <= TIDE_PERIOD_SECONDS; dt++) {
    if (!seabedOpenAt(timeSeconds + dt)) return dt;
  }
  return Infinity;
}
export function secondsUntilSeabedOpens(timeSeconds) {
  if (seabedOpenAt(timeSeconds)) return 0;
  for (let dt = 1; dt <= TIDE_PERIOD_SECONDS; dt++) {
    if (seabedOpenAt(timeSeconds + dt)) return dt;
  }
  return Infinity;
}

// Daylight drifts morning -> noon -> golden evening, never pitch dark.
export function daylightAt(daySeconds, dayLength) {
  const t = clamp(daySeconds / dayLength, 0, 1);
  const warmth = Math.sin(t * Math.PI);            // 0 dawn/dusk, 1 noon
  return {
    t, warmth,
    overlay: `rgba(255,${Math.round(150 + warmth * 60)},90,${(1 - warmth) * 0.16})`,
    label: t < 0.25 ? "morning" : t < 0.55 ? "midday" : t < 0.82 ? "afternoon" : "golden evening",
  };
}

// Forecast for the gauge: when is the next high/low water, and how many
// cart roads survive the next quarter cycle? Planning beats panic.
export function tideForecast(timeSeconds) {
  let nextHigh = Infinity, nextLow = Infinity;
  for (let dt = 1; dt <= TIDE_PERIOD_SECONDS; dt++) {
    const level = tideLevelAt(timeSeconds + dt);
    if (nextHigh === Infinity && level > 0.995) nextHigh = dt;
    if (nextLow === Infinity && level < -0.995) nextLow = dt;
  }
  const outlook = [30, 60, 90, 120].map((dt) => ({
    inSeconds: dt,
    cartRoads: openCausewayCount(timeSeconds + dt, "cart"),
    footRoads: openCausewayCount(timeSeconds + dt, "foot"),
  }));
  return { nextHigh, nextLow, outlook };
}

export function tideAdvice(timeSeconds) {
  const phase = tidePhaseAt(timeSeconds);
  const forecast = tideForecast(timeSeconds);
  if (phase.id === "high") return `ebb running · low water in ${Math.ceil(forecast.nextLow)}s`;
  if (phase.id === "low") return `all roads open · high in ${Math.ceil(forecast.nextHigh)}s`;
  if (phase.rising) return `race stone or rig sail · high in ${Math.ceil(forecast.nextHigh)}s`;
  return `roads returning · low in ${Math.ceil(forecast.nextLow)}s`;
}
