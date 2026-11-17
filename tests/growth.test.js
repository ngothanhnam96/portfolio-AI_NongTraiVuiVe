import test from "node:test";
import assert from "node:assert/strict";
import { CROP, CROPS } from "../src/core/data.js";
import * as F from "../src/core/farm.js";

// A farm whose weather never rains during the test (rain would water plots for us).
function dryFarm(seed = 1) {
  for (let s = seed; ; s++) {
    let rain = false;
    for (let t = 0; t < 3 * 3600e3; t += F.WEATHER_SLOT) if (F.weatherAt(s, t) === "rain") rain = true;
    if (!rain) return F.newGame({ seed: s, now: 0 });
  }
}

function emptyPlot(s) {
  const p = s.objects.find((o) => o.kind === "plot" && !o.crop);
  return p;
}

function plantClean(s, cropId) {
  const p = emptyPlot(s);
  s.coins += 1000;
  assert.ok(F.plant(s, p.id, cropId).ok);
  p.crop.pestAt = null; // no pests in timing tests
  return p;
}

test("a crop ripens after exactly its grow time and passes through the stages", () => {
  for (const c of CROPS) {
    const s = dryFarm();
    s.level = 20;
    const p = plantClean(s, c.id);
    const total = c.time * 1000;
    assert.equal(F.stageOf(p.crop), 0);
    F.advance(s, total * 0.3);
    assert.equal(F.stageOf(p.crop), 1);
    F.advance(s, total * 0.25);
    assert.equal(F.stageOf(p.crop), 2);
    F.advance(s, total * 0.25);
    assert.equal(F.stageOf(p.crop), 3);
    F.advance(s, total * 0.2 - 1);
    assert.equal(F.isRipe(p.crop), false, `${c.id} ripe early`);
    F.advance(s, 1);
    assert.equal(F.isRipe(p.crop), true, `${c.id} not ripe on time`);
    assert.equal(F.stageOf(p.crop), 4);
  }
});

test("watering and fertiliser each make a crop grow 25% faster, together 50%", () => {
  const s = dryFarm();
  s.level = 5;
  const total = CROP.get("ngo").time * 1000;
  const plain = plantClean(s, "ngo");
  const wet = plantClean(s, "ngo");
  const both = plantClean(s, "ngo");
  F.water(s, wet.id);
  F.water(s, both.id);
  s.inv["phan-bon"] = 5;
  F.fertilise(s, both.id);
  F.advance(s, total / 1.5);
  assert.ok(F.isRipe(both.crop));
  assert.ok(!F.isRipe(wet.crop));
  F.advance(s, total / 1.25 - total / 1.5);
  assert.ok(F.isRipe(wet.crop));
  assert.ok(!F.isRipe(plain.crop));
  F.advance(s, total - total / 1.25);
  assert.ok(F.isRipe(plain.crop));
});

test("watering is once per crop, and nothing can be watered or fertilised when ripe or empty", () => {
  const s = dryFarm();
  const p = plantClean(s, "rau-muong");
  assert.ok(F.water(s, p.id).ok);
  assert.equal(F.water(s, p.id).ok, false);
  F.advance(s, 60e3);
  assert.ok(F.isRipe(p.crop));
  assert.equal(F.fertilise(s, p.id).ok, false);
  F.harvest(s, p.id);
  assert.equal(F.water(s, p.id).ok, false);
});

test("harvest gives the crop's yield, one more when fertilised, and XP", () => {
  for (const fert of [false, true]) {
    const s = dryFarm();
    const p = plantClean(s, "lua");
    if (fert) F.fertilise(s, p.id);
    F.advance(s, 200e3);
    const xp = s.xp;
    const r = F.harvest(s, p.id);
    assert.ok(r.ok);
    assert.equal(r.n, CROP.get("lua").yield + (fert ? 1 : 0));
    assert.equal(F.have(s, "lua"), r.n);
    assert.equal(s.xp - xp, CROP.get("lua").xp);
    assert.equal(p.crop, null);
    assert.equal(F.harvest(s, p.id).ok, false, "a plot cannot be harvested twice");
  }
});

test("an unripe crop cannot be harvested", () => {
  const s = dryFarm();
  const p = plantClean(s, "lua");
  F.advance(s, 30e3);
  assert.equal(F.harvest(s, p.id).ok, false);
});

test("a pest stops growth until it is caught", () => {
  const s = dryFarm();
  const p = plantClean(s, "lua");
  p.crop.pestAt = 0.5;
  const total = CROP.get("lua").time * 1000;
  F.advance(s, total);
  assert.equal(p.crop.pest, true);
  assert.equal(p.crop.progress, total * 0.5);
  F.advance(s, total);
  assert.equal(p.crop.progress, total * 0.5, "growth stays stopped");
  const coins = s.coins;
  assert.ok(F.clearPest(s, p.id).ok);
  assert.ok(s.coins > coins);
  F.advance(s, total * 0.5);
  assert.ok(F.isRipe(p.crop));
});

test("pests strike about 12% of plantings, and a scarecrow nearby keeps most away", () => {
  const count = (scare) => {
    let pests = 0;
    const s = F.newGame({ seed: 99, now: 0 });
    s.level = 20;
    s.coins = 1e9;
    if (scare) F.build(s, "bu-nhin", 6, 9);
    const p = s.objects.find((o) => o.kind === "plot" && !o.crop);
    for (let i = 0; i < 4000; i++) {
      F.plant(s, p.id, "rau-muong");
      if (p.crop.pestAt != null) pests++;
      p.crop = null;
    }
    return pests / 4000;
  };
  const open = count(false);
  const guarded = count(true);
  assert.ok(open > 0.09 && open < 0.15, `pest rate ${open}`);
  assert.ok(guarded < 0.05, `scarecrow rate ${guarded}`);
});

test("rain waters every growing crop by itself", () => {
  const s = F.newGame({ seed: 3, now: 0 });
  let t = 0;
  while (F.weatherAt(s.seed, t) !== "rain") t += F.WEATHER_SLOT;
  s.time = t - 1000;
  const p = s.objects.find((o) => o.kind === "plot" && o.crop && !F.isRipe(o.crop));
  assert.equal(p.crop.watered, false);
  F.advance(s, 2000);
  assert.equal(p.crop.watered, true);
});

test("planting needs coins and an unlocked crop", () => {
  const s = dryFarm();
  const p = emptyPlot(s);
  assert.equal(F.plant(s, p.id, "thanh-long").ok, false, "locked at level 1");
  s.coins = 1;
  assert.equal(F.plant(s, p.id, "lua").ok, false, "too poor");
  s.coins = 3;
  assert.ok(F.plant(s, p.id, "lua").ok);
  assert.equal(s.coins, 0);
});

test("tilling costs more for each plot and stops at the level's limit", () => {
  const s = dryFarm();
  F.addXp(s, F.xpToReach(3));
  s.coins = 1e6;
  const before = F.countKind(s, "plot");
  const c1 = F.tillCost(s);
  assert.ok(F.till(s, 4, 9).ok);
  assert.equal(F.tillCost(s), c1 + 2);
  assert.equal(F.till(s, 0, 0).ok, false, "wild land");
  assert.equal(F.till(s, 9, 4).ok, false, "the house is there");
  let x = 4, y = 10;
  while (F.countKind(s, "plot") < F.maxPlots(s.level)) {
    if (F.canPlace(s, x, y, 1)) F.till(s, x, y);
    x++;
    if (x > 11) { x = 4; y++; }
  }
  assert.equal(F.till(s, 11, 6).ok, false, "over the limit");
  assert.equal(F.countKind(s, "plot"), F.maxPlots(3));
  assert.ok(F.countKind(s, "plot") > before);
});
