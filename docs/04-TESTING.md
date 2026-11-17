# 04 · Testing

`npm test` runs `node --test`: 49 tests in about 8 seconds, no dependencies.

| Suite | What it proves |
|-------|----------------|
| `growth.test.js` | Each crop ripens on its exact time and passes stages 0–4. Water and fertiliser each add exactly 25%. Water once per crop. Harvest yield (+1 fertilised) and XP. No harvest when unripe. A pest freezes growth until caught. Pest rate about 12%, and under 5% next to a scarecrow (4,000 plantings). Rain waters crops. Planting needs coins and the unlock. Tilling costs rise and stop at the plot limit. |
| `production.test.js` | Every pen produces animals × amount after its time, with the output fixed at feeding. Capacity and one-of-each-kind limits. Collect before feeding again. Workshop queues: order, carried-over time, slot limit, collected XP. Only own recipes, all inputs, unlocked. Every recipe is worth more than its inputs. |
| `economy.test.js` | On 30 random farms at every level, orders only need producible items, never repeat an item and pay more than the market. Delivering and skipping refill on time. Order slots grow with level. The shop never buys back for more than it sells. With the clock stopped, 6,000 random actions stop gaining worth. The XP curve rises and unlocks come in order. Level-up pay. Land rules. The daily streak (including over New Year). Achievements pay once. |
| `time.test.js` | Offline catch-up capped at 8 h. A backwards clock changes nothing. One jump equals many steps byte for byte. The same seed and actions replay exactly. Weather is stable per slot and rains about 20% of the time. Weeds cap at 5 on owned free grass with no overlaps. Time left accounts for watering. |
| `save.test.js` | A played farm round-trips exactly. The demo farm is a valid save. Junk gives null. A tampered save is repaired: coins clamped, level from XP, name cleaned, unknown items and objects dropped, overlaps and off-farm objects removed, pens and crops clamped, orders cleaned, ids kept unique. Duplicate buildings are dropped. |
| `bot.test.js` | The bot (`tests/support/bot.js`) climbs to level 8 within 3 h on 4 seeds, using every system. It stays under level 10 for its first hour. After 4 h the farm is consistent: no negative stock, no overlaps, everything on owned land, plot and order limits held, unique ids. |
| `ui.test.js` | All item, tool and HUD icons and all faces are well-formed SVG. The title SVG has unique ids and resolving references. The day/night light stays in range. Text helpers work. The farm name only reaches markup through `esc()`. |

## Browser check

The game was checked with headless Chrome over the DevTools protocol (Node's built-in
WebSocket), at 1280 × 800 and at 390 × 844 with touch emulation:

- **Fresh game:**
  - Clicking the two ripe plots harvests them, and 4 rau muống reach the barn.
  - The seed tool plants all 6 plots, and the water tool waters all 6.
  - `__farm.skip(2.5)` ripens them, and the hand tool harvests them.
- **Panels:**
  - Orders, the shop (all tabs), the barn and level-up all render.
  - The bakery and buffalo-shed panels open on tap.
  - Tapping the chicken coop collects 4 eggs.
  - Buying a lantern shows the placement ghost, and Đặt places it.
- **Every view:** day, golden hour, night and rain all render. There are no console errors and
  no horizontal scroll at either size.
