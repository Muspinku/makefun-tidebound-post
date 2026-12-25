// Wind that turns, a squall front that marches across the archipelago,
// gulls and jumping fish. The front is a place, not a timer: you can see
// its dark edge coming, sail around it, or light the Storm Lantern and
// punch through while fragile parcels shake in the rain. Inside the
// front the squall PUSHES the boat sideways off its route (squallPush,
// applied in player.js) — a bigger sail catches more push, so the
// upgrade that speeds you up also makes the storm shove harder.
import { clamp, WORLD } from "./config.js";
import { makeRng } from "./rng.js";

// The squall front: a moving wall of cloud with a soft rainy edge.
// Intensity at a point falls off with distance from the front's heart.
export function squallFrontIntensity(front, x, y) {
  const distance = Math.hypot(x - front.x, y - front.y);
  return clamp((1 - distance / front.radius) * 1.6, 0, 1);
}

// The shove itself: a force vector along the front's march, strongest at
// its heart, gusting sideways. player.js adds it to the hull every frame,
// so a boat in the squall visibly drifts off the red route line and the
// courier must steer upwind to compensate. Big Sail amplifies the push.
export function squallPush(state, x, y) {
  const front = state.weather.front;
  const intensity = squallFrontIntensity(front, x, y);
  if (intensity <= 0.02) return { x: 0, y: 0, intensity: 0 };
  const sailCatch = 1 + 0.16 * (state.upgrades.bigSail || 0);
  const gust = 1 + Math.sin(state.time * 1.9 + x * 0.004) * 0.3;
  const strength = intensity * 118 * sailCatch * gust;
  const angle = front.angle + 0.38;   // shoves downwind, across the route
  return {
    x: Math.cos(angle) * strength,
    y: Math.sin(angle) * strength,
    intensity,
  };
}

export function squallFrontDistance(state) {
  const front = state.weather.front;
  return Math.hypot(state.player.x - front.x, state.player.y - front.y);
}

export function createWeather(seedText) {
  const rng = makeRng(seedText + ":weather");
  return {
    wind: { angle: -0.5, speed: 34, targetAngle: -0.5, timer: 20 },
    weather: {
      squall: 0, raining: false, warned: false,
      front: { x: -700, y: 900, angle: -0.18, speed: 58, radius: 850 },
    },
    birds: Array.from({ length: 26 }, () => ({
      x: rng.range(0, WORLD.width), y: rng.range(0, WORLD.height),
      angle: rng.range(0, 6.28), speed: rng.range(55, 95), flap: rng.range(0, 6),
    })),
    fish: [],
    fishTimer: 2,
  };
}

export function updateWeather(state, dt) {
  const { wind, weather } = state;
  wind.timer -= dt;
  if (wind.timer <= 0) {
    wind.timer = 26 + Math.random() * 30;
    wind.targetAngle += (Math.random() - 0.5) * 1.7;
  }
  let turn = wind.targetAngle - wind.angle;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn < -Math.PI) turn += Math.PI * 2;
  wind.angle += turn * clamp(dt * 0.25, 0, 1);

  // The front marches east across the isles, then a fresh one gathers
  // off the west edge. Where you are relative to it IS the weather.
  const front = weather.front;
  front.x += Math.cos(front.angle) * front.speed * dt;
  front.y += Math.sin(front.angle) * front.speed * dt;
  if (front.x - front.radius > WORLD.width + 200) {
    front.x = -front.radius - 200;
    front.y = 500 + Math.random() * 1400;
    front.angle = -0.3 + Math.random() * 0.45;
    weather.warned = false;
  }
  const target = squallFrontIntensity(front, state.player.x, state.player.y);
  weather.squall += (target - weather.squall) * clamp(dt * 0.8, 0, 1);
  if (weather.squall < 0.01 && target === 0) weather.squall = 0;
  weather.raining = weather.squall > 0.32;
  if (weather.squall > 0.25 && !weather.warned) {
    weather.warned = true;
    state.toast?.("🌧 Squall front overhead — wind rising, lantern lit!");
  }
  if (weather.squall < 0.05) weather.warned = false;
  const squallWind = weather.squall * 85;
  wind.speed += ((34 + squallWind) - wind.speed) * clamp(dt * 0.5, 0, 1);

  for (const bird of state.birds) {
    bird.flap += dt * 9;
    bird.angle += Math.sin(state.time * 0.4 + bird.flap * 0.1) * dt * 0.35;
    bird.x += Math.cos(bird.angle) * bird.speed * dt + Math.cos(wind.angle) * wind.speed * 0.35 * dt;
    bird.y += Math.sin(bird.angle) * bird.speed * dt + Math.sin(wind.angle) * wind.speed * 0.35 * dt;
    if (bird.x < -60) bird.x = WORLD.width + 60;
    if (bird.x > WORLD.width + 60) bird.x = -60;
    if (bird.y < -60) bird.y = WORLD.height + 60;
    if (bird.y > WORLD.height + 60) bird.y = -60;
  }

  state.fishTimer -= dt;
  if (state.fishTimer <= 0) {
    state.fishTimer = 1.2 + Math.random() * 2.4;
    state.fish.push({
      x: state.player.x + (Math.random() - 0.5) * 900,
      y: state.player.y + (Math.random() - 0.5) * 560,
      t: 0, angle: Math.random() * 6.28,
    });
  }
  for (const fish of state.fish) fish.t += dt * 1.7;
  state.fish = state.fish.filter((f) => f.t < 1);
}

export function windCompass(angle) {
  const names = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"];
  const index = Math.round(((angle % (Math.PI * 2)) + Math.PI * 2) / (Math.PI / 4)) % 8;
  return names[index];
}

// The Storm Lantern burns a hole in the squall: each level keeps more view.
export function squallViewRadius(state) {
  const lantern = state.upgrades.lantern || 0;
  return 1 - state.weather.squall * (0.42 - lantern * 0.13);
}

export function lanternGlowRadius(state) {
  const lantern = state.upgrades.lantern || 0;
  return 135 + lantern * 125;
}

export function seaStateLabel(state) {
  if (state.weather.squall > 0.65) return "squall seas — fragile cargo beware";
  if (state.weather.squall > 0.25) return "choppy, wind freshening";
  if (state.wind.speed > 55) return "brisk sailing wind";
  if (state.wind.speed > 38) return "fair wind, light chop";
  return "calm harbour water";
}

export function squallForecast(state) {
  if (state.weather.squall > 0.1) return "squall front overhead now";
  const front = state.weather.front;
  const edge = squallFrontDistance(state) - front.radius;
  const seconds = Math.round(edge / front.speed);
  if (seconds < 45) return `squall front in ~${Math.max(1, seconds)}s — lantern ready?`;
  return `clear skies for ~${Math.round(seconds / 60)} min`;
}
