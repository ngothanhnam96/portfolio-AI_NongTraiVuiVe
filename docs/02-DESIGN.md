# 02 · Design

## Layout

```
index.html, styles.css         page shell, HUD, panels, title (design system in CSS)
src/main.js                    loop, input, tools, effects, HUD, placing/moving, saving, start
src/core/                      pure rules, no DOM, no Date.now()
  data.js                      crops, pens, workshops, recipes, goods, decor, villagers, achievements
  farm.js                      state, time stepping, every action, orders, levels, land, daily
  save.js                      serialize / restore with repair
  demo.js                      the ?demo showcase farm, built through the real rules
  rng.js, text.js              seeded RNG and hash; escaping, names, durations, numbers
src/ui/
  art.js                       isometric Canvas art: terrain, crops, buildings, animals, Bé Cốm
  scene.js                     camera, cached terrain, depth sort, light, weather, particles, bubbles
  icons.js                     SVG icons, faces; cached images for the canvas
  panels.js                    orders, shop, barn, pens, workshops, achievements, settings, moments
  title.js, audio.js, storage.js
```

## Rules

- **Time:** `advance(state, ms)` steps the farm. Steps end exactly on every change: weather
  slots, weed spawns and order arrivals. That way one long jump and many short steps give the
  same farm. `catchUp(state, now)` caps an absence at 8 hours.
- **Crops:** `progress` counts growth milliseconds. The rate is 1, +0.25 when watered and
  +0.25 when fertilised. Ripe at `time × 1000`.
  - Stages: 0 seed, 1 sprout, 2 young, 3 almost ripe, 4 ripe.
  - At planting, a roll decides whether a pest strikes and at what fraction of growth: about
    12%, or 3% within 2 tiles of a scarecrow. A pest freezes growth until caught.
- **Weather:** a stable hash of (seed, 3-minute slot): about 20% rain, 25% cloud, 55% sun. Rain
  waters every growing crop.
- **Pens:** feeding takes food × animals and starts a timer. The animals counted at feeding
  time produce `amount` each.
- **Workshops:** a queue of up to `factorySlots(state, def)` items — the definition's 3 plus 2
  from level 10. The cap is derived, never stored, so `craft()` and the workshop panel always
  agree. Spare time carries over to the next item, and finished items wait to be collected.
  A save's queue is clamped to the cap the save's own level allows, so an old 3-item save and a
  level-10 5-item save both load whole.
- **Orders:**
  - `producible(state)` is the set of things the farm can make today: unlocked crops, plus
    products of owned pens whose food is producible, plus recipes of owned workshops whose
    inputs are producible.
  - Orders draw 1–3 items from that set, weighted toward valuable ones, with sizes scaled to
    the level. They pay 1.4 × market value + 2 × level.
  - A delivered order brings a new customer after 20 s; a skipped one after 60 s.
- **Levels:** `xpToReach(L) = 40 (L − 1)^2.1`. Each level pays 20 × level coins. Plots allowed
  = 6 + 2 (L − 1). Order slots go 3 → 4 at level 10 → 5 at level 8.
- **Level 10 (`WATER_ALL_LEVEL`)** adds **Tưới hết**: `thirstyPlots(state)` lists every planted, unripe, dry plot and `waterAll()` sends each through the ordinary `water()`, so there is one rule for what counts as thirsty. It is free, so nothing can run short. The screen splashes plot by plot a beat apart, like the Gom nhanh sweep, and the HUD button shows a badge with the thirsty count and greys out when there is none.
- **Level 10 (`QUICK_LEVEL`)** unlocks no new crop or building, so it carries the two
  whole-farm comforts, announced on the level-up card from `FEATURES` like any other unlock:
  - **Gom nhanh:** `quickReady(state)` lists every ripe plot and every pen or workshop with
    something waiting; `quickCollect(state)` walks that list through the ordinary `harvest()`
    and `collect()`, so yields, XP, coins, stats, order progress and achievements come out
    exactly as a manual pass. It returns `{ plots, buildings, items, picks, left, xp, levels }`.
    *Partial collection:* a lot that would push a stack past `STACK_MAX` (99,999, the most a
    save can hold) is left untouched — still ripe, still waiting — and counted in `left`, which
    the screen reports. Nothing is ever destroyed. With nothing at all collectable the action
    fails with the reason, like every other refused action.
  - **Wider queues:** every workshop goes from 3 slots to 5 (`FACTORY_SLOT_BONUS`). Five is
    enough for a workshop to cover a whole order in one visit without turning it into a
    fire-and-forget machine, and it still fits the panel's slot row at phone width.
- **Land:** 16 × 16 tiles in 4 × 4 parcels, starting with the middle four. A parcel must touch
  owned land. It costs 120 × 1.5^(n − 4) coins and needs level 2 + (n − 4).

## Rendering

- **Projection:** isometric. A tile is a 128 × 64 diamond, and `P(x, y, h)` gives its world
  point. The camera pans, zooms (0.32–1.7, eased) and clamps to the farm.
- **Terrain:** the paddy ring, river, raised earth slab, grass and wild bushes are drawn once
  into an offscreen canvas. It is redrawn only when land is bought.
- **Each frame:**
  1. The sky gradient and drifting clouds.
  2. The terrain image.
  3. The dashed border of owned land and the land signs.
  4. Soil for every plot.
  5. A depth-sorted pass over everything standing, plus Bé Cốm by her house.
  6. Harvest pops, the placement ghost, cloud shadows, particles and status bubbles.
- **Light:** a keyframed day (`dayLight(phase)`) gives a multiply tint over the whole frame.
  Night adds lantern, window and oven glows plus fireflies with `lighter` blending. Sun rays
  and a warm under-glow are added with `screen`. Rain adds streaks and splashes and greys the
  tint.
- **Gom nhanh's sweep:** the rules gather in one step, then the screen plays each plot and
  building a beat apart (the gap shrinks so the whole sweep lands inside 1.5 s), with fewer
  particles and flyers per pick on a big farm. So it reads as a sweep across the fields rather
  than a silent jump, and no frame carries every burst. With reduced motion the whole sweep
  lands at once, like every other effect.
- **Feedback:** canvas particles (leaf, spark, drop, dust, soil, smoke, floating text);
  squash-and-stretch on planted, built and tapped objects; DOM icons that fly in an arc to the
  coin pill, avatar or barn and bump it; confetti for level-ups and land.

## Visual design

- **Palette:** leaf greens, sunflower yellow, terracotta roofs and cream paper. The ink is a
  warm brown, never black.
- **Type:** Baloo 2 (rounded, with full Vietnamese support), falling back to Nunito and system
  rounded fonts.
- **Components:**
  - Glass pills and panels: cream at 86% opacity with backdrop blur, a white rim and a soft
    brown shadow.
  - Chunky candy buttons: a gradient, a top shine and a 4 px base that compresses when pressed.
  - Panels have a coloured header band that matches their purpose: wood for orders and the
    barn, sun for the shop and rewards, sky for settings.
- **Phones:**
  - Panels become bottom sheets, and the side buttons drop their labels.
  - The weather pill shows only its icon, and the dock keeps all six tools.
  - A workshop with more than three slots gets the `many` row: tighter gaps and smaller icons,
    so five slots still fit side by side in a bottom sheet.
  - Swiping a tool across plots works with one thumb.

## The field is not a quilt

The ground used to be a checkerboard: four greens cycling tile by tile, and the same highlight
stamped in the middle of every one. Read at a distance it looked like fabric, not land.

- A slow value noise (`patch` in `art.js`) runs over the tile grid, smooth across four or five
  tiles. Two fields are sampled: a lush one and a drier one at a coarser scale.
- The tile's own green is drifted towards pale straw where the first field is high and towards a
  deep leaf green where the second is, so patches of the farm read as sunburnt or lush.
- The highlight no longer sits in the centre of each tile. It wanders with the noise and changes
  both its radius and its strength, which breaks the stamped-tile rhythm.
- The frame closes with a multiply vignette, warm green rather than grey and deeper at night, so
  the farm sits in a picture instead of running off the edges of the screen.

`mix()` returns hex now, so one mix can be fed straight into the next.

## The harvest

Picking a ripe plot is the thing the player does most, so it carries the most weight.

- A ring of light opens on the ground, flattened to the isometric grid, with a short pool of
  light inside it. The plot answers back instead of only the crop moving.
- The crop leaves the ground fast and slows at the top, like something thrown, and the shadow it
  left shrinks as it climbs.
- Harvests within 1.4 s of each other count as one run: the sound climbs a semitone a pick, the
  ring opens wider, more leaves fly, and the `+n` grows.
- From the third pick a word comes up high over the field — *Ngon!*, *Tay thoăn thoắt!*,
  *Bội thu!*, *Cả cánh đồng!* — placed well above the plots so it never sits on the numbers.
- Reduced motion keeps all of it, shorter and with a third of the particles.

## The level-up card

Levelling is the one card the game asks the player to stop and look at, so it arrives instead of
appearing.

- The new level stamps down from twice its size and settles, and the rays behind it flare open
  once before falling back to their slow turn.
- The number rolls from the level before it, so a double level-up is visible as a double.
- The coin bonus is its own line with a coin icon and counts up to the amount paid.
- Newly unlocked crops, pens, workshops and features rise in one after another, left to right,
  90 ms apart.
- Reduced motion keeps the card and the final numbers, and drops every animation.
