// TIDEBOUND POST — shared tuning constants for every system.
export const WORLD = { width: 3600, height: 2400 };
export const VIEW = { width: 1280, height: 720 };
export const TIDE_PERIOD_SECONDS = 240;
export const DAY_SECONDS = 1080;
export const PARCELS_PER_DAY = 48;
export const ISLAND_COUNT = 12;
export const LANDMARK_COUNT = 9;
export const UPGRADE_COUNT = 6;
export const SUNKEN_CACHE_TOTAL = 36; // 3 drowned districts x 12

export const MODES = {
  foot: {
    id: "foot", label: "FOOT", icon: "👢", capacity: 2,
    speed: 182, accel: 900, friction: 7.5, sprintSpeed: 252,
    canDeepWater: false, canShallow: true, canLand: true, canCauseway: true,
    blurb: "shortcuts, slow, wades the shallows",
  },
  cart: {
    id: "cart", label: "CART", icon: "🛒", capacity: 5,
    speed: 312, accel: 520, friction: 3.4, sprintSpeed: 352,
    canDeepWater: false, canShallow: false, canLand: true, canCauseway: true,
    blurb: "fast on stone roads, hates deep water",
  },
  boat: {
    id: "boat", label: "BOAT", icon: "⛵", capacity: 4,
    speed: 228, accel: 260, friction: 1.15, sprintSpeed: 258,
    canDeepWater: true, canShallow: true, canLand: false, canCauseway: false,
    blurb: "slow, always afloat, rides wind + current",
  },
};

export const RANKS = [
  { at: 0, title: "Sand Runner" },
  { at: 6, title: "Causeway Courier" },
  { at: 14, title: "Tide Reader" },
  { at: 24, title: "Harbour Postman" },
  { at: 34, title: "Storm Postmaster" },
  { at: 44, title: "Grand Postmaster" },
  { at: 48, title: "POSTMASTER OF THE TWELVE ISLES" },
];

export const PALETTE = {
  deepSea: "#0b4f6c", sea: "#117a9b", shallow: "#39b5c4", foam: "#e8fbff",
  sand: "#f2d492", sandDark: "#dfba72", grass: "#58a85c", grassDark: "#3d8147",
  grassLight: "#7cc46a", stone: "#8d9299", stoneDark: "#62676e",
  ink: "#17323f", cream: "#fff6df", gold: "#ffc845", coral: "#ff6b57",
  tealPanel: "rgba(10,47,61,0.88)", panelEdge: "rgba(255,246,223,0.55)",
  routeLand: "#ffd166", routeSea: "#7df0ff", danger: "#ff5a4e", good: "#7be495",
};

export const CONTROLS = [
  ["WASD / ←↑↓→", "move"], ["SHIFT", "sprint"], ["E", "board / leave / post"],
  ["M", "big map"], ["TAB", "parcels"], ["B", "upgrade shop"],
  ["H", "clean HUD"], ["CLICK", "set marker"], ["ESC", "pause"], ["N", "mute"],
];

export const TUTORIAL_STEPS = [
  "1 · Walk to the POST OFFICE and press E — take parcels for Gullrock.",
  "2 · The stone causeway is drowning. Cross now, or take the boat.",
  "3 · Watch the TIDE GAUGE. When it rises, roads vanish under foam.",
  "4 · Deliver before the deadline bell. Fragile parcels hate fast carts.",
  "5 · Earn coins, buy upgrades (B), deliver all 48 before day's end.",
];

export const NPC_LINES = [
  "Tide took the road again, courier!",
  "My cousin swears the whale statue hums.",
  "Fragile? Then mind the cart wheels, eh.",
  "Wind's turning east. Good sailing.",
  "The lighthouse keeper owes me a parcel.",
  "Causeway stones are slick after foam.",
  "Postmaster once crossed in a squall.",
  "Shell temple bells ring under water.",
  "Gulls stole my lunch. Again.",
  "Boat's slow, but the sea never closes.",
  "Cart's fast — until the road is gone.",
  "Read the gauge, trust the gauge.",
];

export const PARCEL_GOODS = [
  "salt cod", "brass compass", "wedding cake", "live crabs", "tide charts",
  "wool socks", "glass bottles", "honey jars", "sail cloth", "ink pots",
  "birthday lantern", "dried kelp", "copper nails", "love letters",
  "pickled eggs", "violin strings", "seashell radio", "winter boots",
  "storm lamp oil", "pearl buttons", "map scrolls", "ginger biscuits",
  "fishing hooks", "birthday banner",
];

export function rankForDelivered(delivered) {
  let current = RANKS[0];
  for (const rank of RANKS) if (delivered >= rank.at) current = rank;
  return current;
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}

export function clamp(value, lo, hi) { return Math.max(lo, Math.min(hi, value)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
export function angleLerp(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
