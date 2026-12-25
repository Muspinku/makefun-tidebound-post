// Coins and the six upgrades. Every upgrade changes how the game feels
// AND what the world shows you: the Storm Lantern reveals reef teeth and
// drowned caches inside its glow, the Current Chart marks exposed caches
// and currents on the map, Tide Boots open deeper causeways, Big Sail
// shortens boat routes but catches more squall push. Pure logic, no DOM
// — the simulation checks the ladder is climbable.
export const UPGRADES = [
  {
    id: "bigSail", name: "Big Sail", icon: "⛵", maxLevel: 3, basePrice: 70,
    effect: "+12% boat speed per level, sail visibly larger",
  },
  {
    id: "tideBoots", name: "Tide Boots", icon: "👢", maxLevel: 3, basePrice: 55,
    effect: "+10% foot speed, wade deeper foam without slowing",
  },
  {
    id: "cartWheels", name: "Iron Cart Wheels", icon: "🛞", maxLevel: 3, basePrice: 65,
    effect: "+11% cart speed, fragile parcels shake half as much",
  },
  {
    id: "lantern", name: "Storm Lantern", icon: "🏮", maxLevel: 2, basePrice: 45,
    effect: "reveals reef teeth + drowned caches in its glow; squalls steal less view",
  },
  {
    id: "currentMap", name: "Current Chart", icon: "🗺️", maxLevel: 2, basePrice: 60,
    effect: "currents + exposed caches marked on sea and map; boat rides currents +18%",
  },
  {
    id: "postBag", name: "Postmaster Bag", icon: "🎒", maxLevel: 3, basePrice: 80,
    effect: "+1 parcel capacity in every mode per level",
  },
];

export function upgradePrice(upgrade, currentLevel) {
  if (currentLevel >= upgrade.maxLevel) return null;
  return Math.round(upgrade.basePrice * Math.pow(1.75, currentLevel));
}

export function emptyUpgradeLevels() {
  const levels = {};
  for (const upgrade of UPGRADES) levels[upgrade.id] = 0;
  return levels;
}

export function capacityFor(modeSpec, levels) {
  return modeSpec.capacity + (levels.postBag || 0);
}

export function speedMultiplier(mode, levels) {
  if (mode === "boat") return 1 + 0.12 * (levels.bigSail || 0);
  if (mode === "foot") return 1 + 0.1 * (levels.tideBoots || 0);
  if (mode === "cart") return 1 + 0.11 * (levels.cartWheels || 0);
  return 1;
}

export function tryBuyUpgrade(state, upgradeId) {
  const upgrade = UPGRADES.find((u) => u.id === upgradeId);
  if (!upgrade) return { ok: false, reason: "unknown upgrade" };
  const level = state.upgrades[upgradeId] || 0;
  const price = upgradePrice(upgrade, level);
  if (price === null) return { ok: false, reason: "already maxed" };
  if (state.coins < price) return { ok: false, reason: `need ${price} coins` };
  state.coins -= price;
  state.upgrades[upgradeId] = level + 1;
  return { ok: true, price, level: level + 1, name: upgrade.name };
}

export function totalUpgradeCost() {
  let total = 0;
  for (const upgrade of UPGRADES) {
    for (let level = 0; level < upgrade.maxLevel; level++) total += upgradePrice(upgrade, level);
  }
  return total;
}

// Which upgrade should a courier buy next, given how they actually travel?
export function shopAdvice(state) {
  const levels = state.upgrades;
  const affordable = UPGRADES
    .map((upgrade) => ({ upgrade, price: upgradePrice(upgrade, levels[upgrade.id] || 0) }))
    .filter((entry) => entry.price !== null && state.coins >= entry.price)
    .sort((a, b) => a.price - b.price);
  if (affordable.length === 0) {
    const cheapest = UPGRADES
      .map((upgrade) => ({ upgrade, price: upgradePrice(upgrade, levels[upgrade.id] || 0) }))
      .filter((entry) => entry.price !== null)
      .sort((a, b) => a.price - b.price)[0];
    return cheapest
      ? `Save ${cheapest.price - state.coins}c more for ${cheapest.upgrade.name}.`
      : "Every upgrade maxed. The isles are yours.";
  }
  const pick = affordable[0];
  return `Courier's pick: ${pick.upgrade.name} for ${pick.price}c — ${pick.upgrade.effect}.`;
}

export function upgradeProgress(levels) {
  let owned = 0, total = 0;
  for (const upgrade of UPGRADES) {
    owned += levels[upgrade.id] || 0;
    total += upgrade.maxLevel;
  }
  return { owned, total, fraction: total ? owned / total : 1 };
}
