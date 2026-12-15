// Level 10: water every thirsty plot in one action.

import test from "node:test";
import assert from "node:assert/strict";
import { CROP, FEATURES, WATER_ALL_LEVEL } from "../src/core/data.js";
import * as F from "../src/core/farm.js";
import { restore, serialize } from "../src/core/save.js";

/** A farm at `level` with a quiet field, then `n` plots in a row planted with rau-muong. */
function field(n, level = WATER_ALL_LEVEL) {
  const s = F.newGame({ seed: 5, now: 0 });
  s.coins = 1e6;
  F.addXp(s, F.xpToReach(level));
  s.objects = s.objects.filter((o) => o.kind !== "plot"); // a bare field, with room under the plot cap
  assert.equal(s.level, level);
  const plots = [];
  for (let i = 0; i < n; i++) {
    const r = F.till(s, 5 + i, 10);
    assert.ok(r.ok, r.reason);
    assert.ok(F.plant(s, r.id, "rau-muong").ok);
    const p = s.objects.find((o) => o.id === r.id);
    p.crop.pestAt = null;
    plots.push(p);
  }
  return { s, plots };
}

test("watering all is locked below its level and announced on the level-up card", () => {
  const { s } = field(2, WATER_ALL_LEVEL - 1);
  assert.equal(F.hasWaterAll(s), false);
  const r = F.waterAll(s);
  assert.equal(r.ok, false);
  assert.match(r.reason, new RegExp(String(WATER_ALL_LEVEL)));
  assert.ok(FEATURES.some((f) => f.level === WATER_ALL_LEVEL && f.id === "tuoi-ca-vuon"));
});

test("waters every thirsty plot, and leaves ripe, empty and damp plots alone", () => {
  const { s, plots } = field(5);
  plots[1].crop.watered = true; // already damp
  plots[2].crop.progress = CROP.get("rau-muong").time * 1000; // ripe
  const empty = F.till(s, 5, 11);
  assert.ok(empty.ok);
  assert.deepEqual(F.thirstyPlots(s).map((p) => p.id), [plots[0].id, plots[3].id, plots[4].id]);
  const r = F.waterAll(s);
  assert.ok(r.ok);
  assert.equal(r.count, 3);
  assert.deepEqual(r.ids, [plots[0].id, plots[3].id, plots[4].id]);
  assert.ok(plots[0].crop.watered && plots[3].crop.watered && plots[4].crop.watered);
  assert.equal(plots[2].crop.watered, false, "a ripe crop is not watered");
  assert.equal(s.objects.find((o) => o.id === empty.id).crop, null);
});

test("it matches watering each plot by hand, costs nothing and gives no XP", () => {
  const { s } = field(4);
  const manual = JSON.parse(JSON.stringify(s));
  const coins = s.coins;
  const xp = s.xp;
  assert.ok(F.waterAll(s).ok);
  for (const p of F.thirstyPlots(manual)) assert.ok(F.water(manual, p.id).ok);
  assert.deepEqual(s.objects, manual.objects);
  assert.equal(s.coins, coins);
  assert.equal(s.xp, xp);
});

test("a second tap, or a farm with nothing planted, explains itself", () => {
  const { s } = field(3);
  assert.ok(F.waterAll(s).ok);
  const again = F.waterAll(s);
  assert.equal(again.ok, false);
  assert.match(again.reason, /đủ nước/);
  const bare = field(0).s;
  assert.match(F.waterAll(bare).reason, /Chưa có cây/);
});

test("watered crops grow faster, and the state survives a save", () => {
  const { s, plots } = field(2);
  assert.ok(F.waterAll(s).ok);
  assert.equal(F.growthRate(plots[0].crop), 1 + F.WATER_BOOST);
  const back = restore(JSON.parse(JSON.stringify(serialize(s))));
  const crops = back.objects.filter((o) => o.kind === "plot").map((o) => o.crop);
  assert.ok(crops.every((c) => c.watered));
});
