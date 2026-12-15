// The farm's rules. Every function takes the state and changes it in place; actions return
// { ok, reason } (reason is a Vietnamese message the screen can show) plus what was gained,
// so the UI can fly coins and XP to the HUD. Time is milliseconds from an injectable clock:
// nothing here reads Date.now().

import {
  ACHIEVEMENTS, CROP, CROPS, DECO, DECOR, FACTORIES, FACTORY, FACTORY_SLOT_BONUS, ITEMS, NPCS, PEN, PENS,
  QUICK_LEVEL, RECIPE, WATER_ALL_LEVEL, sizeOf,
} from "./data.js";
import { hash01, pick, rand } from "./rng.js";
import { cleanName } from "./text.js";

export const MAP = 16; // tiles per side
export const PARCEL = 4; // tiles per side of one parcel of land
export const PARCELS = MAP / PARCEL;
export const OFFLINE_CAP = 8 * 3600e3; // growth while away is capped at 8 hours
export const WEATHER_SLOT = 180e3; // the weather can change every 3 minutes
export const MAX_LEVEL = 20;
export const MAX_WEEDS = 5;
export const PEST_CHANCE = 0.12;
export const PEST_CHANCE_SCARED = 0.03; // a scarecrow within 2 tiles keeps most pests away
export const WATER_BOOST = 0.25;
export const FERT_BOOST = 0.25;
export const START_PARCELS = [5, 6, 9, 10];
export const STACK_MAX = 99999; // the barn holds at most this many of one item (a save holds no more)

// ------------------------------------------------------------------------------ levels

/** Total XP needed to reach a level. */
export function xpToReach(level) {
  return level <= 1 ? 0 : Math.round(40 * (level - 1) ** 2.1);
}

export function levelProgress(state) {
  if (state.level >= MAX_LEVEL) return 1;
  const a = xpToReach(state.level);
  const b = xpToReach(state.level + 1);
  return Math.max(0, Math.min(1, (state.xp - a) / (b - a)));
}

export function maxPlots(level) {
  return Math.min(40, 6 + 2 * (level - 1));
}

export function tillCost(state) {
  return 10 + 2 * countKind(state, "plot");
}

export function orderSlots(level) {
  return level >= 8 ? 5 : level >= 4 ? 4 : 3;
}

/**
 * How many items a workshop can hold in its queue. Derived, never stored: `craft()` and the
 * workshop panel both read this, so the rule and the screen can never disagree.
 */
export function factorySlots(state, shop) {
  // Takes a workshop on the farm, its definition, or its type id.
  const def = FACTORY.get(typeof shop === "string" ? shop : shop?.type ?? shop?.id) ?? (shop?.slots != null ? shop : null);
  if (!def) return 0;
  return def.slots + (state.level >= QUICK_LEVEL ? FACTORY_SLOT_BONUS : 0);
}

export function expandCost(state) {
  const n = state.parcels.filter(Boolean).length;
  return { coins: Math.round((120 * 1.5 ** (n - 4)) / 10) * 10, level: Math.min(MAX_LEVEL, 2 + (n - 4)) };
}

// ------------------------------------------------------------------------------ weather

/** "sun", "cloud" or "rain" for a moment; stable for a seed, changes every 3 minutes. */
export function weatherAt(seed, time) {
  const h = hash01(seed, Math.floor(time / WEATHER_SLOT));
  return h < 0.2 ? "rain" : h < 0.45 ? "cloud" : "sun";
}

// ------------------------------------------------------------------------------ new game

export function newGame({ seed = 1, now = 0, name = "" } = {}) {
  const state = {
    v: 1,
    seed: seed >>> 0,
    rng: (seed ^ 0x5bd1e995) >>> 0,
    name: cleanName(name),
    coins: 60,
    xp: 0,
    level: 1,
    time: now,
    created: now,
    inv: { "phan-bon": 1 },
    objects: [],
    parcels: Array.from({ length: PARCELS * PARCELS }, (_, i) => START_PARCELS.includes(i)),
    orders: [],
    nextId: 1,
    weedTimer: 200e3,
    stats: { harvested: 0, crafted: 0, orders: 0, pests: 0, weeds: 0, products: 0, earned: 0, decor: 0, expanded: 0, planted: 0 },
    achievements: {},
    daily: { last: null, streak: 0 },
  };
  add(state, { kind: "house", type: "nha", x: 9, y: 4 });
  add(state, { kind: "decor", type: "cay-dua", x: 4, y: 4 });
  add(state, { kind: "decor", type: "cay-dua", x: 11, y: 11 });
  add(state, { kind: "decor", type: "dong-rom", x: 8, y: 4 });
  for (const [x, y] of [[5, 7], [6, 7], [7, 7], [5, 8], [6, 8], [7, 8]]) add(state, { kind: "plot", x, y, crop: null });
  // Two plots are ready to pick and one is half grown, so the first minute has something to do.
  const plots = state.objects.filter((o) => o.kind === "plot");
  plots[0].crop = sprout("rau-muong", 1);
  plots[1].crop = sprout("rau-muong", 1);
  plots[3].crop = sprout("lua", 0.5);
  refillOrders(state);
  return state;
}

function sprout(id, done) {
  return { id, progress: CROP.get(id).time * 1000 * done, watered: false, fert: false, pestAt: null, pest: false };
}

function add(state, obj) {
  const o = { id: state.nextId++, ...obj };
  if (o.kind === "factory") Object.assign(o, { queue: o.queue ?? [], done: o.done ?? [] });
  if (o.kind === "pen") Object.assign(o, { animals: o.animals ?? 1, timer: null, fed: 0, ready: 0 });
  state.objects.push(o);
  return o;
}

// ------------------------------------------------------------------------------ map

export function isUnlocked(state, x, y) {
  if (x < 0 || y < 0 || x >= MAP || y >= MAP) return false;
  return state.parcels[Math.floor(y / PARCEL) * PARCELS + Math.floor(x / PARCEL)];
}

/** Map of "x,y" → object for every tile something stands on. */
export function occupancy(state) {
  const map = new Map();
  for (const o of state.objects) {
    const s = sizeOf(o);
    for (let dy = 0; dy < s; dy++) for (let dx = 0; dx < s; dx++) map.set(`${o.x + dx},${o.y + dy}`, o);
  }
  return map;
}

export function objectAt(state, x, y) {
  return occupancy(state).get(`${x},${y}`) ?? null;
}

/** Can something of this size stand with its back corner at (x, y)? `ignore` is an object being moved. */
export function canPlace(state, x, y, size, ignore = null, occ = occupancy(state)) {
  for (let dy = 0; dy < size; dy++) {
    for (let dx = 0; dx < size; dx++) {
      if (!isUnlocked(state, x + dx, y + dy)) return false;
      const o = occ.get(`${x + dx},${y + dy}`);
      if (o && o !== ignore) return false;
    }
  }
  return true;
}

export function findFreeSpot(state, size, near = { x: 8, y: 8 }) {
  let best = null;
  const occ = occupancy(state);
  for (let y = 0; y < MAP; y++) {
    for (let x = 0; x < MAP; x++) {
      if (!canPlace(state, x, y, size, null, occ)) continue;
      const d = Math.abs(x - near.x) + Math.abs(y - near.y);
      if (!best || d < best.d) best = { x, y, d };
    }
  }
  return best && { x: best.x, y: best.y };
}

export function countKind(state, kind, type) {
  return state.objects.filter((o) => o.kind === kind && (type == null || o.type === type)).length;
}

function byId(state, id) {
  return state.objects.find((o) => o.id === id) ?? null;
}

// ------------------------------------------------------------------------------ time

/**
 * Let `ms` milliseconds pass. Crops grow (faster when watered or fertilised), pests appear and
 * stop growth, rain waters every crop, workshops and pens finish, weeds sprout and new orders
 * arrive. Steps never cross a weather change, so rain lands at the right moment.
 */
export function advance(state, ms) {
  const events = { ripe: 0, pests: 0, crafted: 0, products: 0, weeds: 0, orders: 0, rained: false };
  let left = Math.max(0, ms);
  while (left > 0) {
    // Steps end exactly on every change (weather, a weed, a new customer), so the farm comes
    // out the same however the time is cut up.
    const toSlot = WEATHER_SLOT - (state.time % WEATHER_SLOT);
    let dt = Math.min(left, toSlot, 30e3, Math.max(1, state.weedTimer));
    for (const o of state.orders) if (o.waitUntil != null && o.waitUntil > state.time) dt = Math.min(dt, o.waitUntil - state.time);
    step(state, dt, events);
    state.time += dt;
    left -= dt;
  }
  return events;
}

function step(state, dt, events) {
  const raining = weatherAt(state.seed, state.time) === "rain";
  if (raining) events.rained = true;
  for (const o of state.objects) {
    if (o.kind === "plot" && o.crop) {
      const c = o.crop;
      const total = CROP.get(c.id).time * 1000;
      if (c.progress >= total) continue;
      if (raining) c.watered = true;
      if (c.pest) continue;
      let p = c.progress + dt * growthRate(c);
      if (c.pestAt != null && p >= c.pestAt * total) {
        p = c.pestAt * total;
        c.pest = true;
        c.pestAt = null;
        events.pests++;
      }
      c.progress = Math.min(total, p);
      if (c.progress >= total) events.ripe++;
    } else if (o.kind === "factory") {
      let d = dt;
      while (d > 0 && o.queue.length) {
        const head = o.queue[0];
        head.left -= d;
        if (head.left <= 0) {
          d = -head.left;
          o.done.push(head.recipe);
          o.queue.shift();
          events.crafted++;
        } else d = 0;
      }
    } else if (o.kind === "pen" && o.timer != null) {
      o.timer -= dt;
      if (o.timer <= 0) {
        o.ready += o.fed * PEN.get(o.type).amount;
        o.timer = null;
        o.fed = 0;
        events.products++;
      }
    }
  }
  state.weedTimer -= dt;
  if (state.weedTimer <= 0) {
    state.weedTimer += Math.round(300e3 + rand(state) * 240e3);
    if (spawnWeed(state)) events.weeds++;
  }
  for (let i = 0; i < state.orders.length; i++) {
    const slot = state.orders[i];
    if (slot.waitUntil != null && state.time + dt >= slot.waitUntil) {
      state.orders[i] = generateOrder(state);
      events.orders++;
    }
  }
}

export function growthRate(crop) {
  return 1 + (crop.watered ? WATER_BOOST : 0) + (crop.fert ? FERT_BOOST : 0);
}

/** 0 seed, 1 sprout, 2 young, 3 almost, 4 ripe. */
export function stageOf(crop) {
  const total = CROP.get(crop.id).time * 1000;
  if (crop.progress >= total) return 4;
  return Math.min(3, Math.floor((crop.progress / total) * 4));
}

export function isRipe(crop) {
  return !!crop && crop.progress >= CROP.get(crop.id).time * 1000;
}

/** Real time left until ripe at the current rate (ignoring pests and rain to come). */
export function timeLeft(crop) {
  const total = CROP.get(crop.id).time * 1000;
  return Math.max(0, (total - crop.progress) / growthRate(crop));
}

/**
 * Coming back after a while: let the time pass, but never more than OFFLINE_CAP.
 * Returns what happened, for the "welcome back" card.
 */
export function catchUp(state, now) {
  const away = Math.max(0, now - state.time);
  const dt = Math.min(away, OFFLINE_CAP);
  const events = advance(state, dt);
  state.time = Math.max(state.time, now);
  return { away, simulated: dt, capped: away > OFFLINE_CAP, ...events };
}

function spawnWeed(state) {
  if (countKind(state, "weed") >= MAX_WEEDS) return false;
  const occ = occupancy(state);
  const free = [];
  for (let y = 0; y < MAP; y++) for (let x = 0; x < MAP; x++) if (isUnlocked(state, x, y) && !occ.has(`${x},${y}`)) free.push([x, y]);
  if (!free.length) return false;
  const [x, y] = pick(state, free);
  add(state, { kind: "weed", type: rand(state) < 0.5 ? "co" : "da", x, y });
  return true;
}

// ------------------------------------------------------------------------------ rewards

function gain(state, { coins = 0, xp = 0 }) {
  state.coins += coins;
  if (coins > 0) state.stats.earned += coins;
  const levels = addXp(state, xp);
  return { coins, xp, levels };
}

/** Add XP and level up as often as it allows. Each new level pays 20 xu × level. */
export function addXp(state, xp) {
  state.xp += xp;
  const levels = [];
  while (state.level < MAX_LEVEL && state.xp >= xpToReach(state.level + 1)) {
    state.level++;
    state.coins += 20 * state.level;
    levels.push(state.level);
  }
  if (levels.length) refillOrders(state);
  return levels;
}

function give(state, item, n) {
  state.inv[item] = (state.inv[item] ?? 0) + n;
}

export function have(state, item) {
  return state.inv[item] ?? 0;
}

function take(state, needs, times = 1) {
  if (!needs.every(([id, n]) => have(state, id) >= n * times)) return false;
  for (const [id, n] of needs) state.inv[id] -= n * times;
  return true;
}

const fail = (reason) => ({ ok: false, reason });

// ------------------------------------------------------------------------------ fields

export function till(state, x, y) {
  if (!isUnlocked(state, x, y)) return fail("Đất này chưa khai hoang.");
  if (!canPlace(state, x, y, 1)) return fail("Chỗ này đã có đồ rồi.");
  if (countKind(state, "plot") >= maxPlots(state.level)) return fail(`Cấp ${state.level} chỉ có tối đa ${maxPlots(state.level)} luống. Lên cấp để thêm!`);
  const cost = tillCost(state);
  if (state.coins < cost) return fail(`Cần ${cost} xu để cuốc đất.`);
  state.coins -= cost;
  const plot = add(state, { kind: "plot", x, y, crop: null });
  return { ok: true, id: plot.id, coins: -cost, ...gain(state, { xp: 1 }) };
}

export function plant(state, id, cropId) {
  const plot = byId(state, id);
  const crop = CROP.get(cropId);
  if (!plot || plot.kind !== "plot") return fail("Hãy chọn một luống đất.");
  if (!crop) return fail("Không có hạt giống này.");
  if (plot.crop) return fail("Luống này đang có cây.");
  if (crop.level > state.level) return fail(`${crop.name} mở khóa ở cấp ${crop.level}.`);
  if (state.coins < crop.seed) return fail(`Cần ${crop.seed} xu mua hạt ${crop.name}.`);
  state.coins -= crop.seed;
  const scared = state.objects.some((o) => o.kind === "decor" && DECO.get(o.type)?.scare && Math.max(Math.abs(o.x - plot.x), Math.abs(o.y - plot.y)) <= 2);
  const roll = rand(state);
  const at = 0.3 + rand(state) * 0.5;
  plot.crop = { id: cropId, progress: 0, watered: false, fert: false, pestAt: roll < (scared ? PEST_CHANCE_SCARED : PEST_CHANCE) ? at : null, pest: false };
  state.stats.planted++;
  return { ok: true, coins: -crop.seed, xp: 0 };
}

export function water(state, id) {
  const plot = byId(state, id);
  if (!plot?.crop) return fail("Luống trống, chưa cần tưới.");
  if (isRipe(plot.crop)) return fail("Cây đã chín, thu hoạch thôi!");
  if (plot.crop.watered) return fail("Đất còn ẩm, chưa cần tưới thêm.");
  plot.crop.watered = true;
  return { ok: true, coins: 0, xp: 0 };
}

export function hasWaterAll(state) {
  return state.level >= WATER_ALL_LEVEL;
}

/** Every plot that water() would accept right now: planted, not ripe, not already damp. */
export function thirstyPlots(state) {
  return state.objects.filter((o) => o.kind === "plot" && o.crop && !isRipe(o.crop) && !o.crop.watered);
}

/**
 * Water the whole farm in one action (level 10 and up). Each plot goes through the ordinary
 * `water()`, so the rule for what counts as thirsty lives in one place. Watering is free, so
 * there is nothing to run out of: every thirsty plot is watered. `ids` is in farm order so the
 * screen can stagger its splashes into a sweep.
 */
export function waterAll(state) {
  if (!hasWaterAll(state)) return fail(`Tưới cả vườn mở khóa ở cấp ${WATER_ALL_LEVEL}.`);
  const thirsty = thirstyPlots(state);
  if (!thirsty.length) {
    const planted = state.objects.some((o) => o.kind === "plot" && o.crop && !isRipe(o.crop));
    return fail(planted ? "Cả vườn đã đủ nước rồi." : "Chưa có cây nào cần tưới.");
  }
  const ids = [];
  for (const p of thirsty) if (water(state, p.id).ok) ids.push(p.id);
  return { ok: true, count: ids.length, ids, coins: 0, xp: 0 };
}

export function fertilise(state, id) {
  const plot = byId(state, id);
  if (!plot?.crop) return fail("Gieo hạt trước rồi hãy bón phân.");
  if (isRipe(plot.crop)) return fail("Cây đã chín, thu hoạch thôi!");
  if (plot.crop.fert) return fail("Luống này đã bón phân rồi.");
  if (have(state, "phan-bon") < 1) return fail("Hết phân bón. Mua ở cửa hàng hoặc nuôi trâu nhé.");
  state.inv["phan-bon"]--;
  plot.crop.fert = true;
  return { ok: true, ...gain(state, { xp: 1 }) };
}

/** A fertilised crop gives one more. */
export function harvest(state, id) {
  const plot = byId(state, id);
  if (!plot?.crop) return fail("Luống trống.");
  if (!isRipe(plot.crop)) return fail("Cây chưa chín.");
  const crop = CROP.get(plot.crop.id);
  const n = crop.yield + (plot.crop.fert ? 1 : 0);
  give(state, crop.id, n);
  plot.crop = null;
  state.stats.harvested++;
  return { ok: true, item: crop.id, n, ...gain(state, { xp: crop.xp }) };
}

export function clearPest(state, id) {
  const plot = byId(state, id);
  if (!plot?.crop?.pest) return fail("Không có sâu ở đây.");
  plot.crop.pest = false;
  state.stats.pests++;
  return { ok: true, ...gain(state, { coins: 2, xp: 2 }) };
}

export function clearWeed(state, id) {
  const weed = byId(state, id);
  if (!weed || weed.kind !== "weed") return fail("Không có cỏ dại ở đây.");
  state.objects = state.objects.filter((o) => o !== weed);
  state.stats.weeds++;
  return { ok: true, ...gain(state, { coins: 3, xp: 1 }) };
}

/** Remove an empty plot (gives nothing back). */
export function removePlot(state, id) {
  const plot = byId(state, id);
  if (!plot || plot.kind !== "plot") return fail("Không phải luống đất.");
  if (plot.crop) return fail("Thu hoạch trước khi san luống.");
  state.objects = state.objects.filter((o) => o !== plot);
  return { ok: true };
}

// ------------------------------------------------------------------------------ building

/** Buy and place a pen, workshop or decoration with its back corner at (x, y). */
export function build(state, type, x, y) {
  const def = PEN.get(type) ?? FACTORY.get(type) ?? DECO.get(type);
  if (!def) return fail("Không có công trình này.");
  const kind = PEN.has(type) ? "pen" : FACTORY.has(type) ? "factory" : "decor";
  if (def.level > state.level) return fail(`${def.name} mở khóa ở cấp ${def.level}.`);
  if (kind !== "decor" && countKind(state, kind, type) >= 1) return fail(`Nông trại đã có ${def.name}.`);
  if (state.coins < def.cost) return fail(`Cần ${def.cost} xu.`);
  const size = kind === "decor" ? 1 : 2;
  if (!canPlace(state, x, y, size)) return fail("Không đặt được ở đây.");
  state.coins -= def.cost;
  const obj = add(state, { kind, type, x, y });
  if (kind === "decor") state.stats.decor++;
  return { ok: true, id: obj.id, coins: -def.cost, ...gain(state, { xp: kind === "decor" ? 1 : 5 }) };
}

export function move(state, id, x, y) {
  const obj = byId(state, id);
  if (!obj || obj.kind === "weed") return fail("Không di chuyển được.");
  if (!canPlace(state, x, y, sizeOf(obj), obj)) return fail("Không đặt được ở đây.");
  obj.x = x;
  obj.y = y;
  return { ok: true };
}

/** Decorations sell back for half their price. */
export function sellDecor(state, id) {
  const obj = byId(state, id);
  if (!obj || obj.kind !== "decor") return fail("Chỉ bán lại được đồ trang trí.");
  const back = Math.floor(DECO.get(obj.type).cost / 2);
  state.objects = state.objects.filter((o) => o !== obj);
  state.coins += back;
  return { ok: true, coins: back };
}

export function buyAnimal(state, id) {
  const pen = byId(state, id);
  if (!pen || pen.kind !== "pen") return fail("Hãy chọn chuồng.");
  const def = PEN.get(pen.type);
  if (pen.animals >= def.capacity) return fail(`${def.name} đã đủ ${def.capacity} con.`);
  if (state.coins < def.animal.cost) return fail(`Cần ${def.animal.cost} xu.`);
  state.coins -= def.animal.cost;
  pen.animals++;
  return { ok: true, coins: -def.animal.cost, ...gain(state, { xp: 2 }) };
}

/** Feed every animal in the pen at once; they all produce when the timer ends. */
export function feed(state, id) {
  const pen = byId(state, id);
  if (!pen || pen.kind !== "pen") return fail("Hãy chọn chuồng.");
  const def = PEN.get(pen.type);
  if (pen.timer != null) return fail("Các con đang no, chờ chút nhé.");
  if (pen.ready > 0) return fail("Thu sản phẩm trước đã.");
  const [food, per] = def.feed;
  if (!take(state, [[food, per]], pen.animals)) return fail(`Cần ${per * pen.animals} ${ITEMS.get(food).name} để cho ăn.`);
  pen.fed = pen.animals;
  pen.timer = def.time * 1000;
  return { ok: true, ...gain(state, { xp: 1 }) };
}

export function craft(state, id, recipeId) {
  const shop = byId(state, id);
  if (!shop || shop.kind !== "factory") return fail("Hãy chọn xưởng.");
  const def = FACTORY.get(shop.type);
  const r = RECIPE.get(recipeId);
  if (!r || !def.recipes.includes(recipeId)) return fail("Xưởng này không làm món đó.");
  if (r.level > state.level) return fail(`${r.name} mở khóa ở cấp ${r.level}.`);
  if (shop.queue.length >= factorySlots(state, def)) return fail("Hàng chờ đã đầy.");
  if (!take(state, r.needs)) return fail(`Thiếu nguyên liệu cho ${r.name}.`);
  shop.queue.push({ recipe: recipeId, left: r.time * 1000 });
  return { ok: true };
}

/** Collect what a pen or workshop has finished. */
export function collect(state, id) {
  const obj = byId(state, id);
  if (obj?.kind === "pen") {
    if (!obj.ready) return fail("Chưa có gì để thu.");
    const def = PEN.get(obj.type);
    const n = obj.ready;
    give(state, def.product, n);
    obj.ready = 0;
    state.stats.products += n;
    return { ok: true, items: [[def.product, n]], ...gain(state, { xp: def.xp * n }) };
  }
  if (obj?.kind === "factory") {
    if (!obj.done.length) return fail("Chưa có món nào xong.");
    const counts = {};
    let xp = 0;
    for (const r of obj.done) {
      counts[r] = (counts[r] ?? 0) + 1;
      xp += RECIPE.get(r).xp;
    }
    for (const [r, n] of Object.entries(counts)) give(state, r, n);
    state.stats.crafted += obj.done.length;
    obj.done = [];
    return { ok: true, items: Object.entries(counts), ...gain(state, { xp }) };
  }
  return fail("Chưa có gì để thu.");
}

// ------------------------------------------------------------- quick collect (from level 10)

export function hasQuickCollect(state) {
  return state.level >= QUICK_LEVEL;
}

/** What a plot, pen or workshop would give if it were collected this moment, or null. */
export function pendingItems(state, obj) {
  if (obj.kind === "plot") {
    if (!isRipe(obj.crop)) return null;
    const crop = CROP.get(obj.crop.id);
    return [[crop.id, crop.yield + (obj.crop.fert ? 1 : 0)]];
  }
  if (obj.kind === "pen") return obj.ready > 0 ? [[PEN.get(obj.type).product, obj.ready]] : null;
  if (obj.kind === "factory") {
    if (!obj.done.length) return null;
    const counts = new Map();
    for (const r of obj.done) counts.set(r, (counts.get(r) ?? 0) + 1);
    return [...counts];
  }
  return null;
}

/** Does the barn have room for these items without any stack passing STACK_MAX? */
export function fits(state, items) {
  return items.every(([id, n]) => have(state, id) + n <= STACK_MAX);
}

/**
 * Everything one quick collect would gather right now: every ripe crop, and every pen and
 * workshop with something waiting. `room` is false when the barn could not hold that lot.
 * The UI reads this to label the button and to switch it off when there is nothing to do.
 */
export function quickReady(state) {
  const out = [];
  for (const obj of state.objects) {
    const items = pendingItems(state, obj);
    if (items) out.push({ id: obj.id, kind: obj.kind, items, room: fits(state, items) });
  }
  return out;
}

/**
 * Gather the whole farm in one action (level 10 and up). It runs the ordinary `harvest()` and
 * `collect()` for each target, so yields, XP, coins, stats, order progress and achievements
 * come out exactly as a manual pass over the same farm.
 *
 * Partial collection: anything whose items would push a stack past STACK_MAX is left exactly
 * where it is — still ripe, still waiting — and counted in `left`. Nothing is ever destroyed.
 *
 * Returns a summary for the screen: how many plots and buildings were emptied, the totals
 * gained, and `picks` (one entry per plot or building, in farm order) so the UI can stagger
 * its effects into a sweep.
 */
export function quickCollect(state) {
  if (!hasQuickCollect(state)) return fail(`Gom nhanh mở khóa ở cấp ${QUICK_LEVEL}.`);
  const ready = quickReady(state);
  if (!ready.length) return fail("Chưa có gì để gom.");
  const picks = [];
  const totals = new Map();
  const levels = [];
  let plots = 0;
  let buildings = 0;
  let coins = 0;
  let xp = 0;
  let left = 0;
  for (const target of ready) {
    // Checked again here: every pick fills the barn a little more.
    if (!fits(state, target.items)) {
      left++;
      continue;
    }
    const r = target.kind === "plot" ? harvest(state, target.id) : collect(state, target.id);
    if (!r.ok) {
      left++;
      continue;
    }
    const items = r.items ?? [[r.item, r.n]];
    for (const [id, n] of items) totals.set(id, (totals.get(id) ?? 0) + n);
    if (target.kind === "plot") plots++;
    else buildings++;
    coins += r.coins ?? 0;
    xp += r.xp ?? 0;
    if (r.levels) levels.push(...r.levels);
    picks.push({ id: target.id, kind: target.kind, items });
  }
  if (!picks.length) return fail("Kho đã đầy — bán bớt hàng rồi gom tiếp nhé.");
  return { ok: true, plots, buildings, left, items: [...totals], picks, coins, xp, levels };
}

// ------------------------------------------------------------------------------ market

export function sell(state, item, n = 1) {
  const def = ITEMS.get(item);
  if (!def) return fail("Không có món này.");
  if (have(state, item) < n || n < 1) return fail("Không đủ hàng để bán.");
  state.inv[item] -= n;
  return { ok: true, ...gain(state, { coins: def.value * n }) };
}

export function buyItem(state, item, n = 1) {
  const def = ITEMS.get(item);
  if (!def?.buy) return fail("Cửa hàng không bán món này.");
  if (state.coins < def.buy * n) return fail(`Cần ${def.buy * n} xu.`);
  state.coins -= def.buy * n;
  give(state, item, n);
  return { ok: true, coins: -def.buy * n };
}

export function expand(state, parcel) {
  if (state.parcels[parcel] !== false) return fail("Mảnh đất này đã là của bạn.");
  const px = parcel % PARCELS;
  const py = Math.floor(parcel / PARCELS);
  const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
    const x = px + dx;
    const y = py + dy;
    return x >= 0 && y >= 0 && x < PARCELS && y < PARCELS && state.parcels[y * PARCELS + x];
  });
  if (!near) return fail("Chỉ mở được mảnh đất sát bên đất nhà.");
  const cost = expandCost(state);
  if (state.level < cost.level) return fail(`Cần đạt cấp ${cost.level} để khai hoang tiếp.`);
  if (state.coins < cost.coins) return fail(`Cần ${cost.coins} xu để khai hoang.`);
  state.coins -= cost.coins;
  state.parcels[parcel] = true;
  state.stats.expanded++;
  return { ok: true, coins: -cost.coins, ...gain(state, { xp: 10 }) };
}

// ------------------------------------------------------------------------------ orders

/** Everything the farm can make right now with what it owns and what it has unlocked. */
export function producible(state) {
  const items = new Set(CROPS.filter((c) => c.level <= state.level).map((c) => c.id));
  let grew = true;
  while (grew) {
    grew = false;
    for (const pen of PENS) {
      if (countKind(state, "pen", pen.id) && items.has(pen.feed[0]) && !items.has(pen.product)) {
        items.add(pen.product);
        grew = true;
      }
    }
    for (const f of FACTORIES) {
      if (!countKind(state, "factory", f.id)) continue;
      for (const rid of f.recipes) {
        const r = RECIPE.get(rid);
        if (r.level <= state.level && !items.has(rid) && r.needs.every(([id]) => items.has(id))) {
          items.add(rid);
          grew = true;
        }
      }
    }
  }
  return items;
}

/** A customer order the farm can fill with what it can make today. */
export function generateOrder(state) {
  const pool = [...producible(state)];
  const kinds = Math.min(pool.length, 1 + Math.floor(rand(state) * Math.min(3, 1 + Math.floor(state.level / 3))));
  // Prefer the newest things: weight by value so an order is not always rau muống.
  const chosen = [];
  while (chosen.length < kinds) {
    const left = pool.filter((id) => !chosen.includes(id));
    const total = left.reduce((s, id) => s + Math.sqrt(ITEMS.get(id).value), 0);
    let r = rand(state) * total;
    let id = left[left.length - 1];
    for (const c of left) {
      r -= Math.sqrt(ITEMS.get(c).value);
      if (r <= 0) {
        id = c;
        break;
      }
    }
    chosen.push(id);
  }
  const items = chosen.map((id) => {
    const v = ITEMS.get(id).value;
    const n = Math.max(1, Math.min(8, Math.round(((6 + state.level * 2) / v) * (0.6 + rand(state) * 0.6))));
    return [id, n];
  });
  const worth = items.reduce((s, [id, n]) => s + ITEMS.get(id).value * n, 0);
  const npc = pick(state, NPCS);
  return { id: state.nextId++, npc: npc.id, items, coins: Math.round(worth * 1.4) + 2 * state.level, xp: Math.max(2, Math.round(worth / 3)) };
}

export function refillOrders(state) {
  while (state.orders.length < orderSlots(state.level)) state.orders.push(generateOrder(state));
}

export function canDeliver(state, order) {
  return !!order.items && order.items.every(([id, n]) => have(state, id) >= n);
}

export function deliver(state, orderId) {
  const i = state.orders.findIndex((o) => o.id === orderId);
  const order = state.orders[i];
  if (!order?.items) return fail("Đơn hàng không còn.");
  if (!take(state, order.items)) return fail("Chưa đủ hàng cho đơn này.");
  state.orders[i] = { id: state.nextId++, waitUntil: state.time + 20e3 };
  state.stats.orders++;
  return { ok: true, ...gain(state, { coins: order.coins, xp: order.xp }) };
}

/** Turn an order down: a new customer comes after a minute. */
export function skipOrder(state, orderId) {
  const i = state.orders.findIndex((o) => o.id === orderId);
  if (i < 0 || !state.orders[i].items) return fail("Đơn hàng không còn.");
  state.orders[i] = { id: state.nextId++, waitUntil: state.time + 60e3 };
  return { ok: true };
}

// ------------------------------------------------------------------------------ daily & achievements

function dayBefore(date) {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d - 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

export function dailyReward(streak) {
  const s = Math.max(1, Math.min(7, streak));
  return { coins: 15 + 10 * s, fert: s >= 3 ? 2 : 1 };
}

export function canClaimDaily(state, today) {
  return state.daily.last !== today;
}

/** `today` is the player's local date as "YYYY-MM-DD". Coming back on consecutive days grows the streak (up to 7). */
export function claimDaily(state, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) return fail("Ngày không hợp lệ.");
  if (!canClaimDaily(state, today)) return fail("Hôm nay đã nhận quà rồi.");
  const streak = state.daily.last === dayBefore(today) ? state.daily.streak + 1 : 1;
  state.daily = { last: today, streak };
  const r = dailyReward(streak);
  give(state, "phan-bon", r.fert);
  return { ok: true, streak, fert: r.fert, ...gain(state, { coins: r.coins }) };
}

export function statValue(state, stat) {
  return stat === "level" ? state.level : state.stats[stat] ?? 0;
}

/** Award every achievement just reached; returns them (each already paid). */
export function checkAchievements(state) {
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (!state.achievements[a.id] && statValue(state, a.stat) >= a.goal) {
      state.achievements[a.id] = true;
      gain(state, { coins: a.reward });
      fresh.push(a);
    }
  }
  return fresh;
}

// ------------------------------------------------------------------------------ worth

/** Coins plus what everything in the barn would sell for. */
export function netWorth(state) {
  return state.coins + Object.entries(state.inv).reduce((s, [id, n]) => s + (ITEMS.get(id)?.value ?? 0) * n, 0);
}

export { DECOR, PENS, FACTORIES, CROPS, QUICK_LEVEL, WATER_ALL_LEVEL, FACTORY_SLOT_BONUS };
