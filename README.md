<p align="center">
  <img src="docs/banner.svg" alt="Đồng Vui" width="100%">
</p>

<p align="center">
  <b>A cosy isometric farming game set in the Vietnamese countryside. Grow rice, raise buffalo, cook bánh xèo.</b>
</p>

<p align="center">
  <img alt="dependencies" src="https://img.shields.io/badge/dependencies-0-3f9a2f?style=flat-square"> <img alt="tests" src="https://img.shields.io/badge/tests-66%20passing-3f9a2f?style=flat-square"> <img alt="crops" src="https://img.shields.io/badge/crops-9-4c9a2a?style=flat-square"> <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-ES%20modules-f6c445?style=flat-square">
</p>

<p align="center">
  <img src="docs/screens/farm.png" alt="Bé Cốm's farm in the morning" width="88%">
</p>

A cosy farming game for the browser, set in the Vietnamese countryside. Help Bé Cốm, a little
farmer in a nón lá, turn a patch of grass into a busy farm. Grow rice and water spinach, raise
chickens, ducks, buffalo and fish, make bánh xèo and sugarcane juice, and fill the orders of
everyone in the village.

Zero dependencies, no build step, no image or sound files. The isometric farm, every crop,
animal and building, the icons, the faces and the title screen are drawn in code (Canvas 2D and
SVG). The sound effects and the pentatonic tune are synthesised with WebAudio.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screens/title.png" alt="Title screen"><br><b>Title screen</b><br><sub>Drawn in code: the hills, the hat and the sun.</sub></td>
    <td width="50%"><img src="docs/screens/farm.png" alt="Morning"><br><b>Morning</b><br><sub>Nine crops, animals, a river and a village market.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screens/golden.png" alt="Golden hour"><br><b>Golden hour</b><br><sub>A 12-minute day goes from dawn to a blue night.</sub></td>
    <td width="50%"><img src="docs/screens/night.png" alt="Night"><br><b>Night</b><br><sub>Lanterns and windows glow, and fireflies come out.</sub></td>
  </tr>
</table>

## The look

- **An isometric farm drawn in code.** It sits on a raised plot of earth, ringed by rice
  paddies (flooded mirror fields, young green rice, golden ripe rice) and a river with water
  lilies. Every object is depth-sorted.
- **Crops that grow in front of you.** Each of the 9 crops has its own art for seed, sprout,
  young plant, almost ripe and ripe, and sways in the wind (harder when it rains). Ripe crops
  twinkle.
- **Animals with idle animations.** Chickens peck and wander, ducks paddle in circles, the
  buffalo chews and swishes its tail, and fish swim under the lotus pads.
- **A living day.** A 12-minute day goes from dawn to midday, an amber golden hour and a blue
  night. Lanterns and windows glow at night, fireflies come out, and sun rays slant in.
  Clouds drift and their shadows cross the fields. Rain falls in 3-minute spells, waters every
  crop and ripples the paddies.
- **Feedback for everything.**
  - Harvested crops pop out of the ground with leaves and sparkles.
  - Items, coins and XP fly to the HUD, and the buttons they land on bump.
  - A floating +N shows each harvest, and seeds squash into the soil.
  - Water splashes, soil flies when you dig, smoke rises from a busy oven, and confetti falls
    when you level up.
- **A warm, modern HUD.** Cream glass panels with chunky candy buttons. A portrait of Bé Cốm
  with a ring showing progress to the next level. Badges for orders ready to deliver. Panels
  slide up as bottom sheets on phones.

## How to play

| Tool | Does |
|------|------|
| ✋ Tay (1) | Harvest, catch pests, pull weeds, collect from pens and workshops, open them |
| ⛏️ Cuốc (2) | Dig a new plot on owned grass |
| 🌱 Gieo (3) | Sow the chosen seed in empty plots |
| 💧 Tưới (4) | Water a plot: the crop grows 25% faster |
| 🧺 Bón (5) | Fertilise: 25% faster and one extra crop |
| ✥ Sắp xếp (6) | Move buildings and decorations, or sell a decoration back |
| 💧 Tưới hết (T) | **From level 10:** water every thirsty plot in one tap, free, with the splashes played along the rows |
| ✨ Gom nhanh (G) | **From level 10:** harvest every ripe plot and collect every ready pen and workshop in one action |

Drag across plots with a tool to work a whole row at once. Drag empty ground to pan, and use
the wheel, a pinch or + − to zoom.

- **Crops:** rau muống, lúa, ngô, khoai lang, ớt, bí đỏ, dưa hấu, mía and thanh long. Grow
  times run from 45 seconds to 45 minutes.
- **Pests and weeds:** pests appear on about 12% of plantings and stop growth until caught. A
  scarecrow keeps most of them away. Weeds and stones pop up on free grass.
- **Animals:** a chicken coop, a duck pond, a buffalo shed (which gives fertiliser) and a fish
  pond. Feed them all at once, wait, then collect.
- **Workshops:** a rice mill, a bakery and a sugarcane-juice cart, each with a 3-item queue
  that grows to 5 at level 10. They make 9 recipes: rice flour, bran, sugar, bánh xèo,
  sweet-potato cake, pumpkin cake, sugarcane juice and two smoothies.
- **Orders:** six villagers post orders. Every order can be made with what the farm already
  has, and pays about 1.4 times the market price.
- **Growing the farm:** 20 levels unlock crops, buildings, decorations, more plots and more
  order slots. Land grows in 4 × 4 parcels next to what you own.
- **At level 10:** a **Gom nhanh** button appears in the HUD and sweeps the whole farm in one
  action, and every workshop queue widens from 3 slots to 5. The button is not in the HUD
  before then. If the barn could not hold a lot (99.999 of one item is the limit), that plot
  or building is left exactly as it was and the game says how many were left.
- **Rewards:** a daily gift with a 7-day streak, and 12 achievements.
- **Saving:** everything saves automatically. Crops keep growing while you are away, up to 8
  hours, and a welcome-back card sums up what happened.

## Run it

```bash
npm start    # http://127.0.0.1:5173  (PORT=… to change)
npm test     # 66 tests, about 8 seconds, no dependencies
```

| URL | Opens |
|-----|-------|
| `/` | Title screen, then your farm |
| `/?demo` | A grown level-9 showcase farm (never saved) for demos and screenshots |
| `/?play` | Straight into your farm, skipping the title |
| `&phase=0.66` | Fix the time of day (0 dawn, 0.3 noon, 0.66 golden hour, 0.88 night) |
| `&weather=rain` | Fix the weather (`sun`, `cloud`, `rain`) |
| `&debug` | `window.__farm` with `skip(minutes)`, `coins(n)`, `xp(n)` and the state |

## What the tests prove

- **Growth:** every crop ripens on exactly its time and passes through its stages. Water and
  fertiliser speed it up by exactly 25% each. Pests stop growth until caught, a scarecrow cuts
  them to about 3%, and rain waters everything.
- **Production:** pens feed every animal and produce animals × amount. Workshops run their
  queues in order, carry spare time to the next item and stop at their slot limit. Every recipe
  is worth more than its ingredients.
- **Orders and economy:**
  - Across 30 random farms at every level, every generated order can be made with what the
    farm owns, and pays more than the market.
  - With the clock stopped, 6,000 random actions never keep making money.
  - The shop always charges more than it buys back for.
- **Time:** offline growth is capped at 8 hours. One big jump of time and many small steps
  give byte-for-byte the same farm, and the same seed and actions replay exactly.
- **Saves:** a played farm round-trips exactly. Junk saves start fresh, and tampered saves are
  repaired: numbers clamped, unknown things dropped, overlaps removed, and the level
  recomputed from the XP. Saves written before the wider queue still load, a full 5-item queue
  round-trips, and a queue longer than the level allows is clamped.
- **Level 10:** a quick collect gathers exactly what a manual pass over the same farm gathers
  (same coins, XP, items, stats). A stack that would overflow is left standing and reported.
  The button is locked below level 10, and the queue cap is 3 there and 5 from level 10.
- **A bot plays the real rules:**
  - On 4 seeds it climbs from level 1 to level 8 within 3 hours, using every system.
  - It cannot reach level 10 in its first hour.
  - After 4 hours the farm is still consistent.
- **UI:** every item, tool and face is well-formed SVG. The day/night light stays in range, and
  the farm's name only reaches the page through `esc()`.

## Docs

| | |
|---|---|
| [01-SPEC](docs/01-SPEC.md) | Goal, game loop, requirements |
| [02-DESIGN](docs/02-DESIGN.md) | Architecture, rules, rendering, visual design |
| [03-TASKS](docs/03-TASKS.md) | Done and next |
| [04-TESTING](docs/04-TESTING.md) | Test suites and the browser check |
| [05-DEPLOY](docs/05-DEPLOY.md) | Local, CI, GitHub Pages |
| [Script.md](Script.md) | How to present the game to a client |

## Originality

Đồng Vui is an original game in the farming genre. Its title, Bé Cốm and the villagers, the
crops, buildings, art, music and rules were made for this project. It does not use names,
characters, layouts or assets from any existing farming game.

## Licence

MIT — see [LICENSE](LICENSE).
