import test from "node:test";
import assert from "node:assert/strict";
import { demoFarm } from "../src/core/demo.js";
import * as F from "../src/core/farm.js";
import { restore, serialize } from "../src/core/save.js";
import { playFor } from "./support/bot.js";

test("a played farm survives a save and load exactly", () => {
  const s = F.newGame({ seed: 31, now: 0, name: "Vườn nhà Cốm" });
  playFor(s, 1.5);
  const back = restore(serialize(s));
  assert.deepEqual(back, JSON.parse(serialize(s)));
  // and keeps working afterwards
  playFor(back, 0.2);
});

test("the demo farm is a valid save", () => {
  const s = demoFarm(0);
  const back = restore(serialize(s));
  assert.equal(back.objects.length, s.objects.length);
  assert.equal(back.level, 9);
});

test("junk saves give null, so the game starts fresh", () => {
  for (const junk of [null, "", "{", "[]", "42", '"farm"', "{}", '{"v":2,"objects":[]}', '{"v":1}', '{"v":1,"objects":{}}']) {
    assert.equal(restore(junk), null, String(junk));
  }
});

test("a tampered save is repaired: numbers clamped, unknown things dropped, overlaps removed", () => {
  const s = F.newGame({ seed: 3, now: 0 });
  const data = JSON.parse(serialize(s));
  data.coins = -50;
  data.xp = 1e12;
  data.level = 1;
  data.name = "<script>alert(1)</script>\u0007 rất là dài dài dài dài";
  data.inv = { lua: -3, "made-up": 9, ngo: "7" };
  data.objects.push(
    { id: 900, kind: "decor", type: "rocket", x: 6, y: 6 },
    { id: 901, kind: "plot", x: 5, y: 7, crop: null }, // on top of another plot
    { id: 902, kind: "plot", x: 0, y: 0, crop: null }, // on wild land
    { id: 903, kind: "plot", x: 6.5, y: 9, crop: null },
    { id: 904, kind: "pen", type: "chuong-ga", x: 4, y: 5, animals: 99, timer: -5, ready: 3 },
    { id: 905, kind: "plot", x: 4, y: 10, crop: { id: "lua", progress: 1e12, pestAt: 7 } },
  );
  data.orders = [{ id: 1, items: [["lua", 2], ["nope", 1]] }, { id: 2, waitUntil: "soon" }, { id: 3, npc: "x", items: [["ngo", 500]], coins: 10, xp: 2 }];
  data.parcels = [true];
  const r = restore(data);
  assert.equal(r.coins, 0);
  assert.equal(r.level, F.MAX_LEVEL, "level follows the XP");
  assert.ok(!r.name.includes("\u0007") && [...r.name].length <= 18);
  assert.deepEqual(r.inv, { lua: 0, ngo: 0 });
  assert.ok(!r.objects.some((o) => o.id === 900 || o.id === 901 || o.id === 902 || o.id === 903));
  const pen = r.objects.find((o) => o.id === 904);
  assert.equal(pen.animals, 4);
  assert.equal(pen.timer, 0);
  const plot = r.objects.find((o) => o.id === 905);
  assert.equal(plot.crop.progress, 120e3);
  assert.equal(plot.crop.pestAt, null);
  assert.equal(r.parcels.filter(Boolean).length, 4, "broken land list falls back to the start");
  assert.ok(r.orders.every((o) => o.waitUntil != null || o.items.every(([, n]) => n <= 99)));
  assert.equal(r.orders.length, F.orderSlots(r.level));
  assert.ok(r.nextId > 905);
});

test("a save written before the wider queue still loads, and can fill the new slots", () => {
  // What a level-10 player's save looked like when every workshop had only three slots.
  const s = F.newGame({ seed: 12, now: 0 });
  s.coins = 1e6;
  F.addXp(s, F.xpToReach(10));
  const spot = F.findFreeSpot(s, 2);
  const built = F.build(s, "coi-xay", spot.x, spot.y);
  assert.ok(built.ok, built.reason);
  const mill = s.objects.find((o) => o.id === built.id);
  s.inv.lua = 99;
  for (let i = 0; i < 3; i++) assert.ok(F.craft(s, mill.id, "bot-gao").ok);
  const data = JSON.parse(serialize(s));
  // An old save holds nothing about slots: the cap has always come from the rules, not the file.
  const r = restore(data);
  const back = r.objects.find((o) => o.type === "coi-xay");
  assert.equal(back.queue.length, 3, "the three old items are all still queued");
  assert.ok(F.craft(r, back.id, "bot-gao").ok, "and level 10 can add the two new ones");
  assert.ok(F.craft(r, back.id, "bot-gao").ok);
  assert.equal(F.craft(r, back.id, "bot-gao").ok, false);
  assert.equal(back.queue.length, F.factorySlots(r, "coi-xay"));
});

test("a queue longer than the level allows is clamped on load", () => {
  const s = F.newGame({ seed: 13, now: 0 });
  s.coins = 1e6;
  F.addXp(s, F.xpToReach(9));
  const spot = F.findFreeSpot(s, 2);
  F.build(s, "coi-xay", spot.x, spot.y);
  const data = JSON.parse(serialize(s));
  const mill = data.objects.find((o) => o.type === "coi-xay");
  mill.queue = Array.from({ length: 5 }, () => ({ recipe: "bot-gao", left: 60e3 }));
  assert.equal(restore(data).objects.find((o) => o.type === "coi-xay").queue.length, 3, "level 9 holds three");
  data.xp = F.xpToReach(10);
  const ten = restore(data);
  assert.equal(ten.level, 10);
  assert.equal(ten.objects.find((o) => o.type === "coi-xay").queue.length, 5, "level 10 holds all five");
});

test("two buildings of a kind in a save keep only the first", () => {
  const s = F.newGame({ seed: 3, now: 0 });
  const data = JSON.parse(serialize(s));
  data.objects.push({ id: 700, kind: "pen", type: "chuong-ga", x: 4, y: 4 + 1, animals: 1 }, { id: 701, kind: "pen", type: "chuong-ga", x: 10, y: 9, animals: 1 });
  const r = restore(data);
  assert.equal(r.objects.filter((o) => o.kind === "pen").length, 1);
});
