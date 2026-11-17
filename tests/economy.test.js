import test from "node:test";
import assert from "node:assert/strict";
import { CROPS, DECOR, FACTORIES, GOODS, ITEMS, PENS, RECIPE } from "../src/core/data.js";
import * as F from "../src/core/farm.js";

test("orders only ask for things the farm can make right now", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const s = F.newGame({ seed, now: 0 });
    s.coins = 1e6;
    const level = 1 + (seed % 20);
    F.addXp(s, F.xpToReach(level));
    // own a random set of buildings
    for (const def of [...PENS, ...FACTORIES]) {
      if (def.level <= s.level && (seed * def.cost) % 3 !== 0) {
        for (const p of [1, 2, 4, 7, 8, 11]) F.expand(s, p);
        const spot = F.findFreeSpot(s, 2);
        if (spot) F.build(s, def.id, spot.x, spot.y);
      }
    }
    const can = F.producible(s);
    for (let i = 0; i < 40; i++) {
      const o = F.generateOrder(s);
      assert.ok(o.items.length >= 1 && o.items.length <= 3);
      for (const [id, n] of o.items) {
        assert.ok(can.has(id), `seed ${seed} level ${s.level}: ${id} cannot be made`);
        assert.ok(n >= 1 && n <= 8);
      }
      assert.equal(new Set(o.items.map(([id]) => id)).size, o.items.length, "no item twice");
      const worth = o.items.reduce((t, [id, n]) => t + ITEMS.get(id).value * n, 0);
      assert.ok(o.coins > worth, "an order pays more than the market");
    }
  }
});

test("an order needs every item; delivering pays and frees the slot for a new customer after 20 s", () => {
  const s = F.newGame({ seed: 4, now: 0 });
  const o = s.orders[0];
  assert.equal(F.deliver(s, o.id).ok, false);
  for (const [id, n] of o.items) s.inv[id] = n;
  const coins = s.coins;
  const r = F.deliver(s, o.id);
  assert.ok(r.ok);
  assert.equal(s.coins, coins + o.coins);
  for (const [id] of o.items) assert.equal(F.have(s, id), 0);
  assert.ok(s.orders[0].waitUntil, "waiting for a new customer");
  F.advance(s, 19e3);
  assert.ok(!s.orders[0].items);
  F.advance(s, 2e3);
  assert.ok(s.orders[0].items, "a new order arrived");
});

test("skipping an order brings a new one after a minute", () => {
  const s = F.newGame({ seed: 4, now: 0 });
  const id = s.orders[1].id;
  assert.ok(F.skipOrder(s, id).ok);
  assert.equal(F.skipOrder(s, id).ok, false);
  F.advance(s, 61e3);
  assert.ok(s.orders[1].items);
});

test("more order slots as the farm grows", () => {
  const s = F.newGame({ seed: 4, now: 0 });
  assert.equal(s.orders.length, 3);
  F.addXp(s, F.xpToReach(4));
  assert.equal(s.orders.length, 4);
  F.addXp(s, F.xpToReach(8));
  assert.equal(s.orders.length, 5);
});

test("no money from nothing: whatever the shop sells costs more than it sells back for", () => {
  for (const g of GOODS) if (g.buy) assert.ok(g.buy > g.value, g.id);
  for (const d of DECOR) {
    const s = F.newGame({ seed: 2, now: 0 });
    s.coins = 1000;
    F.addXp(s, F.xpToReach(20));
    const before = s.coins;
    const r = F.build(s, d.id, 7, 5);
    assert.ok(r.ok, d.id);
    F.sellDecor(s, r.id);
    assert.ok(s.coins < before, `${d.id} sells back for less`);
  }
  for (const c of CROPS) assert.ok(c.yield * c.value > c.seed, `${c.id} is worth planting`);
});

test("with the clock stopped, no sequence of actions keeps making money", () => {
  for (let seed = 1; seed <= 6; seed++) {
    const s = F.newGame({ seed, now: 0 });
    s.coins = 500;
    F.addXp(s, F.xpToReach(8));
    s.inv = { lua: 20, "rau-muong": 20, ngo: 20, "phan-bon": 3, trung: 5 };
    const actions = [
      () => F.sell(s, "lua", 1),
      () => F.buyItem(s, "phan-bon", 1),
      () => F.sell(s, "phan-bon", 1),
      () => { const p = s.objects.find((o) => o.kind === "plot" && !o.crop); return p ? F.plant(s, p.id, "lua") : { ok: false }; },
      () => { const p = s.objects.find((o) => o.kind === "plot" && F.isRipe(o.crop)); return p ? F.harvest(s, p.id) : { ok: false }; },
      () => (s.orders.find((o) => o.items) ? F.deliver(s, s.orders.find((o) => o.items).id) : { ok: false }),
      () => { const r = F.build(s, "dong-rom", 7, 5); return r.ok ? F.sellDecor(s, r.id) : r; },
      () => F.checkAchievements(s) && { ok: true },
    ];
    let k = seed;
    const run = (n) => {
      for (let i = 0; i < n; i++) {
        k = (k * 1103515245 + 12345) >>> 0;
        actions[k % actions.length]();
      }
      return F.netWorth(s);
    };
    const first = run(3000);
    const second = run(3000);
    assert.ok(second <= first, `seed ${seed}: worth kept growing ${first} → ${second}`);
  }
});

test("levels need more XP each time, and unlocks come in order", () => {
  const inc = (l) => F.xpToReach(l) - F.xpToReach(l - 1);
  for (let l = 3; l <= F.MAX_LEVEL; l++) assert.ok(inc(l) > inc(l - 1), `level ${l}`);
  const levels = CROPS.map((c) => c.level);
  assert.deepEqual([...levels].sort((a, b) => a - b), levels, "crops listed in unlock order");
  assert.ok(CROPS.filter((c) => c.level === 1).length >= 2, "two crops to start with");
  for (const p of PENS) {
    const food = p.feed[0];
    const foodLevel = CROPS.find((c) => c.id === food)?.level ?? RECIPE.get(food).level;
    assert.ok(foodLevel <= p.level, `${p.id}: its food unlocks first`);
  }
});

test("levelling up pays 20 × level and refills order slots", () => {
  const s = F.newGame({ seed: 1, now: 0 });
  const coins = s.coins;
  const lv = F.addXp(s, F.xpToReach(3));
  assert.deepEqual(lv, [2, 3]);
  assert.equal(s.coins, coins + 40 + 60);
  assert.equal(s.level, 3);
});

test("land: only next to owned land, after the level, for coins; each costs more", () => {
  const s = F.newGame({ seed: 1, now: 0 });
  s.coins = 1e6;
  assert.equal(F.expand(s, 0).ok, false, "level 1");
  F.addXp(s, F.xpToReach(20));
  assert.equal(F.expand(s, 5).ok, false, "already owned");
  assert.equal(F.expand(s, 0).ok, false, "corner is not next to owned land");
  const c1 = F.expandCost(s).coins;
  assert.ok(F.expand(s, 1).ok);
  assert.ok(F.expandCost(s).coins > c1);
  assert.ok(F.expand(s, 0).ok, "now it is next to owned land");
  assert.ok(F.isUnlocked(s, 0, 0));
});

test("daily gift: once a day, a streak for coming back on consecutive days, reset after a gap", () => {
  const s = F.newGame({ seed: 1, now: 0 });
  assert.ok(F.claimDaily(s, "2026-11-17").ok);
  assert.equal(F.claimDaily(s, "2026-11-17").ok, false);
  assert.equal(F.claimDaily(s, "2026-11-18").streak, 2);
  assert.equal(F.claimDaily(s, "2026-11-19").streak, 3);
  assert.equal(F.claimDaily(s, "2026-11-21").streak, 1, "missed a day");
  assert.equal(F.claimDaily(s, "2026-12-31").streak, 1);
  assert.equal(F.claimDaily(s, "2027-01-01").streak, 2, "across the new year");
  assert.equal(F.claimDaily(s, "not a date").ok, false);
  assert.ok(F.dailyReward(9).coins === F.dailyReward(7).coins, "capped at 7 days");
});

test("achievements pay once when reached", () => {
  const s = F.newGame({ seed: 1, now: 0 });
  const p = s.objects.find((o) => o.kind === "plot" && F.isRipe(o.crop));
  F.harvest(s, p.id);
  const coins = s.coins;
  const got = F.checkAchievements(s);
  assert.deepEqual(got.map((a) => a.id), ["mua-dau"]);
  assert.equal(s.coins, coins + 10);
  assert.deepEqual(F.checkAchievements(s), []);
});
