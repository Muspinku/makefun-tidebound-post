// Wind that turns, squalls that roll in, gulls and jumping fish.
import { clamp, WORLD } from "./config.js";
import { makeRng } from "./rng.js";

export function createWeather(seedText) {
  const rng = makeRng(seedText + ":weather");
  return {
    wind: { angle: -0.5, speed: 34, targetAngle: -0.5, timer: 20 },
    weather: { squall: 0, squallTimer: 150, raining: false },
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
  const squallWind = weather.squall * 85;
  wind.speed += ((34 + squallWind) - wind.speed) * clamp(dt * 0.5, 0, 1);

  // Squalls: build up, rain hard for ~35s, then clear. Lantern softens them.
  weather.squallTimer -= dt;
  if (weather.squallTimer <= 0 && weather.squall === 0) {
    weather.squall = 0.01;
    weather.squallTimer = 40;
    state.toast?.("🌧 Squall rolling in — wind rising, view shrinking!");
  }
  if (weather.squall > 0) {
    weather.squall = clamp(weather.squall + dt * (weather.squallTimer > 8 ? 0.05 : -0.06), 0, 1);
    weather.raining = weather.squall > 0.35;
    if (weather.squall === 0) weather.squallTimer = 170 + Math.random() * 140;
  } else weather.raining = false;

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

export function squallViewRadius(state) {
  const lantern = state.upgrades.lantern || 0;
  return 1 - state.weather.squall * (0.42 - lantern * 0.13);
}

export function seaStateLabel(state) {
  if (state.weather.squall > 0.65) return "squall seas — fragile cargo beware";
  if (state.weather.squall > 0.25) return "choppy, wind freshening";
  if (state.wind.speed > 55) return "brisk sailing wind";
  if (state.wind.speed > 38) return "fair wind, light chop";
  return "calm harbour water";
}

export function squallForecast(state) {
  if (state.weather.squall > 0) return "squall overhead now";
  const seconds = Math.round(state.weather.squallTimer);
  if (seconds < 45) return `squall likely in ~${seconds}s — lantern ready?`;
  return `clear skies for ~${Math.round(seconds / 60)} min`;
}
