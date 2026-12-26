// The archipelago itself: 12 named isles, 16 drowning stone causeways,
// 9 landmarks, reef teeth in the sailing channels, and a distinct terrain
// signature per isle (salt pans, kelp forest, wreck rocks, shell sand...)
// so no two islands read as the same green blob. Pure data + geometry.
// No DOM, so Node simulations can import this file.
import { WORLD, clamp, dist } from "./config.js";
import { makeRng } from "./rng.js";

export const ISLANDS = [
  { id: 0, name: "Posthaven", x: 620, y: 1580, r: 315, hue: 0, village: 9, tag: "home post office", labelDx: -120, labelDy: -227 },
  { id: 1, name: "Gullrock", x: 1280, y: 1060, r: 265, hue: 1, village: 5, tag: "lighthouse isle", labelDx: -120, labelDy: -191 },
  { id: 2, name: "Brinewick", x: 1900, y: 1480, r: 305, hue: 2, village: 8, tag: "salt pans" },
  { id: 3, name: "Kelpford", x: 2520, y: 1060, r: 285, hue: 3, village: 6, tag: "giant tree" },
  { id: 4, name: "Saltmere", x: 3120, y: 1520, r: 300, hue: 1, village: 7, tag: "east market" },
  { id: 5, name: "Ternwick", x: 660, y: 740, r: 275, hue: 2, village: 6, tag: "windmill hill", labelDx: 190, labelDy: 10 },
  { id: 6, name: "Shellhaven", x: 1320, y: 400, r: 250, hue: 0, village: 5, tag: "shell temple" },
  { id: 7, name: "Bellreach", x: 1980, y: 640, r: 295, hue: 3, village: 8, tag: "bell tower" },
  { id: 8, name: "Wreckshore", x: 2640, y: 360, r: 260, hue: 1, village: 4, tag: "the old wreck" },
  { id: 9, name: "Stonewick", x: 3260, y: 740, r: 270, hue: 2, village: 6, tag: "stone gate" },
  { id: 10, name: "Whalecall", x: 1080, y: 2080, r: 285, hue: 3, village: 5, tag: "whale statue" },
  { id: 11, name: "Archfall", x: 2360, y: 2060, r: 305, hue: 0, village: 7, tag: "arch bridge" },
];

// elevation: tide level (-1..1) at which the stones drown. Low = drowns early.
export const CAUSEWAYS = [
  { a: 0, b: 1, elevation: 0.05 }, { a: 1, b: 2, elevation: 0.42 },
  { a: 2, b: 3, elevation: -0.18 }, { a: 3, b: 4, elevation: 0.55 },
  { a: 0, b: 5, elevation: 0.30 }, { a: 5, b: 6, elevation: -0.05 },
  { a: 6, b: 7, elevation: 0.48 }, { a: 7, b: 8, elevation: 0.12 },
  { a: 8, b: 9, elevation: 0.62 }, { a: 1, b: 7, elevation: -0.32 },
  { a: 3, b: 9, elevation: 0.22 }, { a: 0, b: 10, elevation: 0.68 },
  { a: 10, b: 11, elevation: 0.02 }, { a: 11, b: 4, elevation: 0.38 },
  { a: 2, b: 11, elevation: -0.42 }, { a: 5, b: 1, elevation: 0.75 },
];

export const LANDMARKS = [
  { id: "lighthouse", name: "Gullrock Lighthouse", island: 1, dx: 60, dy: -120 },
  { id: "windmill", name: "Ternwick Windmill", island: 5, dx: -40, dy: -110 },
  { id: "shell-temple", name: "Shell Temple", island: 6, dx: 30, dy: -80 },
  { id: "bell-tower", name: "Bellreach Tower", island: 7, dx: 70, dy: -110 },
  { id: "shipwreck", name: "The Salty Widow Wreck", island: 8, dx: -90, dy: 90 },
  { id: "stone-gate", name: "Stonewick Gate", island: 9, dx: 0, dy: -120 },
  { id: "giant-tree", name: "Kelpford Giant Tree", island: 3, dx: -60, dy: -100 },
  { id: "whale-statue", name: "Whalecall Statue", island: 10, dx: 40, dy: -90 },
  { id: "arch-bridge", name: "Archfall Bridge", island: 11, dx: 120, dy: -60 },
];

// One terrain signature per isle: the renderer paints it inside the shore
// (white salt pans, dark kelp, grey wreck rock, pink shell sand, wheat...)
// and the big map uses the same tone, so scope reads at every zoom.
// Base tones are deliberately far apart in hue/value: shrunk to a
// contact-sheet cell, white salt, dark kelp, rust wreck, pink shell
// and grey stone must still read as five different countries.
export const ISLAND_TERRAIN = [
  { tone: "#58a85c", signature: "plaza" },      // Posthaven green
  { tone: "#7d9b76", signature: "rocky" },      // Gullrock sage rock
  { tone: "#e3d9a4", signature: "salt-pans" },  // Brinewick white salt
  { tone: "#1f6b3a", signature: "kelp" },       // Kelpford dark kelp
  { tone: "#d9a441", signature: "market" },     // Saltmere amber market
  { tone: "#c9a84c", signature: "wheat" },       // Ternwick wheat gold
  { tone: "#f2b8c6", signature: "shell-sand" }, // Shellhaven pink shell
  { tone: "#8a7f9e", signature: "stone-plaza" },// Bellreach violet stone
  { tone: "#9c5a3c", signature: "wreck-rock" }, // Wreckshore rust brown
  { tone: "#7c8794", signature: "grey-rock" },  // Stonewick grey stone
  { tone: "#2e9e8f", signature: "lagoon" },     // Whalecall teal lagoon
  { tone: "#4a7a9e", signature: "lanterns" },   // Archfall dusk blue
];
const GRASS_TONES = ISLAND_TERRAIN.map((t) => t.tone);

// Reef teeth: rock hazards sitting in the sailing channels beside the
// causeways. A boat that blunders into one unlit slows and shakes; the
// Storm Lantern (or Current Chart) reveals the teeth in time to steer
// clear — see player.js reef drag and the lantern reveal in render.js.
export const REEFS = [
  { x: 1085, y: 965, r: 62 }, { x: 1585, y: 1330, r: 70 },
  { x: 2245, y: 1235, r: 66 }, { x: 2855, y: 1305, r: 72 },
  { x: 905, y: 1035, r: 58 }, { x: 985, y: 555, r: 64 },
  { x: 1665, y: 520, r: 60 }, { x: 2320, y: 470, r: 68 },
  { x: 2965, y: 555, r: 62 }, { x: 1605, y: 880, r: 66 },
  { x: 760, y: 1835, r: 64 }, { x: 1745, y: 1990, r: 70 },
  { x: 2760, y: 1825, r: 66 }, { x: 1230, y: 1690, r: 58 },
];
export function reefAt(x, y) {
  for (const reef of REEFS) {
    if (Math.hypot(x - reef.x, y - reef.y) < reef.r) return reef;
  }
  return null;
}

// Organic island outline: radius modulated by three harmonics, fixed per isle
// so the minimap, big map and the real shore always show the identical shape.
export function islandRadiusAt(island, angle) {
  const s = island.id * 1.618;
  return island.r * (1
    + 0.13 * Math.sin(angle * 3 + s)
    + 0.08 * Math.sin(angle * 5 + s * 2.3)
    + 0.05 * Math.cos(angle * 2 - s));
}

export function islandOutline(island, steps = 44) {
  const points = [];
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const radius = islandRadiusAt(island, angle);
    points.push({ x: island.x + Math.cos(angle) * radius, y: island.y + Math.sin(angle) * radius * 0.86 });
  }
  return points;
}

export function islandAt(x, y) {
  for (const island of ISLANDS) {
    const dx = x - island.x, dy = (y - island.y) / 0.86;
    const angle = Math.atan2(dy, dx);
    if (Math.hypot(dx, dy) <= islandRadiusAt(island, angle)) return island;
  }
  return null;
}

export function nearestIsland(x, y) {
  let best = ISLANDS[0], bestD = Infinity;
  for (const island of ISLANDS) {
    const d = dist(x, y, island.x, island.y) - island.r;
    if (d < bestD) { bestD = d; best = island; }
  }
  return best;
}

export function distanceToShore(x, y) {
  const island = nearestIsland(x, y);
  const dx = x - island.x, dy = (y - island.y) / 0.86;
  return Math.hypot(dx, dy) - islandRadiusAt(island, Math.atan2(dy, dx));
}

export function postOfficeOf(island) {
  return { x: island.x - island.r * 0.18, y: island.y + island.r * 0.05 };
}

export function dockOf(island) {
  const angle = island.id * 0.9 + 0.6;
  const radius = islandRadiusAt(island, angle);
  return {
    x: island.x + Math.cos(angle) * (radius + 46),
    y: island.y + Math.sin(angle) * (radius * 0.86 + 40),
    angle,
  };
}

export function landmarkPosition(landmark) {
  const island = ISLANDS[landmark.island];
  return { x: island.x + landmark.dx, y: island.y + landmark.dy };
}

function pointSegmentDistance(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const t = clamp(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy), 0, 1);
  return { d: dist(px, py, ax + vx * t, ay + vy * t), t };
}

export function causewayAt(x, y) {
  for (const causeway of CAUSEWAYS) {
    const a = ISLANDS[causeway.a], b = ISLANDS[causeway.b];
    const { d, t } = pointSegmentDistance(x, y, a.x, a.y, b.x, b.y);
    if (d < 34 && t > 0.08 && t < 0.92) return { causeway, t, d };
  }
  return null;
}

export function causewayMidpoint(causeway) {
  const a = ISLANDS[causeway.a], b = ISLANDS[causeway.b];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function causewayLength(causeway) {
  const a = ISLANDS[causeway.a], b = ISLANDS[causeway.b];
  return dist(a.x, a.y, b.x, b.y);
}

// terrain: "land" | "sand" | "causeway" | "shallow" | "deep"
export function terrainAt(x, y) {
  const island = islandAt(x, y);
  if (island) {
    const shore = distanceToShore(x, y);
    return shore > -52 ? "sand" : "land";
  }
  if (causewayAt(x, y)) return "causeway";
  return distanceToShore(x, y) < 95 ? "shallow" : "deep";
}

export function causewaysOf(islandId) {
  return CAUSEWAYS.filter((c) => c.a === islandId || c.b === islandId);
}

export function neighboursOf(islandId) {
  return causewaysOf(islandId).map((c) => (c.a === islandId ? c.b : c.a));
}

// Shortest causeway-hop path between isles (for route estimates + map lines).
export function causewayPath(fromId, toId) {
  if (fromId === toId) return [fromId];
  const prev = new Map([[fromId, null]]);
  const queue = [fromId];
  while (queue.length) {
    const current = queue.shift();
    for (const next of neighboursOf(current)) {
      if (!prev.has(next)) { prev.set(next, current); queue.push(next); }
    }
  }
  if (!prev.has(toId)) return null;
  const path = [];
  let node = toId;
  while (node !== null) { path.unshift(node); node = prev.get(node); }
  return path;
}

export function causewayBetween(aId, bId) {
  return CAUSEWAYS.find((c) => (c.a === aId && c.b === bId) || (c.a === bId && c.b === aId)) || null;
}

export function seaDistance(fromId, toId) {
  const a = ISLANDS[fromId], b = ISLANDS[toId];
  return Math.max(240, dist(a.x, a.y, b.x, b.y) - a.r * 0.55 - b.r * 0.55);
}

export function landDistance(fromId, toId) {
  const path = causewayPath(fromId, toId);
  if (!path) return Infinity;
  let total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    total += causewayLength(causewayBetween(path[i], path[i + 1])) * 0.82;
  }
  return total;
}

// THE DROWNED CITY: three sunken districts on the seabed between the
// isles. At extreme low water the sea leaves and the districts stand
// open — broken towers, a gate, market columns, roofless houses and
// 36 sunken caches (12 per district) that only a courier on foot can
// reach before the returning tide closes the window. This is the
// third state of the world: dry road (cart), drowned road (boat),
// open seabed (foot + ruins).
export const SUNKEN_DISTRICTS = [
  { id: 0, name: "Drowned Market", x: 1040, y: 1540, rx: 380, ry: 250, rot: -0.35 },
  { id: 1, name: "Sunken Bell Quarter", x: 2180, y: 1180, rx: 360, ry: 240, rot: 0.30 },
  { id: 2, name: "Drowned Shell Court", x: 1640, y: 560, rx: 340, ry: 220, rot: -0.18 },
];
export const SUNKEN_CACHE_COUNT = 36;

// Ruin structures per district: kind + offset from district centre.
// Towers and the gate are the skyline; market columns and roofless
// houses are the street the courier walks.
const RUIN_LAYOUT = [
  ["tower", -210, -90, 210], ["tower", 190, -120, 165], ["gate", 0, -30, 120],
  ["market", -120, 60, 70], ["market", 130, 80, 70],
  ["house", -260, 70, 64], ["house", -60, 130, 58], ["house", 250, 30, 66],
  ["house", 60, -150, 56], ["columns", -170, -160, 84], ["columns", 280, -60, 78],
  ["tower", 20, 170, 130],
];
export const SUNKEN_STRUCTURES = SUNKEN_DISTRICTS.flatMap((district) =>
  RUIN_LAYOUT.map(([kind, dx, dy, h], i) => {
    const flip = district.id % 2 === 0 ? 1 : -1;
    const cos = Math.cos(district.rot), sin = Math.sin(district.rot);
    const ox = dx * flip, oy = dy;
    return {
      kind, district: district.id, h,
      x: district.x + ox * cos - oy * sin,
      y: district.y + ox * sin + oy * cos,
      seed: district.id * 12 + i,
    };
  }));

// 36 sunken caches: a 4x3 scatter inside each district, deterministic
// offsets so the map, the renderer and the collector agree exactly.
export const SUNKEN_CACHE_SITES = SUNKEN_DISTRICTS.flatMap((district) =>
  Array.from({ length: 12 }, (_, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const dx = (col - 1.5) * district.rx * 0.42 + ((i * 53) % 61) - 30;
    const dy = (row - 1) * district.ry * 0.52 + ((i * 37) % 47) - 23;
    const cos = Math.cos(district.rot), sin = Math.sin(district.rot);
    return {
      id: district.id * 12 + i, district: district.id,
      x: district.x + dx * cos - dy * sin,
      y: district.y + dx * sin + dy * cos,
      coins: 24 + ((district.id * 12 + i) * 7) % 25,
    };
  }));

export function sunkenDistrictAt(x, y) {
  for (const d of SUNKEN_DISTRICTS) {
    const cos = Math.cos(-d.rot), sin = Math.sin(-d.rot);
    const dx = x - d.x, dy = y - d.y;
    const lx = dx * cos - dy * sin, ly = dx * sin + dy * cos;
    if ((lx / d.rx) ** 2 + (ly / d.ry) ** 2 <= 1) return d;
  }
  return null;
}

// Decoration is seeded per island: trees, houses, rocks, lamps, market stalls.
export function buildDecor(seedText) {
  const decor = {
    trees: [], houses: [], rocks: [], lamps: [], stalls: [], flowers: [],
    fields: [], wells: [], signs: [], buoys: [],
    // Pale far islets on the horizon edge of the chart: depth cue only,
    // too far and too small to land on, so the sea never ends in flat teal.
    farIslets: [
      { x: 240, y: 300, r: 190 }, { x: 1620, y: 130, r: 155 },
      { x: 3380, y: 1180, r: 205 }, { x: 300, y: 2280, r: 175 },
      { x: 1760, y: 2320, r: 195 }, { x: 3450, y: 2280, r: 165 },
      { x: 90, y: 1180, r: 140 }, { x: 3520, y: 120, r: 150 },
      // layered horizon inside the sailing frame: paler land behind the
      // channels so the world visibly continues past every screenshot edge
      { x: 1830, y: 690, r: 150 }, { x: 430, y: 330, r: 125 },
      { x: 3050, y: 2050, r: 170 }, { x: 1150, y: 2330, r: 145 },
      { x: 2280, y: 150, r: 135 }, { x: 120, y: 1900, r: 130 },
    ],
  };
  for (const island of ISLANDS) {
    const rng = makeRng(seedText + ":isle:" + island.id);
    const post = postOfficeOf(island);
    for (let i = 0; i < island.village; i++) {
      const angle = rng.range(0, Math.PI * 2);
      const radius = rng.range(0.28, 0.62) * island.r;
      const x = island.x + Math.cos(angle) * radius;
      const y = island.y + Math.sin(angle) * radius * 0.82;
      // keep the post-office plaza clear: board west, upgrade stall east
      if (dist(x, y, post.x, post.y) < 148) continue;
      if (dist(x, y, post.x - 150, post.y + 30) < 100) continue;
      if (dist(x, y, post.x + 250, post.y + 20) < 108) continue;
      decor.houses.push({
        x, y, w: rng.range(46, 68), h: rng.range(38, 54),
        roof: rng.pick(["#c65d3d", "#a84e5a", "#d98a3d", "#7a6a9e", "#4e7d8a"]),
        wall: rng.pick(["#fff1d6", "#ffe3c2", "#f7e8ff", "#e2f2df"]),
        island: island.id,
      });
    }
    for (let i = 0; i < 26; i++) {
      const angle = rng.range(0, Math.PI * 2);
      const radius = rng.range(0.35, 0.92) * islandRadiusAt(island, angle);
      const x = island.x + Math.cos(angle) * radius;
      const y = island.y + Math.sin(angle) * radius * 0.86;
      if (decor.houses.some((h) => dist(x, y, h.x, h.y) < 52)) continue;
      if (dist(x, y, post.x, post.y) < 128) continue;
      if (dist(x, y, post.x - 150, post.y + 30) < 92) continue;
      if (dist(x, y, post.x + 250, post.y + 20) < 100) continue;
      decor.trees.push({ x, y, s: rng.range(0.8, 1.5), tone: rng.int(0, 2), island: island.id });
    }
    for (let i = 0; i < 7; i++) {
      const angle = rng.range(0, Math.PI * 2);
      const radius = islandRadiusAt(island, angle) * rng.range(0.94, 1.06);
      decor.rocks.push({
        x: island.x + Math.cos(angle) * radius,
        y: island.y + Math.sin(angle) * radius * 0.86,
        s: rng.range(10, 26), island: island.id,
      });
    }
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2 + island.id;
      decor.lamps.push({
        x: island.x + Math.cos(angle) * island.r * 0.45,
        y: island.y + Math.sin(angle) * island.r * 0.38, island: island.id,
      });
    }
    for (let i = 0; i < 3; i++) {
      // market row south of the plaza, clear of board and upgrade stall
      decor.stalls.push({
        x: post.x - 120 + i * 96, y: post.y + 168 + (i % 2) * 22,
        color: rng.pick(["#ff6b57", "#ffc845", "#39b5c4", "#7cc46a"]), island: island.id,
      });
    }
    for (let i = 0; i < 22; i++) {
      const angle = rng.range(0, Math.PI * 2);
      const radius = rng.range(0.2, 0.9) * islandRadiusAt(island, angle);
      decor.flowers.push({
        x: island.x + Math.cos(angle) * radius,
        y: island.y + Math.sin(angle) * radius * 0.86,
        color: rng.pick(["#ffd166", "#ff8fab", "#ffffff", "#c39bd3"]), island: island.id,
      });
    }
    // crop fields on the sunny side, a well by the path, signposts at forks
    for (let i = 0; i < 2; i++) {
      const angle = rng.range(0, Math.PI * 2);
      const radius = rng.range(0.52, 0.74) * island.r;
      decor.fields.push({
        x: island.x + Math.cos(angle) * radius,
        y: island.y + Math.sin(angle) * radius * 0.84,
        w: rng.range(120, 170), h: rng.range(76, 104),
        angle: rng.range(-0.5, 0.5),
        tone: rng.pick(["#c9a84c", "#7fae4e", "#b5b95a"]),
        island: island.id,
      });
    }
    decor.wells.push({
      x: post.x - 196, y: post.y - 96, island: island.id,
    });
    const signTargets = neighboursOf(island.id).slice(0, 2);
    signTargets.forEach((targetId, i) => {
      const target = ISLANDS[targetId];
      decor.signs.push({
        x: post.x + 78 + i * 78, y: post.y + 144 + i * 26,
        angle: Math.atan2(target.y - island.y, target.x - island.x),
        text: target.name.toUpperCase().slice(0, 9),
        island: island.id,
      });
    });
    // channel buoys off the dock, marking safe water for the sail in
    const dock = dockOf(island);
    for (let i = 1; i <= 3; i++) {
      decor.buoys.push({
        x: dock.x + Math.cos(dock.angle) * i * 120 + Math.sin(i * 2.2) * 26,
        y: dock.y + Math.sin(dock.angle) * i * 104 + Math.cos(i * 1.9) * 22,
        color: i % 2 ? "#ff6b57" : "#39b5c4",
        island: island.id,
      });
    }
  }
  return decor;
}

// What each isle is famous for — NPC chatter, parcel flavour, arrival toasts.
export const ISLAND_SPECIALTIES = [
  "the home post office and the best biscuits",
  "the lighthouse and gull gossip",
  "salt pans that glitter at noon",
  "the giant tree and kelp ropes",
  "the east market, loudest in the isles",
  "the windmill that never stops arguing with wind",
  "the shell temple and its underwater bells",
  "the bell tower that rings the tide in",
  "the old wreck and treasure rumours",
  "the stone gate older than the post itself",
  "the whale statue that hums in squalls",
  "the arch bridge of golden lanterns",
];

export const LANDMARK_LORE = {
  lighthouse: "Its beam has guided mail boats for ninety years.",
  windmill: "It grinds grain and, locals swear, bad weather.",
  "shell-temple": "At high tide the temple bells ring under water.",
  "bell-tower": "The bell rings itself when a causeway drowns.",
  shipwreck: "The Salty Widow still carries one undelivered parcel.",
  "stone-gate": "Couriers touch the gate for luck before a squall.",
  "giant-tree": "Post owls nest here; they refuse all overtime.",
  "whale-statue": "Sailors say the statue hums before a fair wind.",
  "arch-bridge": "Lanterns on the arch mark the safest night water.",
};

export function grassTone(island) { return GRASS_TONES[island.id % GRASS_TONES.length]; }
export function clampToWorld(entity, margin = 30) {
  entity.x = clamp(entity.x, margin, WORLD.width - margin);
  entity.y = clamp(entity.y, margin, WORLD.height - margin);
}
