# TIDEBOUND POST — the tide erases the road twice a day

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Muspinku/makefun-tidebound-post/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Muspinku/makefun-tidebound-post/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**12 isles · 48 parcels · 9 landmarks · foot, boat and cart.**

An open-world mail-courier game. Stone causeways link twelve named isles —
but the tide rises and drowns the roads twice a day. Every delivery is a
route decision: race the cart over wet stone before it vanishes under foam,
wade the shallows on foot, or rig the sail and let wind and current carry
you the slow, sure way. Deliver all **48 parcels** before the daylight runs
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
- **Buried tide caches** — a treasure chest beside every causeway, exposed
  only while the wash over its stretch of road is shallow. Read the gauge,
  take the drowning road on foot, dig before the sea takes it back; the
  chart glints where a cache is uncovered.
- **A marching squall front** — not a timer but a place: a dark wall of
  cloud crosses the archipelago, rain and wind rise as its edge reaches
  you, and the lit Storm Lantern burns a halo through it (bigger with the
  upgrade). Sail around it, wait it out, or punch through.
- **A living archipelago** — 12 villages with post offices, quest boards,
  upgrade stalls, markets, fields, wells, signposts and harbour cranes;
  9 discoverable landmarks (rotating lighthouse beam, windmill, bell
  tower, shell temple, shipwreck, stone gate, giant tree, whale statue,
  arch bridge); wandering islanders, gulls, jumping fish, cloud shadows,
  far pale islets on the horizon, morning-to-golden-evening light,
  procedural WebAudio (waves, bells, coins, gulls), localStorage save,
  `?seed=` reshuffles decoration and the parcel board.

## Screenshots

Real renders of the game, staged via `?shot=cover|sail|village|map`
(which arranges genuine game state, then the normal renderer draws it):

1. `screenshots/1-cover.jpg` — clean HUD, world first: golden dry causeway
   behind the courier, foam drowning it ahead, cart left behind, boat
   whole below, Gullrock lighthouse ahead, route pills along the bottom.
2. `screenshots/2-sail.jpg` — high tide, roads drowned: big boat and wake,
   current arrows, windmill astern, lighthouse ahead, squall front edge
   rolling in with the Storm Lantern lit.
3. `screenshots/3-village.jpg` — Posthaven economy: quest board with three
   priced parcels, upgrade stall with six big price plates, loaded cart,
   islanders, a +28c delivery with reputation stars.
4. `screenshots/4-map.jpg` — the twelve isles filling the frame: landmark
   icons, docks, gold dry vs cyan drowned causeways, thick red route,
   current arrows, waiting-parcel badges, legend badges.

## Structure

`game/src/` — one job per file: `config`, `rng`, `world` (12 isles /
causeways / landmarks, DOM-free), `tide` (DOM-free), `quests` (48 parcels
+ route estimates, DOM-free), `economy` (DOM-free), `input`, `player`,
`vehicles`, `npc`, `weather` (squall front), `buried-cache` (tide caches),
`sprites`, `render`, `hud` (full panels + clean H mode), `minimap`,
`audio`, `save`, `shots`, `main`. The DOM-free modules import cleanly in
Node for simulation.

## License

MIT — see `LICENSE`.
