// A simple farmer that plays through the real rules in simulated time: it clears weeds and
// pests, harvests, feeds, crafts what orders need, delivers, sells surplus, plants, waters,
// builds what it unlocks and expands. It proves the economy carries a player up the levels.

import { CROP, CROPS, FACTORIES, ITEMS, PEN, PENS, RECIPE } from "../../src/core/data.js";
import * as F from "../../src/core/farm.js";

const ages = new WeakMap();
const KEEP = { lua: 6, "rau-muong": 4, ngo: 6, "bot-gao": 2, trung: 2, mia: 4, duong: 2, cam: 3 };

export function needsOf(state) {
  const need = {};
  const want = (id, n) => {
    need[id] = (need[id] ?? 0) + n;
    const r = RECIPE.get(id);
    if (r) for (const [i, k] of r.needs) want(i, k * n);
    const pen = PENS.find((p) => p.product === id);
    if (pen) want(pen.feed[0], pen.feed[1]);
  };
  for (const o of state.orders) if (o.items) for (const [id, n] of o.items) want(id, n);
  return need;
}

export function botTurn(state, log = null) {
  const act = (name, r) => {
    if (r.ok && log) log.push(name);
    return r;
  };
  for (const o of [...state.objects]) {
    if (o.kind === "weed") act("weed", F.clearWeed(state, o.id));
    if (o.kind === "plot" && o.crop?.pest) act("pest", F.clearPest(state, o.id));
    if (o.kind === "plot" && F.isRipe(o.crop)) act("harvest", F.harvest(state, o.id));
    if (o.kind === "pen" && o.ready) act("collect", F.collect(state, o.id));
    if (o.kind === "factory" && o.done.length) act("collect", F.collect(state, o.id));
  }
  for (const o of state.orders) if (o.items && F.canDeliver(state, o)) act("deliver", F.deliver(state, o.id));
  const need = needsOf(state);
  // Old orders the farm is far from filling are turned down.
  for (const o of state.orders) {
    if (!o.items) continue;
    ages.set(o, (ages.get(o) ?? 0) + 1);
    if (ages.get(o) > 240) act("skip", F.skipOrder(state, o.id));
  }
  for (const o of state.objects) {
    if (o.kind === "pen" && o.timer == null && !o.ready) act("feed", F.feed(state, o.id));
    if (o.kind === "factory") {
      const def = FACTORIES.find((f) => f.id === o.type);
      for (const rid of def.recipes) {
        if ((need[rid] ?? 0) > F.have(state, rid) + o.queue.filter((q) => q.recipe === rid).length) act("craft", F.craft(state, o.id, rid));
      }
    }
  }
  // Sell what nobody needs.
  for (const [id, n] of Object.entries(state.inv)) {
    const spare = n - (need[id] ?? 0) - (KEEP[id] ?? 0);
    if (spare > 0 && id !== "phan-bon") act("sell", F.sell(state, id, spare));
  }
  // Plant: wanted crops first, else the best XP per minute.
  const open = CROPS.filter((c) => c.level <= state.level);
  const growing = {};
  for (const o of state.objects) if (o.kind === "plot" && o.crop) growing[o.crop.id] = (growing[o.crop.id] ?? 0) + CROP.get(o.crop.id).yield;
  for (const o of state.objects) {
    if (o.kind !== "plot" || o.crop) continue;
    const wanted = open.filter((c) => (need[c.id] ?? 0) + (KEEP[c.id] ?? 0) > F.have(state, c.id) + (growing[c.id] ?? 0));
    const best = (wanted.length ? wanted : open).filter((c) => c.seed <= state.coins).sort((a, b) => b.xp / b.time - a.xp / a.time)[0];
    if (best && act("plant", F.plant(state, o.id, best.id)).ok) growing[best.id] = (growing[best.id] ?? 0) + best.yield;
  }
  for (const o of state.objects) {
    if (o.kind === "plot" && o.crop && !F.isRipe(o.crop)) {
      if (!o.crop.watered) act("water", F.water(state, o.id));
      if (!o.crop.fert && F.have(state, "phan-bon") > 0) act("fert", F.fertilise(state, o.id));
    }
  }
  // Build what has unlocked.
  for (const def of [...PENS, ...FACTORIES]) {
    const kind = PEN.has(def.id) ? "pen" : "factory";
    if (def.level <= state.level && !F.countKind(state, kind, def.id) && state.coins >= def.cost + 20) {
      const spot = F.findFreeSpot(state, 2);
      if (spot) act("build", F.build(state, def.id, spot.x, spot.y));
    }
  }
  for (const o of state.objects) {
    if (o.kind === "pen" && state.coins > PEN.get(o.type).animal.cost + 60) act("animal", F.buyAnimal(state, o.id));
  }
  while (F.countKind(state, "plot") < F.maxPlots(state.level) && state.coins >= F.tillCost(state) + 30) {
    const spot = F.findFreeSpot(state, 1, { x: 6, y: 9 });
    if (!spot || !act("till", F.till(state, spot.x, spot.y)).ok) break;
  }
  const cost = F.expandCost(state);
  if (state.level >= cost.level && state.coins > cost.coins + 150) {
    for (let p = 0; p < state.parcels.length; p++) if (!state.parcels[p] && F.expand(state, p).ok) break;
  }
  F.checkAchievements(state);
}

/** Play for `hours` of simulated time, a turn every `every` ms. */
export function playFor(state, hours, every = 5000, log = null) {
  const end = state.time + hours * 3600e3;
  while (state.time < end) {
    botTurn(state, log);
    F.advance(state, every);
  }
  return state;
}

export { ITEMS };
