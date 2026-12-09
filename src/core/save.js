// Saving and loading. A save is plain JSON. Loading never trusts it: every field is checked,
// numbers are clamped, unknown things are dropped, and anything broken beyond repair gives
// null so the game starts fresh instead of crashing.

import { ACHIEVEMENTS, CROP, DECO, FACTORY, ITEMS, NPCS, PEN, RECIPE, sizeOf } from "./data.js";
import { MAP, MAX_LEVEL, PARCELS, START_PARCELS, factorySlots, orderSlots, refillOrders, xpToReach } from "./farm.js";
import { cleanName } from "./text.js";

export const VERSION = 1;

export function serialize(state) {
  return JSON.stringify(state);
}

const num = (v, min = 0, max = Number.MAX_SAFE_INTEGER, d = min) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d);
const int = (v, min, max, d) => Math.round(num(v, min, max, d));
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);

/** Parse and repair a save. Returns a state or null. */
export function restore(raw) {
  let data;
  try {
    data = typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    return null;
  }
  if (!isObj(data) || data.v !== VERSION || !Array.isArray(data.objects)) return null;

  const s = {
    v: VERSION,
    seed: int(data.seed, 0, 0xffffffff, 1) >>> 0,
    rng: int(data.rng, 0, 0xffffffff, 1) >>> 0,
    name: cleanName(data.name),
    coins: int(data.coins, 0, 1e9, 0),
    xp: int(data.xp, 0, 1e9, 0),
    level: 1,
    time: num(data.time, 0, 8.64e15, 0),
    created: num(data.created, 0, 8.64e15, 0),
    inv: {},
    objects: [],
    parcels: [],
    orders: [],
    nextId: 1,
    weedTimer: num(data.weedTimer, 0, 600e3, 300e3),
    stats: {},
    achievements: {},
    daily: { last: null, streak: 0 },
  };
  // The level always matches the XP, whatever the save says.
  while (s.level < MAX_LEVEL && s.xp >= xpToReach(s.level + 1)) s.level++;

  if (isObj(data.inv)) {
    for (const [id, n] of Object.entries(data.inv)) if (ITEMS.has(id)) s.inv[id] = int(n, 0, 99999, 0);
  }
  const parcels = Array.isArray(data.parcels) && data.parcels.length === PARCELS * PARCELS ? data.parcels.map((p) => p === true) : null;
  s.parcels = parcels && parcels.some(Boolean) ? parcels : Array.from({ length: PARCELS * PARCELS }, (_, i) => START_PARCELS.includes(i));

  const taken = new Set();
  const unlocked = (x, y) => x >= 0 && y >= 0 && x < MAP && y < MAP && s.parcels[Math.floor(y / 4) * PARCELS + Math.floor(x / 4)];
  let maxId = 0;
  for (const o of data.objects) {
    // The level is already settled above, so a queue is clamped to the slots that level allows.
    const obj = cleanObject(o, s.level);
    if (!obj) continue;
    const size = sizeOf(obj);
    const tiles = [];
    for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) tiles.push(`${obj.x + dx},${obj.y + dy}`);
    if (tiles.some((t) => taken.has(t)) || tiles.some((t) => !unlocked(...t.split(",").map(Number)))) continue;
    if (s.objects.some((x) => x.id === obj.id)) continue;
    if (obj.kind !== "decor" && obj.kind !== "plot" && obj.kind !== "weed" && s.objects.some((x) => x.kind === obj.kind && x.type === obj.type)) continue;
    tiles.forEach((t) => taken.add(t));
    s.objects.push(obj);
    maxId = Math.max(maxId, obj.id);
  }

  if (Array.isArray(data.orders)) {
    for (const o of data.orders.slice(0, orderSlots(s.level))) {
      const order = cleanOrder(o);
      if (order) {
        s.orders.push(order);
        maxId = Math.max(maxId, order.id);
      }
    }
  }
  s.nextId = Math.max(int(data.nextId, 1, 1e9, 1), maxId + 1);

  for (const key of ["harvested", "crafted", "orders", "pests", "weeds", "products", "earned", "decor", "expanded", "planted"]) {
    s.stats[key] = int(data.stats?.[key], 0, 1e9, 0);
  }
  if (isObj(data.achievements)) {
    for (const a of ACHIEVEMENTS) if (data.achievements[a.id] === true) s.achievements[a.id] = true;
  }
  if (isObj(data.daily) && typeof data.daily.last === "string" && /^\d{4}-\d{2}-\d{2}$/.test(data.daily.last)) {
    s.daily = { last: data.daily.last, streak: int(data.daily.streak, 1, 7, 1) };
  }
  refillOrders(s);
  return s;
}

function cleanObject(o, level) {
  if (!isObj(o)) return null;
  const id = int(o.id, 1, 1e9, 0);
  const x = int(o.x, 0, MAP - 1, -1);
  const y = int(o.y, 0, MAP - 1, -1);
  if (!id || x !== o.x || y !== o.y) return null;
  const base = { id, kind: o.kind, x, y };
  switch (o.kind) {
    case "house":
      return { ...base, type: "nha" };
    case "weed":
      return { ...base, type: o.type === "da" ? "da" : "co" };
    case "decor":
      return DECO.has(o.type) ? { ...base, type: o.type } : null;
    case "plot": {
      const c = o.crop;
      if (!isObj(c) || !CROP.has(c.id)) return { ...base, crop: null };
      const total = CROP.get(c.id).time * 1000;
      return {
        ...base,
        crop: {
          id: c.id,
          progress: num(c.progress, 0, total, 0),
          watered: c.watered === true,
          fert: c.fert === true,
          pestAt: Number.isFinite(c.pestAt) && c.pestAt > 0 && c.pestAt < 1 ? c.pestAt : null,
          pest: c.pest === true,
        },
      };
    }
    case "pen": {
      const def = PEN.get(o.type);
      if (!def) return null;
      const timer = Number.isFinite(o.timer) ? num(o.timer, 0, def.time * 1000) : null;
      const animals = int(o.animals, 1, def.capacity, 1);
      return { ...base, type: o.type, animals, timer, fed: timer == null ? 0 : int(o.fed, 1, animals, animals), ready: int(o.ready, 0, 999, 0) };
    }
    case "factory": {
      const def = FACTORY.get(o.type);
      if (!def) return null;
      const queue = (Array.isArray(o.queue) ? o.queue : [])
        .filter((q) => isObj(q) && def.recipes.includes(q.recipe))
        .slice(0, factorySlots({ level }, def))
        .map((q) => ({ recipe: q.recipe, left: num(q.left, 0, RECIPE.get(q.recipe).time * 1000, 0) }));
      const done = (Array.isArray(o.done) ? o.done : []).filter((r) => def.recipes.includes(r)).slice(0, 99);
      return { ...base, type: o.type, queue, done };
    }
    default:
      return null;
  }
}

function cleanOrder(o) {
  if (!isObj(o)) return null;
  const id = int(o.id, 1, 1e9, 0);
  if (!id) return null;
  if (o.waitUntil != null) return Number.isFinite(o.waitUntil) ? { id, waitUntil: o.waitUntil } : null;
  if (!Array.isArray(o.items) || !o.items.length || o.items.length > 3) return null;
  const items = o.items.filter((it) => Array.isArray(it) && ITEMS.has(it[0])).map(([item, n]) => [item, int(n, 1, 99, 1)]);
  if (items.length !== o.items.length) return null;
  return {
    id,
    npc: NPCS.some((n) => n.id === o.npc) ? o.npc : NPCS[0].id,
    items,
    coins: int(o.coins, 1, 1e6, 1),
    xp: int(o.xp, 1, 1e6, 1),
  };
}
