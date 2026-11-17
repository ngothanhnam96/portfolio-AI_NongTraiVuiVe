import test from "node:test";
import assert from "node:assert/strict";
import { CROP } from "../src/core/data.js";
import * as F from "../src/core/farm.js";
import { serialize } from "../src/core/save.js";
import { botTurn } from "./support/bot.js";

test("coming back after a while: growth catches up, capped at 8 hours", () => {
  const s = F.newGame({ seed: 8, now: 1000 });
  s.coins = 1e6;
  F.addXp(s, F.xpToReach(9));
  const p = s.objects.find((o) => o.kind === "plot" && !o.crop);
  F.plant(s, p.id, "thanh-long");
  p.crop.pestAt = null;
  const r = F.catchUp(s, 1000 + 20 * 3600e3);
  assert.equal(r.capped, true);
  assert.equal(r.simulated, F.OFFLINE_CAP);
  assert.equal(r.away, 20 * 3600e3);
  assert.equal(s.time, 1000 + 20 * 3600e3, "the clock is now");
  assert.ok(F.isRipe(p.crop));
});

test("a short absence is simulated in full, and going back in time does nothing", () => {
  const s = F.newGame({ seed: 8, now: 0 });
  const p = s.objects.find((o) => o.kind === "plot" && o.crop && !F.isRipe(o.crop));
  const before = p.crop.progress;
  const r = F.catchUp(s, 10e3);
  assert.equal(r.capped, false);
  assert.equal(r.simulated, 10e3);
  assert.ok(p.crop.progress > before);
  const snap = serialize(s);
  F.catchUp(s, 5e3);
  assert.equal(serialize(s), snap, "a clock that runs backwards changes nothing");
});

test("advancing in one jump or in small steps gives the same farm", () => {
  const a = F.newGame({ seed: 11, now: 0 });
  const b = F.newGame({ seed: 11, now: 0 });
  F.advance(a, 2 * 3600e3);
  for (let i = 0; i < 720; i++) F.advance(b, 10e3);
  assert.equal(serialize(a), serialize(b));
});

test("the same seed and the same actions replay exactly", () => {
  const run = (seed) => {
    const s = F.newGame({ seed, now: 0 });
    for (let i = 0; i < 400; i++) {
      botTurn(s);
      F.advance(s, 7000);
    }
    return serialize(s);
  };
  assert.equal(run(21), run(21));
  assert.notEqual(run(21), run(22));
});

test("weather is stable within its 3-minute slot and rains about one time in five", () => {
  let rain = 0;
  const n = 5000;
  for (let i = 0; i < n; i++) {
    const t = i * F.WEATHER_SLOT;
    assert.equal(F.weatherAt(9, t), F.weatherAt(9, t + F.WEATHER_SLOT - 1));
    if (F.weatherAt(9, t) === "rain") rain++;
  }
  assert.ok(rain / n > 0.16 && rain / n < 0.24, `rain ${rain / n}`);
});

test("weeds sprout on free owned grass, never more than five", () => {
  const s = F.newGame({ seed: 2, now: 0 });
  F.advance(s, 10 * 3600e3);
  const weeds = s.objects.filter((o) => o.kind === "weed");
  assert.equal(weeds.length, F.MAX_WEEDS);
  for (const w of weeds) assert.ok(F.isUnlocked(s, w.x, w.y));
  const occ = new Set();
  for (const o of s.objects) {
    const size = o.kind === "plot" || o.kind === "decor" || o.kind === "weed" ? 1 : 2;
    for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) {
      const k = `${o.x + dx},${o.y + dy}`;
      assert.ok(!occ.has(k), `two things on ${k}`);
      occ.add(k);
    }
  }
  const coins = s.coins;
  assert.ok(F.clearWeed(s, weeds[0].id).ok);
  assert.ok(s.coins > coins);
});

test("a crop's time left accounts for watering", () => {
  const s = F.newGame({ seed: 2, now: 0 });
  const p = s.objects.find((o) => o.kind === "plot" && !o.crop);
  F.plant(s, p.id, "lua");
  const t = CROP.get("lua").time * 1000;
  assert.equal(F.timeLeft(p.crop), t);
  F.water(s, p.id);
  assert.equal(F.timeLeft(p.crop), t / 1.25);
});
