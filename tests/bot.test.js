import test from "node:test";
import assert from "node:assert/strict";
import { sizeOf } from "../src/core/data.js";
import * as F from "../src/core/farm.js";
import { playFor } from "./support/bot.js";

test("a farmer playing by the rules climbs from level 1 to level 8 within 3 hours of play", () => {
  for (const seed of [1, 2, 3, 4]) {
    const s = F.newGame({ seed, now: 0 });
    const log = [];
    playFor(s, 3, 5000, log);
    assert.ok(s.level >= 8, `seed ${seed} only reached level ${s.level}`);
    // it used the whole game, not just one crop
    for (const kind of ["harvest", "deliver", "feed", "craft", "build", "till"]) assert.ok(log.includes(kind), `seed ${seed}: never did ${kind}`);
    assert.ok(F.countKind(s, "pen") >= 3 && F.countKind(s, "factory") >= 2, `seed ${seed}: built ${F.countKind(s, "pen")} pens, ${F.countKind(s, "factory")} workshops`);
  }
});

test("the climb is not too fast: level 10 takes more than an hour even for a perfect bot", () => {
  const s = F.newGame({ seed: 5, now: 0 });
  playFor(s, 1);
  assert.ok(s.level < 10, `level ${s.level} after an hour`);
});

test("after hours of play the farm is still consistent", () => {
  const s = F.newGame({ seed: 6, now: 0 });
  playFor(s, 4);
  assert.ok(s.coins >= 0);
  for (const [id, n] of Object.entries(s.inv)) assert.ok(n >= 0, id);
  const seen = new Set();
  for (const o of s.objects) {
    for (let dy = 0; dy < sizeOf(o); dy++) for (let dx = 0; dx < sizeOf(o); dx++) {
      const k = `${o.x + dx},${o.y + dy}`;
      assert.ok(!seen.has(k), `overlap at ${k}`);
      assert.ok(F.isUnlocked(s, o.x + dx, o.y + dy), `off the farm at ${k}`);
      seen.add(k);
    }
  }
  assert.ok(F.countKind(s, "plot") <= F.maxPlots(s.level));
  assert.equal(s.orders.length, F.orderSlots(s.level));
  assert.equal(new Set(s.objects.map((o) => o.id)).size, s.objects.length, "unique ids");
});
