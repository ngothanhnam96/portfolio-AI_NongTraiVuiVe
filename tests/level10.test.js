// Level 10: gathering the whole farm in one action, and a wider queue in every workshop.

import test from "node:test";
import assert from "node:assert/strict";
import { CROP, FACTORY, FACTORY_SLOT_BONUS, FEATURES, QUICK_LEVEL } from "../src/core/data.js";
import * as F from "../src/core/farm.js";
import { restore, serialize } from "../src/core/save.js";

function place(s, type) {
  const spot = F.findFreeSpot(s, 2);
  const r = F.build(s, type, spot.x, spot.y);
  assert.ok(r.ok, `${type}: ${r.reason}`);
  return s.objects.find((o) => o.id === r.id);
}

function ripen(s, x, y, cropId, fert = false) {
  const r = F.till(s, x, y);
  assert.ok(r.ok, r.reason);
  assert.ok(F.plant(s, r.id, cropId).ok);
  const plot = s.objects.find((o) => o.id === r.id);
  plot.crop.pestAt = null;
  plot.crop.fert = fert;
  plot.crop.progress = CROP.get(cropId).time * 1000;
  return plot;
}

/** A farm with four ripe plots, a full chicken coop and a mill with three finished items. */
function gatherFarm(level = QUICK_LEVEL, seed = 11) {
  const s = F.newGame({ seed, now: 0 });
  s.coins = 1e6;
  F.addXp(s, F.xpToReach(level));
  for (const o of s.objects) if (o.kind === "plot") o.crop = null; // start from a quiet farm
  assert.equal(s.level, level, "the setup did not change the level");
  ripen(s, 5, 10, "rau-muong");
  ripen(s, 6, 10, "lua", true);
  ripen(s, 7, 10, "ngo");
  ripen(s, 8, 10, "khoai-lang");
  const coop = place(s, "chuong-ga");
  coop.ready = 3;
  const mill = place(s, "coi-xay");
  mill.done = ["bot-gao", "bot-gao", "cam"];
  // Left alone by a quick collect: a plot still growing and a pen part way through its timer.
  const growing = ripen(s, 5, 11, "lua");
  growing.crop.progress = 1000;
  const duck = place(s, "ao-vit");
  duck.timer = 120e3;
  duck.fed = duck.animals;
  return s;
}

const clone = (s) => JSON.parse(JSON.stringify(s));

test("quick collect gathers exactly what a manual pass over the same farm would", () => {
  const quick = gatherFarm();
  const manual = clone(quick);
  // The manual pass in farm order: the same order quickReady walks.
  for (const o of [...manual.objects]) {
    if (o.kind === "plot" && F.isRipe(o.crop)) assert.ok(F.harvest(manual, o.id).ok);
    else if ((o.kind === "pen" && o.ready) || (o.kind === "factory" && o.done.length)) assert.ok(F.collect(manual, o.id).ok);
  }
  const r = F.quickCollect(quick);
  assert.ok(r.ok, r.reason);
  assert.equal(r.plots, 4);
  assert.equal(r.buildings, 2);
  assert.equal(r.left, 0);
  assert.equal(r.picks.length, 6);
  assert.deepEqual(quick.inv, manual.inv);
  assert.equal(quick.coins, manual.coins);
  assert.equal(quick.xp, manual.xp);
  assert.equal(quick.level, manual.level);
  assert.deepEqual(quick.stats, manual.stats);
  assert.deepEqual(clone(quick), manual, "the whole farm comes out the same");
});

test("quick collect reports its totals and leaves everything unfinished alone", () => {
  const s = gatherFarm();
  const r = F.quickCollect(s);
  assert.deepEqual(new Map(r.items), new Map([
    ["rau-muong", CROP.get("rau-muong").yield],
    ["lua", CROP.get("lua").yield + 1], // the fertilised plot gives one more
    ["ngo", CROP.get("ngo").yield],
    ["khoai-lang", CROP.get("khoai-lang").yield],
    ["trung", 3],
    ["bot-gao", 2],
    ["cam", 1],
  ]));
  assert.equal(r.xp > 0, true);
  assert.equal(s.stats.harvested, 4);
  assert.equal(s.stats.products, 3);
  assert.equal(s.stats.crafted, 3);
  const growing = s.objects.find((o) => o.kind === "plot" && o.crop);
  assert.equal(growing.crop.id, "lua", "the growing crop is still in the ground");
  assert.equal(s.objects.find((o) => o.type === "ao-vit").timer, 120e3, "the duck pond keeps counting");
  assert.equal(F.quickCollect(s).ok, false, "nothing left to gather");
  assert.match(F.quickCollect(s).reason, /Chưa có gì/);
});

test("quick collect counts the starter farm's ripe plots and nothing else", () => {
  const s = F.newGame({ seed: 2, now: 0 });
  F.addXp(s, F.xpToReach(QUICK_LEVEL));
  const ready = F.quickReady(s);
  assert.equal(ready.length, 2, "two plots start ripe");
  assert.ok(ready.every((t) => t.kind === "plot" && t.room));
  const r = F.quickCollect(s);
  assert.equal(r.plots, 2);
  assert.equal(r.buildings, 0);
});

test("quick collect is locked below level 10, so the HUD has nothing to show", () => {
  for (const level of [5, QUICK_LEVEL - 1]) {
    const s = gatherFarm(level);
    assert.equal(F.hasQuickCollect(s), false, `level ${level}`);
    const r = F.quickCollect(s);
    assert.equal(r.ok, false);
    assert.match(r.reason, new RegExp(`cấp ${QUICK_LEVEL}`));
    assert.equal(s.stats.harvested, 0, "nothing was gathered");
    // The rules still list what is waiting, so the manual hand tool is unchanged.
    assert.equal(F.quickReady(s).length, 6);
  }
  const ten = gatherFarm(QUICK_LEVEL);
  assert.equal(F.hasQuickCollect(ten), true);
  assert.ok(F.quickCollect(ten).ok);
});

test("a full stack is left standing and reported, never destroyed", () => {
  const s = gatherFarm();
  s.inv.ngo = F.STACK_MAX - 1; // one maize short of the cap: a 2-maize plot cannot land
  const ready = F.quickReady(s);
  assert.equal(ready.filter((t) => !t.room).length, 1);
  const r = F.quickCollect(s);
  assert.ok(r.ok);
  assert.equal(r.left, 1);
  assert.equal(r.plots, 3, "the other three plots were harvested");
  assert.equal(F.have(s, "ngo"), F.STACK_MAX - 1, "the maize stack is untouched");
  const maize = s.objects.find((o) => o.kind === "plot" && o.crop?.id === "ngo");
  assert.ok(F.isRipe(maize.crop), "the maize is still ripe in the ground");
  assert.equal(s.stats.harvested, 3);
});

test("when nothing fits, quick collect changes nothing and says the barn is full", () => {
  const s = gatherFarm();
  for (const [id] of F.quickReady(s).flatMap((t) => t.items)) s.inv[id] = F.STACK_MAX;
  const before = clone(s);
  const r = F.quickCollect(s);
  assert.equal(r.ok, false);
  assert.match(r.reason, /Kho đã đầy/);
  assert.deepEqual(clone(s), before);
});

test("a workshop queue holds 3 items up to level 9 and 5 from level 10", () => {
  for (const def of F.FACTORIES) {
    assert.equal(F.factorySlots({ level: QUICK_LEVEL - 1 }, def), def.slots);
    assert.equal(F.factorySlots({ level: QUICK_LEVEL }, def), def.slots + FACTORY_SLOT_BONUS);
    assert.equal(F.factorySlots({ level: F.MAX_LEVEL }, def), def.slots + FACTORY_SLOT_BONUS);
    // the helper takes a workshop on the farm as readily as its definition
    assert.equal(F.factorySlots({ level: QUICK_LEVEL }, { kind: "factory", type: def.id }), def.slots + FACTORY_SLOT_BONUS);
  }
});

test("craft() stops at the queue the level allows, and the wider queue opens at level 10", () => {
  const s = gatherFarm(QUICK_LEVEL - 1);
  const mill = s.objects.find((o) => o.type === "coi-xay");
  mill.done = [];
  s.inv.lua = 99;
  const slots = FACTORY.get("coi-xay").slots;
  for (let i = 0; i < slots; i++) assert.ok(F.craft(s, mill.id, "bot-gao").ok, `item ${i + 1}`);
  assert.equal(F.craft(s, mill.id, "bot-gao").ok, false, "full at level 9");
  assert.equal(F.have(s, "lua"), 99 - 3 * slots, "nothing taken on a refused craft");
  // Reaching level 10 widens every queue at once.
  F.addXp(s, F.xpToReach(QUICK_LEVEL) - s.xp);
  assert.equal(s.level, QUICK_LEVEL);
  for (let i = 0; i < FACTORY_SLOT_BONUS; i++) assert.ok(F.craft(s, mill.id, "bot-gao").ok, `extra item ${i + 1}`);
  assert.equal(F.craft(s, mill.id, "bot-gao").ok, false, "full again at 5");
  assert.equal(mill.queue.length, slots + FACTORY_SLOT_BONUS);
  // The queue still runs in order and carries spare time over.
  const t = 60e3;
  F.advance(s, t * (slots + FACTORY_SLOT_BONUS));
  assert.equal(mill.queue.length, 0);
  assert.equal(mill.done.length, slots + FACTORY_SLOT_BONUS);
});

test("level 10 announces all three comforts and nothing else claims that level", () => {
  const at10 = FEATURES.filter((f) => f.level === QUICK_LEVEL);
  assert.equal(at10.length, 3);
  for (const f of at10) assert.ok(f.name && f.note && f.icon, f.id);
  for (const list of [F.CROPS, F.PENS, F.FACTORIES, F.DECOR]) {
    assert.equal(list.filter((d) => d.level === QUICK_LEVEL).length, 0, "level 10 unlocks no new thing");
  }
});

test("a full level-10 queue survives a save and load", () => {
  const s = gatherFarm();
  const mill = s.objects.find((o) => o.type === "coi-xay");
  mill.done = [];
  s.inv.lua = 99;
  const cap = F.factorySlots(s, FACTORY.get("coi-xay"));
  for (let i = 0; i < cap; i++) assert.ok(F.craft(s, mill.id, "bot-gao").ok);
  const back = restore(serialize(s));
  assert.equal(back.objects.find((o) => o.type === "coi-xay").queue.length, cap);
  assert.deepEqual(back, JSON.parse(serialize(s)));
});
