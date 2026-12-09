import test from "node:test";
import assert from "node:assert/strict";
import { FACTORIES, FACTORY, PEN, PENS, RECIPE, RECIPES } from "../src/core/data.js";
import * as F from "../src/core/farm.js";

function rich(level = 20) {
  const s = F.newGame({ seed: 5, now: 0 });
  s.coins = 1e6;
  F.addXp(s, F.xpToReach(level));
  for (const p of [1, 2, 4, 7, 8, 11, 13, 14]) F.expand(s, p);
  return s;
}

function place(s, type) {
  const spot = F.findFreeSpot(s, 2);
  const r = F.build(s, type, spot.x, spot.y);
  assert.ok(r.ok, `${type}: ${r.reason}`);
  return s.objects.find((o) => o.id === r.id);
}

test("every pen: feed all animals, wait, collect animals × amount of its product", () => {
  for (const def of PENS) {
    const s = rich();
    const pen = place(s, def.id);
    while (pen.animals < Math.min(3, def.capacity)) assert.ok(F.buyAnimal(s, pen.id).ok);
    const n = pen.animals;
    const [food, per] = def.feed;
    assert.equal(F.feed(s, pen.id).ok, false, "no food yet");
    s.inv[food] = per * n;
    assert.ok(F.feed(s, pen.id).ok);
    assert.equal(F.have(s, food), 0, "food used");
    assert.equal(F.feed(s, pen.id).ok, false, "already fed");
    const had = F.have(s, def.product);
    F.buyAnimal(s, pen.id); // buying mid-cycle does not change this cycle's output
    F.advance(s, def.time * 1000 - 1);
    assert.equal(pen.ready, 0);
    assert.equal(F.collect(s, pen.id).ok, false);
    F.advance(s, 1);
    assert.equal(pen.ready, n * def.amount);
    const r = F.collect(s, pen.id);
    assert.ok(r.ok);
    assert.equal(F.have(s, def.product) - had, n * def.amount);
    assert.equal(r.xp, def.xp * n * def.amount);
  }
});

test("pens hold at most their capacity, and each pen type can be built once", () => {
  const s = rich();
  const pen = place(s, "chuong-ga");
  while (pen.animals < PEN.get("chuong-ga").capacity) assert.ok(F.buyAnimal(s, pen.id).ok);
  assert.equal(F.buyAnimal(s, pen.id).ok, false);
  const spot = F.findFreeSpot(s, 2);
  assert.equal(F.build(s, "chuong-ga", spot.x, spot.y).ok, false);
});

test("a pen must be collected before it is fed again", () => {
  const s = rich();
  const pen = place(s, "chuong-ga");
  s.inv.lua = 10;
  F.feed(s, pen.id);
  F.advance(s, 200e3);
  assert.equal(F.feed(s, pen.id).ok, false);
  F.collect(s, pen.id);
  assert.ok(F.feed(s, pen.id).ok);
});

test("workshops run their queue in order, carry spare time to the next item, and stop at the slot limit", () => {
  const s = rich();
  const mill = place(s, "coi-xay");
  const cap = F.factorySlots(s, FACTORY.get("coi-xay")); // 5 for this level-20 farm
  s.inv.lua = 99;
  s.inv.ngo = 99;
  assert.ok(F.craft(s, mill.id, "bot-gao").ok);
  assert.ok(F.craft(s, mill.id, "cam").ok);
  assert.ok(F.craft(s, mill.id, "bot-gao").ok);
  while (mill.queue.length < cap) assert.ok(F.craft(s, mill.id, "cam").ok, "up to the slot limit");
  assert.equal(F.craft(s, mill.id, "cam").ok, false, "queue full");
  assert.equal(F.have(s, "lua"), 99 - 6);
  const t1 = RECIPE.get("bot-gao").time * 1000, t2 = RECIPE.get("cam").time * 1000;
  F.advance(s, t1 + t2 - 1);
  assert.deepEqual(mill.done, ["bot-gao"]);
  F.advance(s, 1 + t1);
  assert.deepEqual(mill.done, ["bot-gao", "cam", "bot-gao"]);
  assert.equal(mill.queue.length, cap - 3, "the rest of the queue is still running");
  const r = F.collect(s, mill.id);
  assert.ok(r.ok);
  assert.equal(F.have(s, "bot-gao"), 2);
  assert.equal(F.have(s, "cam"), 1);
  assert.equal(r.xp, 2 * RECIPE.get("bot-gao").xp + RECIPE.get("cam").xp);
  assert.equal(s.stats.crafted, 3);
});

test("a workshop only makes its own recipes, with all inputs, once unlocked", () => {
  const s = rich(3);
  const mill = place(s, "coi-xay");
  assert.equal(F.craft(s, mill.id, "banh-xeo").ok, false, "not this workshop");
  assert.equal(F.craft(s, mill.id, "bot-gao").ok, false, "no rice");
  assert.equal(F.craft(s, mill.id, "duong").ok, false, "sugar needs level 7");
  s.inv.lua = 2;
  assert.equal(F.craft(s, mill.id, "bot-gao").ok, false, "needs 3 rice");
  assert.equal(F.have(s, "lua"), 2, "nothing taken on failure");
});

test("recipes unlock no earlier than their workshop and their inputs", () => {
  for (const r of RECIPES) {
    const shop = FACTORIES.find((f) => f.recipes.includes(r.id));
    assert.ok(r.level >= shop.level, r.id);
    assert.ok(Number.isFinite(r.level), r.id);
    assert.ok(r.value > r.needs.reduce((t, [id, n]) => t + (F.netWorth({ coins: 0, inv: { [id]: n } })), 0), `${r.id} is worth more than its inputs`);
  }
});

test("workshops: every factory lists only known recipes", () => {
  for (const f of FACTORIES) for (const id of f.recipes) assert.ok(RECIPE.has(id), id);
  assert.equal(FACTORY.size, FACTORIES.length);
});
