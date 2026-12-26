# TIDEBOUND POST — when the sea leaves, a drowned city opens: 12 isles, 16 roads, 36 sunken caches

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Muspinku/makefun-tidebound-post/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Muspinku/makefun-tidebound-post/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**12 isles · 16 drowning roads · 36 sunken caches · 48 parcels · 9 landmarks.**

An open-world mail-courier game. Stone causeways link twelve named isles —
but the tide rises and drowns the roads. And at extreme low water the sea
leaves altogether: three districts of a **drowned city** stand open on the
seabed — broken towers, a gate, market columns, roofless houses and
**36 sunken caches** — for one short window, on foot only, before the
returning tide closes them. Every delivery is a route decision: race the
cart over dry stone, sail the drowned roads, or spend the low-water window
looting the ruins. Deliver all **48 parcels** before the daylight runs
out and become **Postmaster of the Twelve Isles**.

## How to play

Open `game/index.html` in a browser (or serve the `game/` folder). No build
step, no network requests, no external assets — everything is drawn and
sounded in code.

| Key | Action |
| --- | --- |
| WASD / arrows | move (weighted, with momentum) |
| SHIFT | sprint (stamina) |
| E | board / leave boat & cart, use a post office, talk |
| M | big map of the twelve isles |
| TAB | parcel board (48 a day) |
| B | upgrade shop (keys 1–6 buy) |
| H | clean HUD — world first, three big chips + route pills |
| Click | set a marker / target isle |
| Hold-drag | steer with mouse or touch |
| N | mute · ESC pause |

## The systems (they interlock)

- **Tide simulation** — a 240-second cycle; 16 causeways at different
  elevations drown one by one (dry → wet → awash → foam ghosts). The HUD
  tide gauge forecasts the next drowning by name and countdown.
- **Three transport modes** — foot (2 parcels, wades shallows), cart
  (5 parcels, fastest on stone, fragile cargo hates speed), boat
  (4 parcels, always afloat, wind + two sea-current gyres push the hull).
  The route panel prices all three honestly: ETA + risk, every moment.
  A headless player-policy simulation (`sim` notes in the build folder)
  proves no mode dominates: cart wins ~50% of route races, boat ~42%,
  foot ~8% — and the share flips completely between low and high tide.
- **48 parcels a day** — pickup at post offices, deadlines, fragile and
  urgent bonuses, pay = distance + urgency + fragility, reputation,
  courier ranks, delivery streaks, day summary, endless next days.
- **6 upgrades** — big sail, tide boots, iron cart wheels, storm lantern,
  current chart, postmaster bag; each changes speed, capacity, view or
  information, with rising prices.
- **The drowned city (36 sunken caches)** — when the tide falls past
  extreme low water, three sunken districts (Drowned Market, Sunken Bell
  Quarter, Drowned Shell Court) emerge on the seabed for a ~59-second
  window with a visible countdown. Foot only: carts bog in ruin mud, boats
  ground on exposed streets. Each district holds 12 caches paying 24–48c
  into the upgrade economy; the first cache's chart scrap marks all three
  districts on the map. The tide now has three visible states — dry road,
  drowned road, open seabed. The countdown lives in the normal HUD tide
  gauge (and clean-HUD chip), not just in headlines; if the sea returns
  while you are in the ruins you swim-wade out slow instead of freezing,
  and a grounded boat poles off the mud. The counter counts unique
  caches and caps at 36/36 — later cycles re-loot a known cache for half
  coins without inflating the counter.
- **Buried tide caches** — a treasure chest beside every causeway, exposed
  only while the wash over its stretch of road is shallow. Read the gauge,
  take the drowning road on foot, dig before the sea takes it back; the
  chart scrap inside marks the next cache, and lantern light reveals a
  drowned cache glinting under foam before the ebb exposes it.
- **A marching squall front** — not a timer but a place: a dark wall of
  cloud with a sharp leading edge crosses the archipelago, and inside it
  the squall physically **pushes the boat sideways off its route** (a
  bigger sail catches more push). The lit Storm Lantern burns a halo
  through it and **reveals reef teeth and drowned caches** in its glow.
  Sail around it, wait it out, or punch through steering upwind.
- **Reef teeth** — rock hazards in the sailing channels. Blunder in
  unlit and the hull drags and fragile parcels rattle; lantern light or
  the Current Chart reveals them in time to steer clear for free.
- **Upgrades change what you can see** — the Current Chart marks
  currents and exposed caches on sea and map, digging a cache marks the
  next one, and fitted sail/boots/wheels visibly shorten route ETAs
  (the village chip shows the before → after).
- **A living archipelago** — 12 villages with post offices, quest boards,
  upgrade stalls, markets, fields, wells, signposts and harbour cranes;
  9 discoverable landmarks (rotating lighthouse beam, windmill, bell
  tower, shell temple, shipwreck, stone gate, giant tree, whale statue,
  arch bridge); wandering islanders, gulls, jumping fish, cloud shadows,
  far pale islets on the horizon, morning-to-golden-evening light,
  procedural WebAudio (waves, bells, coins, gulls), localStorage save,
  `?seed=` reshuffles decoration and the parcel board.

## Screenshots

Real renders of the game, staged via `?shot=cover|ruins|village|map`
(which arranges genuine game state, then the normal renderer draws it):

1. `screenshots/1-cover.jpg` — extreme low water: eight isles, dry
   causeways and two drowned-city districts standing open on the seabed
   in one frame, headline pricing the window before the sea returns.
2. `screenshots/2-ruins.jpg` — inside the Sunken Bell Quarter on foot:
   broken towers, gate and market columns around the courier, a sunken
   cache paying out toward the chart that marks all three districts.
3. `screenshots/3-village.jpg` — Posthaven filling the frame: quest
   board with priced parcels, upgrade price plates, the fitted Big Sail
   moored in frame, and the before → after boat ETA the sail bought,
   with the 7/36 cache counter in the pill.
4. `screenshots/4-map.jpg` — the chart as a decision tool: all three
   drowned districts labelled with their 12 caches, foot-vs-boat ETA
   comparison on the route, drowning forecasts on closing roads,
   chart-marked caches, landmark icons, terrain-toned isles.

## Structure

`game/src/` — one job per file: `config`, `rng`, `world` (12 isles /
causeways / landmarks, DOM-free), `tide` (DOM-free), `quests` (48 parcels
+ route estimates, DOM-free), `economy` (DOM-free), `input`, `player`,
`vehicles`, `npc`, `weather` (squall front), `buried-cache` (tide caches),
`sunken-city` (drowned districts, 36 caches, unique-counter cap),
`sprites`, `render`, `hud` (full panels + clean H mode), `minimap`,
`audio`, `save`, `shots`, `main`. The DOM-free modules import cleanly in
Node for simulation.

## License

MIT — see `LICENSE`.
