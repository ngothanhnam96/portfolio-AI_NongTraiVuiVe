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
- **Workshops:** a queue of up to 3 items. Spare time carries over to the next item, and
  finished items wait to be collected.
- **Orders:**
  - `producible(state)` is the set of things the farm can make today: unlocked crops, plus
    products of owned pens whose food is producible, plus recipes of owned workshops whose
    inputs are producible.
  - Orders draw 1–3 items from that set, weighted toward valuable ones, with sizes scaled to
    the level. They pay 1.4 × market value + 2 × level.
  - A delivered order brings a new customer after 20 s; a skipped one after 60 s.
- **Levels:** `xpToReach(L) = 40 (L − 1)^2.1`. Each level pays 20 × level coins. Plots allowed
  = 6 + 2 (L − 1). Order slots go 3 → 4 at level 4 → 5 at level 8.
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
  - Swiping a tool across plots works with one thumb.
