import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ITEMS, NPCS } from "../src/core/data.js";
import { cleanName, duration, esc, num } from "../src/core/text.js";
import { ICON_IDS, hasIcon, icon, portrait } from "../src/ui/icons.js";
import { titleScene } from "../src/ui/title.js";
import { dayLight } from "../src/ui/scene.js";

function assertWellFormed(svg, what) {
  const stack = [];
  for (const m of svg.matchAll(/<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g)) {
    const [, closing, name, attrs, self] = m;
    assert.ok(!/NaN|undefined|Infinity/.test(attrs), `${what}: bad value in <${name}${attrs.slice(0, 60)}>`);
    if (self) continue;
    if (closing) assert.equal(stack.pop(), name, `${what}: </${name}> closes the wrong tag`);
    else stack.push(name);
  }
  assert.deepEqual(stack, [], `${what}: unclosed tags`);
}

test("every item, tool and HUD icon exists and is well-formed SVG", () => {
  for (const id of ITEMS.keys()) assert.ok(hasIcon(id), `no icon for ${id}`);
  for (const id of ["hand", "hoe", "seed", "water", "fert", "move", "coin", "xp", "orders", "shop", "barn", "trophy", "gift", "gear", "sun", "moon", "cloud", "rain", "bug", "drop", "land", "lock", "clock", "sparkle", "gather"]) {
    assert.ok(hasIcon(id), `no icon ${id}`);
  }
  for (const id of ICON_IDS) assertWellFormed(icon(id), id);
});

test("every customer and Bé Cốm have a portrait", () => {
  for (const n of NPCS) assertWellFormed(portrait(n.id), n.id);
  assertWellFormed(portrait("be-com"), "be-com");
});

test("the title scene is well-formed with unique ids", () => {
  const svg = titleScene();
  assertWellFormed(svg, "title");
  const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const ref of [...svg.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1])) assert.ok(ids.includes(ref), ref);
});

test("the light cycles from dawn through night and back", () => {
  assert.equal(dayLight(0.3).strength, 0);
  assert.ok(dayLight(0.88).night > 0.9);
  assert.equal(dayLight(0.4).night, 0);
  assert.ok(dayLight(0.99).night < dayLight(0.9).night);
  for (let p = 0; p < 1; p += 0.01) {
    const l = dayLight(p);
    assert.ok(l.strength >= 0 && l.strength <= 1 && l.night >= 0 && l.night <= 1, `phase ${p}`);
    assert.ok(typeof l.name === "string");
  }
});

test("text helpers: escaping, names, durations, numbers", () => {
  assert.equal(esc(`<b a="x">'&'</b>`), "&lt;b a=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/b&gt;");
  assert.equal(cleanName("  Vườn \n\t nhà   Cốm  "), "Vườn nhà Cốm");
  assert.equal([...cleanName("Đ".repeat(40))].length, 18);
  assert.equal(cleanName(null), "");
  assert.equal(duration(45e3), "45 giây");
  assert.equal(duration(125e3), "2:05");
  assert.equal(duration(30 * 60e3), "30 phút");
  assert.equal(duration(125 * 60e3), "2 giờ 5 phút");
  assert.equal(num(1234567), "1.234.567");
});

test("the farm's name only reaches the page escaped", () => {
  // Every place that puts the player's farm name into markup goes through esc().
  for (const file of ["src/main.js", "src/ui/panels.js"]) {
    const src = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    for (const m of src.matchAll(/\$\{([^}`]*\b(?:state|s|saved)\.name[^}`]*)\}/g)) {
      assert.match(m[1], /^esc\(/, `${file}: \${${m[1]}} is not escaped`);
    }
    assert.ok(!/innerHTML\s*=\s*[^;]*\.name\b(?![^;]*esc\()/.test(src.replace(/esc\([^)]*\)/g, "")), `${file}: raw name in innerHTML`);
  }
});
