// Đồng Vui: wires the rules (src/core) to the canvas, the HUD and the panels.

import { CROP, CROPS, DECO, FACTORY, PEN, sizeOf } from "./core/data.js";
import * as F from "./core/farm.js";
import { demoFarm } from "./core/demo.js";
import { restore, serialize } from "./core/save.js";
import { cleanName, duration, esc, num } from "./core/text.js";
import { setMusic, setSound, sfx, unlock } from "./ui/audio.js";
import { icon, iconImage, ICON_IDS, portrait } from "./ui/icons.js";
import * as panels from "./ui/panels.js";
import { DAY_MS, createScene } from "./ui/scene.js";
import { load, loadRaw, remove, save } from "./ui/storage.js";
import { titleScene } from "./ui/title.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const DEBUG = params.has("debug");

let clockOffset = 0;
const now = () => Date.now() + clockOffset;

let state = null;
const prefs = { sound: true, music: true, reduced: matchMedia("(prefers-reduced-motion: reduce)").matches, ...load("prefs", {}) };
const ui = {
  tool: "hand",
  seed: "rau-muong",
  hover: null,
  showHover: false,
  hoverOk: true,
  ghost: null,
  placing: null,
  moving: null,
  signs: [],
  phase: 0.2,
  reducedMotion: prefs.reduced,
};
let shownCoins = 0;
let lastSave = 0;
let sheetCtx = null;
const queue = [];

const scene = createScene($("world"));
for (const id of ICON_IDS) iconImage(id); // decode early so bubbles never pop in

// ============================================================================ helpers

function todayStr(d = new Date(now())) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function isYesterday(last, today) {
  if (!last) return false;
  const [y, m, d] = today.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d - 1));
  return last === `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

function fillIcons(root = document) {
  for (const el of root.querySelectorAll("[data-icon]")) el.innerHTML = icon(el.dataset.icon);
}

function persist() {
  if (!state || params.has("demo")) return;
  save("farm", serialize(state));
  lastSave = performance.now();
}

function toast(text, { tone = "", iconId = null } = {}) {
  const el = document.createElement("div");
  el.className = `toast ${tone}`;
  el.innerHTML = `${iconId ? `<span class="pi">${icon(iconId)}</span>` : ""}<span>${esc(text)}</span>`;
  $("toasts").append(el);
  while ($("toasts").children.length > 3) $("toasts").firstChild.remove();
  setTimeout(() => el.remove(), 3100);
}

function bump(el) {
  if (!el) return;
  el.classList.remove("bump");
  void el.offsetWidth;
  el.classList.add("bump");
}

/** Fly little icons from a screen point to a HUD element, then bump it. */
function fly(iconId, from, target, n = 1) {
  if (!target) return;
  const r = target.getBoundingClientRect();
  const tx = r.left + r.width / 2 - 19, ty = r.top + r.height / 2 - 19;
  const count = Math.min(prefs.reduced ? 1 : 6, n);
  for (let i = 0; i < count; i++) {
    const el = document.createElement("div");
    el.className = "flyer";
    el.innerHTML = icon(iconId);
    $("fly-layer").append(el);
    const sx = from.x - 19 + (Math.random() - 0.5) * 30, sy = from.y - 19 + (Math.random() - 0.5) * 20;
    const mx = (sx + tx) / 2 + (Math.random() - 0.5) * 120, my = Math.min(sy, ty) - 80 - Math.random() * 60;
    const anim = el.animate([
      { transform: `translate(${sx}px, ${sy}px) scale(.4)`, opacity: 0 },
      { transform: `translate(${sx}px, ${sy - 30}px) scale(1.15)`, opacity: 1, offset: 0.18 },
      { transform: `translate(${mx}px, ${my}px) scale(1)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${tx}px, ${ty}px) scale(.6)`, opacity: 0.9 },
    ], { duration: prefs.reduced ? 300 : 800 + i * 70, easing: "cubic-bezier(.45,.05,.55,.95)", fill: "forwards" });
    anim.onfinish = () => {
      el.remove();
      bump(target);
      if (i === 0 && iconId === "coin") sfx.coin();
    };
  }
}

/**
 * A card that celebrates should arrive, not appear. Every [data-count] rolls up
 * to its value — the level number from the one before it — over ~900 ms.
 */
function settle(root) {
  for (const el of root.querySelectorAll("[data-count]")) {
    const to = Number(el.dataset.count);
    const from = Number(el.dataset.from ?? 0);
    if (!Number.isFinite(to)) continue;
    if (prefs.reduced) {
      el.textContent = num(to);
      continue;
    }
    const t0 = performance.now();
    const ms = 900;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / ms);
      el.textContent = num(Math.round(from + (to - from) * (1 - (1 - k) ** 3)));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}

function confetti() {
  if (prefs.reduced) return;
  const box = document.createElement("div");
  box.className = "confetti";
  const cols = ["#ffd45a", "#5dbb44", "#e8433a", "#7fd3ff", "#ff9cc4", "#fff"];
  for (let i = 0; i < 90; i++) {
    const c = document.createElement("i");
    c.style.left = `${Math.random() * 100}%`;
    c.style.background = cols[i % cols.length];
    c.style.setProperty("--dx", `${(Math.random() - 0.5) * 300}px`);
    c.style.setProperty("--r", `${(Math.random() - 0.5) * 1440}deg`);
    c.style.animationDuration = `${1.8 + Math.random() * 1.6}s`;
    c.style.animationDelay = `${Math.random() * 0.4}s`;
    box.append(c);
  }
  $("app").append(box);
  setTimeout(() => box.remove(), 4000);
}

function screenOfObj(o, h = 30) {
  const s = sizeOf(o);
  return scene.screenOf(o.x + s / 2, o.y + s / 2, h);
}

// ============================================================================ sheets

function openSheet(html, opts = {}) {
  const wrap = $("sheet-wrap");
  const sheet = $("sheet");
  const reopening = !wrap.hidden && sheetCtx?.refresh === opts.refresh && opts.refresh;
  const scroll = sheet.querySelector(".sheet-body")?.scrollTop ?? 0;
  sheet.innerHTML = html;
  fillIcons(sheet);
  sheetCtx = opts;
  if (wrap.hidden) {
    sfx.open();
    wrap.hidden = false;
  } else {
    sheet.style.animation = "none";
    for (const el of sheet.querySelectorAll(".order")) el.style.animation = "none";
  }
  if (reopening || opts.keepScroll) {
    const body = sheet.querySelector(".sheet-body");
    if (body) body.scrollTop = scroll;
  }
  if (opts.celebrate) {
    confetti();
    sfx.level();
    settle(sheet);
  }
  opts.after?.(sheet);
  if (!reopening) (sheet.querySelector(".btn:not([disabled])") ?? sheet.querySelector(".close"))?.focus({ preventScroll: true });
}

function closeSheet() {
  if ($("sheet-wrap").hidden) return;
  $("sheet-wrap").hidden = true;
  $("sheet").style.animation = "";
  sheetCtx = null;
  sfx.close();
  setTimeout(nextQueued, 250);
}

function nextQueued() {
  if (!$("sheet-wrap").hidden) return;
  const fn = queue.shift();
  if (fn) fn();
}

function enqueue(fn) {
  queue.push(fn);
  nextQueued();
}

$("sheet").addEventListener("click", (e) => {
  const btn = e.target.closest("button, [data-close]");
  if (!btn || btn.disabled) return;
  if (btn.hasAttribute("data-close")) {
    closeSheet();
    return;
  }
  for (const a of btn.attributes) {
    if (!a.name.startsWith("data-")) continue;
    const fn = sheetCtx?.on?.[a.name.slice(5)];
    if (fn) {
      sfx.click();
      fn(a.value, btn);
      return;
    }
  }
});
$("sheet-wrap").addEventListener("pointerdown", (e) => {
  if (e.target === $("sheet-wrap")) closeSheet();
});

// ============================================================================ actions

/** Run a rule; on failure show why. Returns the result. */
function act(fn, ...args) {
  const r = fn(state, ...args);
  if (!r.ok) {
    sfx.error();
    toast(r.reason, { iconId: "lock" });
  }
  return r;
}

function rewards(r, from) {
  if (r.coins > 0) fly("coin", from, $("coin-pill"), Math.ceil(r.coins / 6));
  if (r.xp > 0) fly("xp", from, $("avatar"), Math.ceil(r.xp / 4));
  if (r.levels?.length) {
    const lv = [...r.levels];
    setTimeout(() => enqueue(() => panels.levelUp(G, lv)), 900);
  }
  afterAction();
}

function afterAction() {
  for (const a of F.checkAchievements(state)) {
    setTimeout(() => {
      toast(`Thành tích: ${a.name} (+${a.reward} xu)`, { tone: "gold", iconId: "trophy" });
      sfx.cash();
    }, 500);
  }
  updateHud();
  if (sheetCtx?.refresh) sheetCtx.refresh();
}

const T = (o) => ({ x: o.x + 0.5, y: o.y + 0.5 });

/**
 * Harvests in quick succession read as one run: the sound climbs, the ring of
 * light opens wider, and from the third one a word comes up over the field.
 */
const CHAIN_WORDS = [[3, "Ngon!"], [5, "Tay thoăn thoắt!"], [8, "Bội thu!"], [12, "Cả cánh đồng!"]];
let chain = 0;
let chainAt = 0;

function doHarvest(o) {
  const id = o.crop.id;
  const r = act(F.harvest, o.id);
  if (!r.ok) return false;
  const t = performance.now();
  chain = t - chainAt < 1400 ? chain + 1 : 1;
  chainAt = t;
  const heat = Math.min(1, (chain - 1) / 8);
  scene.popCrop(o.x, o.y, id, t);
  scene.ring(o.x + 0.5, o.y + 0.5, { max: 66 + heat * 34, life: 0.5 + heat * 0.14 });
  scene.burst(o.x + 0.5, o.y + 0.5, 20, "leaf", 10 + Math.round(heat * 8));
  scene.burst(o.x + 0.5, o.y + 0.5, 30, "spark", 6 + Math.round(heat * 6));
  scene.text(o.x + 0.5, o.y + 0.5, 60, `+${r.n}`, "#fff6b0", 26 + heat * 12);
  const word = CHAIN_WORDS.filter(([n]) => chain === n).at(-1);
  if (word) scene.text(o.x + 0.5, o.y + 0.5, 164, word[1], "#ffd45a", 30 + heat * 12);
  sfx.harvest(chain - 1);
  const from = screenOfObj(o, 40);
  fly(id, from, $("barn-btn"), r.n);
  rewards(r, from);
  return true;
}

function doPlant(o) {
  const r = act(F.plant, o.id, ui.seed);
  if (!r.ok) return false;
  scene.animate(o.id, "plant", performance.now());
  scene.burst(o.x + 0.5, o.y + 0.5, 4, "dust", 6);
  scene.text(o.x + 0.5, o.y + 0.5, 40, `−${CROP.get(ui.seed).seed}`, "#ffd9b0");
  sfx.plant();
  afterAction();
  return true;
}

function doWater(o) {
  const r = act(F.water, o.id);
  if (!r.ok) return false;
  scene.burst(o.x + 0.5, o.y + 0.5, 30, "drop", 14);
  sfx.water();
  afterAction();
  return true;
}

/**
 * Tưới cả vườn (level 10): every thirsty plot in one action. The rules water them all at once;
 * the screen plays the splashes a beat apart so it reads as a pass along the rows, and a
 * 30-plot farm never lands every burst on one frame. Reduced motion lands them together.
 */
function doWaterAll(el = null) {
  const r = act(F.waterAll);
  if (!r.ok) return false;
  const step = prefs.reduced ? 0 : Math.min(80, 1200 / r.ids.length);
  const few = r.ids.length <= 6;
  r.ids.forEach((id, i) => {
    const o = state.objects.find((x) => x.id === id);
    if (!o) return;
    setTimeout(() => {
      scene.burst(o.x + 0.5, o.y + 0.5, 30, "drop", few ? 14 : 7);
      if (few) scene.ring(o.x + 0.5, o.y + 0.5, { max: 50, color: "170,220,255" });
      if (i % 3 === 0) sfx.water();
    }, i * step);
  });
  toast(`Đã tưới ${r.count} luống`, { tone: "good", iconId: "waterall" });
  afterAction();
  return true;
}

function doFert(o) {
  const r = act(F.fertilise, o.id);
  if (!r.ok) return false;
  scene.burst(o.x + 0.5, o.y + 0.5, 20, "spark", 10, ["#c9ff8a", "#8fdc6a", "#fff6b0"]);
  scene.burst(o.x + 0.5, o.y + 0.5, 6, "soil", 6);
  sfx.plant();
  rewards(r, screenOfObj(o));
  return true;
}

function doTill(x, y) {
  const r = act(F.till, x, y);
  if (!r.ok) return false;
  scene.animate(r.id, "plant", performance.now());
  scene.burst(x + 0.5, y + 0.5, 4, "soil", 14);
  scene.burst(x + 0.5, y + 0.5, 4, "dust", 8);
  sfx.till();
  rewards({ ...r, coins: 0 }, scene.screenOf(x + 0.5, y + 0.5, 10));
  return true;
}

function doPest(o) {
  const r = act(F.clearPest, o.id);
  if (!r.ok) return false;
  scene.burst(o.x + 0.5, o.y + 0.5, 36, "leaf", 8, ["#5dbb44", "#f2d23a"]);
  sfx.squash();
  rewards(r, screenOfObj(o, 36));
  return true;
}

function doWeed(o) {
  const r = act(F.clearWeed, o.id);
  if (!r.ok) return false;
  scene.burst(o.x + 0.5, o.y + 0.5, 10, o.type === "da" ? "dust" : "leaf", 12);
  sfx.pop();
  rewards(r, screenOfObj(o, 10));
  return true;
}

function doCollect(id, el = null) {
  const o = state.objects.find((x) => x.id === id);
  const r = act(F.collect, id);
  if (!r.ok) return false;
  scene.animate(id, "bounce", performance.now());
  scene.burst(o.x + 1, o.y + 1, 80, "spark", 12);
  sfx.harvest();
  if (o.kind === "pen" && o.type === "chuong-ga") sfx.cluck();
  const from = el ? centerOf(el) : screenOfObj(o, 90);
  for (const [item, n] of r.items) fly(item, from, $("barn-btn"), n);
  rewards(r, from);
  return true;
}

/**
 * Gom nhanh (level 10): the whole farm in one action. The rules do the gathering in one go;
 * the screen then plays each plot and building a beat apart, so it reads as a sweep across
 * the fields instead of a silent jump — and so a 40-plot farm never lands every burst on the
 * same frame. With reduced motion the whole sweep lands at once, like every other effect.
 */
function doQuickCollect(el = null) {
  const r = act(F.quickCollect);
  if (!r.ok) return false;
  const picks = r.picks;
  const step = prefs.reduced ? 0 : Math.min(90, 1500 / picks.length);
  const few = picks.length <= 6;
  const t0 = performance.now();
  picks.forEach((p, i) => {
    const o = state.objects.find((x) => x.id === p.id);
    if (!o) return;
    setTimeout(() => {
      const t = performance.now();
      if (p.kind === "plot") {
        scene.popCrop(o.x, o.y, p.items[0][0], t);
        scene.ring(o.x + 0.5, o.y + 0.5, { max: few ? 70 : 54 });
        scene.burst(o.x + 0.5, o.y + 0.5, 20, "leaf", few ? 10 : 5);
        scene.text(o.x + 0.5, o.y + 0.5, 60, `+${p.items[0][1]}`, "#fff6b0");
      } else {
        scene.animate(p.id, "bounce", t);
        scene.ring(o.x + 1, o.y + 1, { max: 92, color: "255,246,196" });
        scene.burst(o.x + 1, o.y + 1, 80, "spark", few ? 12 : 6);
      }
      if (t - t0 < 60 || i % 3 === 0) sfx.harvest(Math.min(7, i));
      const from = screenOfObj(o, p.kind === "plot" ? 40 : 90);
      for (const [item, n] of p.items) fly(item, from, $("barn-btn"), few ? n : Math.min(n, 2));
    }, i * step);
  });
  const what = [r.plots && `${r.plots} luống`, r.buildings && `${r.buildings} công trình`].filter(Boolean).join(" và ");
  toast(`Đã gom ${what}`, { tone: "good", iconId: "gather" });
  if (r.left) toast(`Kho đã đầy, còn ${r.left} chỗ chưa gom được`, { iconId: "lock" });
  rewards(r, el ? centerOf(el) : { x: innerWidth / 2, y: innerHeight * 0.55 });
  return true;
}

function centerOf(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

// ============================================================================ the game API for panels

const G = {
  get state() {
    return state;
  },
  prefs,
  sheet: openSheet,
  close: closeSheet,
  isYesterday,
  deliver(id, el) {
    const r = act(F.deliver, id);
    if (!r.ok) return;
    sfx.cash();
    toast("Giao hàng thành công", { tone: "good", iconId: "orders" });
    rewards(r, centerOf(el));
  },
  skipOrder(id) {
    if (act(F.skipOrder, id).ok) afterAction();
  },
  sell(id, n, el) {
    const r = act(F.sell, id, n);
    if (!r.ok) return;
    sfx.cash();
    rewards(r, centerOf(el));
  },
  buySupply(n) {
    const r = act(F.buyItem, "phan-bon", n);
    if (!r.ok) return;
    sfx.coin();
    toast(`Đã mua ${n} phân bón`, { tone: "good", iconId: "fert" });
    afterAction();
    panels.shop(G, "supplies");
  },
  chooseSeed(id) {
    ui.seed = id;
    setTool("seed");
    closeSheet();
    toast(`Chạm hoặc kéo qua các luống trống để gieo ${CROP.get(id).name}`, { iconId: id });
  },
  startPlacing(kind, type) {
    closeSheet();
    startPlacing(kind, type);
  },
  showLand() {
    closeSheet();
    const s = ui.signs[0];
    if (s) {
      scene.focus(s.px * 4 + 2, s.py * 4 + 2);
      scene.zoomTo(0.55);
    }
    toast("Chạm vào biển gỗ để khai hoang", { iconId: "land" });
  },
  feed(id) {
    const o = state.objects.find((x) => x.id === id);
    const r = act(F.feed, id);
    if (!r.ok) return;
    scene.animate(id, "bounce", performance.now());
    scene.burst(o.x + 1, o.y + 1, 10, "dust", 10, ["#f2c64f", "#e2b955"]);
    if (o.type === "chuong-ga") sfx.cluck();
    else sfx.pop();
    rewards(r, screenOfObj(o, 40));
  },
  collect: (id, el) => doCollect(id, el),
  buyAnimal(id) {
    const o = state.objects.find((x) => x.id === id);
    const r = act(F.buyAnimal, id);
    if (!r.ok) return;
    sfx.build();
    scene.burst(o.x + 1, o.y + 1, 30, "spark", 14);
    toast(`Có thêm ${PEN.get(o.type).animal.name}`, { tone: "good", iconId: PEN.get(o.type).product });
    rewards({ ...r, coins: 0 }, screenOfObj(o, 40));
  },
  craft(id, recipe) {
    const o = state.objects.find((x) => x.id === id);
    const r = act(F.craft, id, recipe);
    if (!r.ok) return;
    scene.animate(id, "bounce", performance.now());
    sfx.pop();
    scene.burst(o.x + 1, o.y + 1, 90, "smoke", 4);
    afterAction();
  },
  claimDaily(el) {
    const r = act(F.claimDaily, todayStr());
    if (!r.ok) return;
    sfx.cash();
    confetti();
    fly("fert", centerOf(el), $("dock"), r.fert);
    rewards(r, centerOf(el));
    closeSheet();
  },
  expand(p) {
    const r = act(F.expand, p);
    if (!r.ok) return;
    closeSheet();
    scene.invalidate();
    sfx.build();
    confetti();
    const px = p % 4, py = Math.floor(p / 4);
    for (let i = 0; i < 6; i++) scene.burst(px * 4 + Math.random() * 4, py * 4 + Math.random() * 4, 6, "leaf", 6);
    toast("Đã khai hoang thêm đất mới", { tone: "good", iconId: "land" });
    rewards({ ...r, coins: 0 }, scene.screenOf(px * 4 + 2, py * 4 + 2, 20));
  },
  setPref(key, v) {
    prefs[key] = v;
    save("prefs", prefs);
    applyPrefs();
  },
  rename(name) {
    state.name = cleanName(name);
    persist();
    updateHud();
  },
  confirmReset: () => panels.confirmReset(G),
  reset() {
    remove("farm");
    location.reload();
  },
};

// ============================================================================ tools

const TOOLS = [
  ["hand", "hand", "Tay", "Thu hoạch, bắt sâu, nhổ cỏ, mở chuồng"],
  ["hoe", "hoe", "Cuốc", "Làm luống mới trên bãi cỏ"],
  ["seed", "seed", "Gieo", "Gieo hạt vào luống trống"],
  ["water", "water", "Tưới", "Tưới nước: cây lớn nhanh hơn"],
  ["fert", "fert", "Bón", "Bón phân: lớn nhanh, thêm sản lượng"],
  ["move", "move", "Sắp xếp", "Di chuyển công trình và đồ trang trí"],
];

function renderDock() {
  $("dock").innerHTML = TOOLS.map(([id, ic, label, tip], i) => `<button class="tool${ui.tool === id ? " on" : ""}" data-tool="${id}" title="${tip} (${i + 1})" aria-pressed="${ui.tool === id}">
    <span class="pi">${icon(ic)}</span><small>${label}</small>
    ${id === "fert" ? `<span class="count">${F.have(state, "phan-bon")}</span>` : ""}
    ${id === "seed" ? `<span class="chosen">${icon(ui.seed)}</span>` : ""}</button>`).join("");
}

$("dock").addEventListener("click", (e) => {
  const b = e.target.closest("[data-tool]");
  if (!b) return;
  sfx.click();
  setTool(b.dataset.tool === ui.tool && b.dataset.tool !== "hand" ? "hand" : b.dataset.tool);
});

function setTool(t) {
  cancelPlacing();
  ui.tool = t;
  renderDock();
  renderSeedTray();
  $("world").classList.toggle("tool-cursor", t !== "hand");
  if (t === "move") actionBar("Chạm vào công trình hoặc đồ trang trí để di chuyển", [["Xong", "done", ""]]);
  else hideBar();
}

function renderSeedTray() {
  const tray = $("seed-tray");
  if (ui.tool !== "seed" || ui.placing) {
    tray.hidden = true;
    return;
  }
  tray.hidden = false;
  tray.innerHTML = CROPS.map((c) => {
    const locked = c.level > state.level;
    return `<button class="seed${c.id === ui.seed ? " on" : ""}${locked ? " locked" : ""}" data-seed="${c.id}" ${locked ? "disabled" : ""} title="${esc(c.name)}: ${duration(c.time * 1000)}">
      ${locked ? `<span class="lock">Cấp ${c.level}</span>` : ""}<span class="pi">${icon(c.id)}</span><b>${esc(c.name)}</b>
      <span><span class="pi">${icon("coin")}</span>${c.seed} · ${duration(c.time * 1000)}</span></button>`;
  }).join("");
}

$("seed-tray").addEventListener("click", (e) => {
  const b = e.target.closest("[data-seed]");
  if (!b || b.disabled) return;
  sfx.click();
  ui.seed = b.dataset.seed;
  renderSeedTray();
  renderDock();
});

let barHandlers = {};
function actionBar(text, buttons) {
  const bar = $("action-bar");
  bar.hidden = false;
  barHandlers = {};
  bar.innerHTML = `<span>${esc(text)}</span>${buttons.map(([label, key, tone]) => `<button class="btn small ${tone}" data-bar="${key}">${esc(label)}</button>`).join("")}`;
  $("seed-tray").hidden = true;
}
function hideBar() {
  $("action-bar").hidden = true;
}
$("action-bar").addEventListener("click", (e) => {
  const b = e.target.closest("[data-bar]");
  if (!b) return;
  sfx.click();
  const k = b.dataset.bar;
  if (k === "done" || k === "cancel") {
    cancelPlacing();
    if (ui.tool === "move" && k === "done") setTool("hand");
    else if (ui.tool === "move") actionBar("Chạm vào công trình hoặc đồ trang trí để di chuyển", [["Xong", "done", ""]]);
  } else if (k === "place") placeGhost();
  else if (k === "sell") sellMoving();
});

// ---------------------------------------------------------------- placing & moving

function startPlacing(kind, type) {
  const def = PEN.get(type) ?? FACTORY.get(type) ?? DECO.get(type);
  if (state.coins < def.cost) {
    sfx.error();
    toast(`Cần ${def.cost} xu để mua ${def.name}`, { iconId: "coin" });
    return;
  }
  const size = kind === "decor" ? 1 : 2;
  const spot = F.findFreeSpot(state, size, centreTile()) ?? { x: 6, y: 6 };
  ui.placing = { kind, type, size };
  ui.ghost = { obj: { kind, type }, x: spot.x, y: spot.y, size, ok: F.canPlace(state, spot.x, spot.y, size) };
  scene.focus(spot.x + size / 2, spot.y + size / 2);
  actionBar(`Đặt ${def.name} (${def.cost} xu)`, [["Hủy", "cancel", "ghost"], ["Đặt", "place", "sun"]]);
}

function centreTile() {
  const r = $("world").getBoundingClientRect();
  return scene.pick(state, r.width / 2, r.height / 2).tile;
}

function placeGhost() {
  const g = ui.ghost;
  if (!g) return;
  if (ui.placing) {
    const r = act(F.build, ui.placing.type, g.x, g.y);
    if (!r.ok) return;
    sfx.build();
    scene.animate(r.id, "plant", performance.now());
    for (let i = 0; i < 3; i++) scene.burst(g.x + g.size / 2, g.y + g.size / 2, 10, "dust", 10);
    scene.burst(g.x + g.size / 2, g.y + g.size / 2, 60, "spark", 16);
    toast(`Đã xây ${(PEN.get(g.obj.type) ?? FACTORY.get(g.obj.type) ?? DECO.get(g.obj.type)).name}`, { tone: "good", iconId: "sparkle" });
    const from = scene.screenOf(g.x + g.size / 2, g.y + g.size / 2, 40);
    cancelPlacing();
    rewards({ ...r, coins: 0 }, from);
  } else if (ui.moving) {
    const r = act(F.move, ui.moving, g.x, g.y);
    if (!r.ok) return;
    scene.animate(ui.moving, "plant", performance.now());
    scene.burst(g.x + g.size / 2, g.y + g.size / 2, 4, "dust", 8);
    sfx.plant();
    cancelPlacing();
    actionBar("Chạm vào công trình hoặc đồ trang trí để di chuyển", [["Xong", "done", ""]]);
  }
}

function sellMoving() {
  const id = ui.moving;
  const o = state.objects.find((x) => x.id === id);
  const r = act(F.sellDecor, id);
  if (!r.ok) return;
  sfx.cash();
  scene.burst(o.x + 0.5, o.y + 0.5, 10, "dust", 10);
  cancelPlacing();
  rewards(r, scene.screenOf(o.x + 0.5, o.y + 0.5, 20));
  actionBar("Chạm vào công trình hoặc đồ trang trí để di chuyển", [["Xong", "done", ""]]);
}

function cancelPlacing() {
  ui.placing = null;
  ui.moving = null;
  ui.ghost = null;
  if (ui.tool !== "move") hideBar();
  renderSeedTray();
}

function pickUp(o) {
  ui.moving = o.id;
  const size = sizeOf(o);
  ui.ghost = { obj: { ...o }, x: o.x, y: o.y, size, ok: true };
  scene.animate(o.id, "bounce", performance.now());
  sfx.pop();
  const name = o.kind === "house" ? "Nhà" : (PEN.get(o.type) ?? FACTORY.get(o.type) ?? DECO.get(o.type))?.name ?? "Luống đất";
  const btns = [["Hủy", "cancel", "ghost"], ["Đặt", "place", "sun"]];
  if (o.kind === "decor") btns.splice(1, 0, [`Bán +${Math.floor(DECO.get(o.type).cost / 2)}`, "sell", "berry"]);
  actionBar(`Chọn chỗ mới cho ${name}`, btns);
}

function moveGhostTo(tile) {
  const g = ui.ghost;
  if (!g) return;
  const off = g.size === 2 ? 1 : 0;
  g.x = Math.max(0, Math.min(F.MAP - g.size, tile.x - off));
  g.y = Math.max(0, Math.min(F.MAP - g.size, tile.y - off));
  const ignore = ui.moving ? state.objects.find((o) => o.id === ui.moving) : null;
  g.ok = F.canPlace(state, g.x, g.y, g.size, ignore);
}

// ---------------------------------------------------------------- taps

function tipFor(o, sx, sy) {
  const tip = $("tip");
  let html = "";
  if (o.kind === "plot" && o.crop) {
    const c = CROP.get(o.crop.id);
    const k = o.crop.progress / (c.time * 1000);
    html = `<h4><span class="pi">${icon(c.id)}</span>${esc(c.name)}</h4>
      <p>${o.crop.pest ? "Có sâu — dùng tay bắt sâu" : `Chín sau ${duration(F.timeLeft(o.crop))}`}</p>
      <div class="bar"><i style="width:${(k * 100).toFixed(0)}%"></i></div>
      <div class="tags">${o.crop.watered ? `<span class="tag">Đã tưới</span>` : `<span class="tag bad">Chưa tưới</span>`}${o.crop.fert ? `<span class="tag fert">Đã bón phân</span>` : ""}</div>`;
  } else if (o.kind === "decor") {
    html = `<h4>${esc(DECO.get(o.type).name)}</h4><p>Dùng “Sắp xếp” để di chuyển.</p>`;
  } else return;
  tip.innerHTML = html;
  tip.style.left = `${sx}px`;
  tip.style.top = `${sy}px`;
  tip.hidden = false;
  clearTimeout(tipFor.t);
  tipFor.t = setTimeout(() => (tip.hidden = true), 2600);
}

function parcelAt(tile) {
  if (tile.x < 0 || tile.y < 0 || tile.x >= F.MAP || tile.y >= F.MAP) return -1;
  return Math.floor(tile.y / 4) * 4 + Math.floor(tile.x / 4);
}

function handTap(obj, tile, sx, sy) {
  if (!obj) {
    const p = parcelAt(tile);
    if (p >= 0 && !state.parcels[p]) {
      panels.expandPanel(G, p);
      return;
    }
    if (p >= 0) toast("Chọn Cuốc để làm luống mới ở đây", { iconId: "hoe" });
    return;
  }
  if (obj.kind === "plot") {
    if (obj.crop?.pest) doPest(obj);
    else if (F.isRipe(obj.crop)) doHarvest(obj);
    else if (!obj.crop) {
      setTool("seed");
      doPlant(obj);
    } else tipFor(obj, sx, sy - 30);
  } else if (obj.kind === "weed") doWeed(obj);
  else if (obj.kind === "pen") {
    if (obj.ready) doCollect(obj.id);
    else panels.penPanel(G, obj);
  } else if (obj.kind === "factory") {
    if (obj.done.length) doCollect(obj.id);
    else panels.factoryPanel(G, obj);
  } else if (obj.kind === "house") panels.achievements(G);
  else if (obj.kind === "decor") tipFor(obj, sx, sy - 40);
}

/** What the current tool would do to this target, or null. Used for both taps and swipes. */
function toolAction(obj, tile, swipe) {
  const t = ui.tool;
  if (t === "hand" && swipe) {
    if (obj?.kind === "plot" && obj.crop?.pest) return () => doPest(obj);
    if (obj?.kind === "plot" && F.isRipe(obj.crop)) return () => doHarvest(obj);
    if (obj?.kind === "weed") return () => doWeed(obj);
    return null;
  }
  if (t === "hoe" && !obj && F.isUnlocked(state, tile.x, tile.y)) return () => doTill(tile.x, tile.y);
  if (t === "seed" && obj?.kind === "plot" && !obj.crop) return () => doPlant(obj);
  if (t === "water" && obj?.kind === "plot" && obj.crop && !obj.crop.watered && !F.isRipe(obj.crop)) return () => doWater(obj);
  if (t === "fert" && obj?.kind === "plot" && obj.crop && !obj.crop.fert && !F.isRipe(obj.crop)) return () => doFert(obj);
  return null;
}

function tap(sx, sy) {
  const { tile, obj } = scene.pick(state, sx, sy);
  if (ui.ghost) {
    const g = ui.ghost;
    const off = g.size === 2 ? 1 : 0;
    if (g.ok && tile.x - off === g.x && tile.y - off === g.y) placeGhost();
    else moveGhostTo(tile);
    return;
  }
  if (ui.tool === "move") {
    if (obj && obj.kind !== "weed") pickUp(obj);
    return;
  }
  // signs on wild land
  for (const s of ui.signs) {
    const p = scene.screenOf(s.px * 4 + 2, s.py * 4 + 2, 60);
    if (Math.abs(sx - p.x) < 50 * scene.cam.z + 10 && Math.abs(sy - p.y) < 30 * scene.cam.z + 10) {
      panels.expandPanel(G, s.py * 4 + s.px);
      return;
    }
  }
  const a = toolAction(obj, tile, false);
  if (a) a();
  else handTap(obj, tile, sx, sy);
}

// ---------------------------------------------------------------- pointer input

const pointers = new Map();
let gesture = null;
const canvas = $("world");

canvas.addEventListener("pointerdown", (e) => {
  if (!state) return;
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  $("tip").hidden = true;
  if (pointers.size === 1) {
    const hit = scene.pick(state, e.clientX, e.clientY);
    gesture = { mode: "wait", x0: e.clientX, y0: e.clientY, last: { x: e.clientX, y: e.clientY }, hit, tiles: new Set() };
  } else if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    gesture = { mode: "pinch", d: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  }
});

canvas.addEventListener("pointermove", (e) => {
  if (!state) return;
  if (!pointers.has(e.pointerId)) {
    // mouse hover
    if (e.pointerType === "mouse") {
      const { tile } = scene.pick(state, e.clientX, e.clientY);
      if (ui.ghost && !gesture) moveGhostTo(tile);
      ui.hover = { x: tile.x, y: tile.y };
      ui.showHover = ui.tool !== "hand" && !ui.ghost && tile.x >= 0 && tile.y >= 0 && tile.x < F.MAP && tile.y < F.MAP;
      ui.hoverOk = F.isUnlocked(state, tile.x, tile.y);
    }
    return;
  }
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (!gesture) return;
  if (gesture.mode === "pinch" && pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    scene.zoomAt(d / gesture.d, mid.x, mid.y);
    scene.panBy(mid.x - gesture.mid.x, mid.y - gesture.mid.y);
    gesture.d = d;
    gesture.mid = mid;
    return;
  }
  const dx = e.clientX - gesture.last.x, dy = e.clientY - gesture.last.y;
  if (gesture.mode === "wait" && Math.hypot(e.clientX - gesture.x0, e.clientY - gesture.y0) > 8) {
    const first = toolAction(gesture.hit.obj, gesture.hit.tile, true);
    if (first && !ui.ghost) {
      gesture.mode = "swipe";
      gesture.tiles.add(`${gesture.hit.tile.x},${gesture.hit.tile.y}`);
      first();
    } else if (ui.ghost && gesture.hit.tile.x === ui.ghost.x + (ui.ghost.size === 2 ? 1 : 0) && gesture.hit.tile.y === ui.ghost.y + (ui.ghost.size === 2 ? 1 : 0)) {
      gesture.mode = "drag-ghost";
    } else {
      gesture.mode = "pan";
      canvas.classList.add("dragging");
    }
  }
  if (gesture.mode === "pan") scene.panBy(dx, dy);
  else if (gesture.mode === "drag-ghost") moveGhostTo(scene.pick(state, e.clientX, e.clientY).tile);
  else if (gesture.mode === "swipe") {
    const hit = scene.pick(state, e.clientX, e.clientY);
    const key = `${hit.tile.x},${hit.tile.y}`;
    if (!gesture.tiles.has(key)) {
      gesture.tiles.add(key);
      toolAction(hit.obj, hit.tile, true)?.();
    }
  }
  gesture.last = { x: e.clientX, y: e.clientY };
});

function endPointer(e) {
  pointers.delete(e.pointerId);
  canvas.classList.remove("dragging");
  if (!gesture) return;
  if (gesture.mode === "wait" && pointers.size === 0) {
    unlock(prefs.music);
    tap(e.clientX, e.clientY);
  }
  if (pointers.size === 0) gesture = null;
  else if (gesture.mode === "pinch") gesture = { mode: "pan-rest", last: [...pointers.values()][0] };
}
canvas.addEventListener("pointerup", endPointer);
canvas.addEventListener("pointercancel", endPointer);
canvas.addEventListener("pointerleave", () => {
  ui.showHover = false;
});
canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  scene.zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY);
}, { passive: false });

$("zoom-in").onclick = () => scene.zoomTo(scene.cam.z * 1.25);
$("zoom-out").onclick = () => scene.zoomTo(scene.cam.z / 1.25);

document.addEventListener("keydown", (e) => {
  if (!state || e.target.tagName === "INPUT") return;
  const k = e.key;
  if (k === "Escape") {
    if (!$("sheet-wrap").hidden) closeSheet();
    else if (ui.ghost) {
      cancelPlacing();
      if (ui.tool === "move") setTool("move");
    } else setTool("hand");
    return;
  }
  if (!$("sheet-wrap").hidden) return;
  if (/^[1-6]$/.test(k)) setTool(TOOLS[Number(k) - 1][0]);
  else if (k === "o" || k === "O") panels.orders(G);
  else if (k === "b" || k === "B") panels.shop(G);
  else if (k === "k" || k === "K") panels.barn(G);
  else if ((k === "t" || k === "T") && F.hasWaterAll(state)) doWaterAll($("water-btn"));
  else if ((k === "g" || k === "G") && F.hasQuickCollect(state)) doQuickCollect($("gather-btn"));
  else if (k === "+" || k === "=") scene.zoomTo(scene.cam.z * 1.25);
  else if (k === "-" || k === "_") scene.zoomTo(scene.cam.z / 1.25);
  else if (k === "Enter" && ui.ghost) placeGhost();
  else {
    const step = 60;
    const m = { ArrowLeft: [step, 0], a: [step, 0], ArrowRight: [-step, 0], d: [-step, 0], ArrowUp: [0, step], w: [0, step], ArrowDown: [0, -step], s: [0, -step] }[k];
    if (m) {
      scene.panBy(m[0], m[1]);
      e.preventDefault();
    }
  }
});

// ============================================================================ HUD

const ringSvg = (k) => `<svg class="ring" viewBox="0 0 58 58"><circle cx="29" cy="29" r="26" fill="#fff" stroke="#eadcc0" stroke-width="5"/>
  <circle cx="29" cy="29" r="26" fill="none" stroke="url(#xpg)" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(2 * Math.PI * 26).toFixed(1)}" stroke-dashoffset="${((1 - k) * 2 * Math.PI * 26).toFixed(1)}"/>
  <defs><linearGradient id="xpg"><stop offset="0" stop-color="#9be27a"/><stop offset="1" stop-color="#3fa52c"/></linearGradient></defs></svg>`;

let hudLevel = -1;
function updateHud() {
  if (!state) return;
  const k = F.levelProgress(state);
  const next = F.xpToReach(state.level + 1);
  $("xp-fill").style.width = `${(k * 100).toFixed(1)}%`;
  $("xp-text").textContent = state.level >= F.MAX_LEVEL ? "Cấp tối đa" : `${num(state.xp)} / ${num(next)}`;
  if (hudLevel !== state.level || !$("avatar").firstChild) {
    $("avatar").innerHTML = `${ringSvg(k)}<span class="face">${portrait("be-com")}</span><span class="lvl" id="lvl">${state.level}</span>`;
    hudLevel = state.level;
  } else {
    const ring = $("avatar").querySelector("svg.ring circle:nth-child(2)");
    ring?.setAttribute("stroke-dashoffset", ((1 - k) * 2 * Math.PI * 26).toFixed(1));
  }
  $("farm-name").textContent = state.name || "Nông trại của bạn";
  const ready = state.orders.filter((o) => o.items && F.canDeliver(state, o)).length;
  $("orders-badge").hidden = !ready;
  $("orders-badge").textContent = ready;
  $("gift-btn").hidden = !F.canClaimDaily(state, todayStr());
  updateGather();
  updateWaterAll();
  const fertCount = $("dock").querySelector(".tool[data-tool=fert] .count");
  if (fertCount) fertCount.textContent = F.have(state, "phan-bon");
  // signs on land that could be bought next
  const c = F.expandCost(state);
  ui.signs = [];
  for (let p = 0; p < 16; p++) {
    if (state.parcels[p]) continue;
    const px = p % 4, py = Math.floor(p / 4);
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
      const x = px + dx, y = py + dy;
      return x >= 0 && y >= 0 && x < 4 && y < 4 && state.parcels[y * 4 + x];
    });
    if (near && state.level >= c.level) ui.signs.push({ px, py, ok: state.level >= c.level && state.coins >= c.coins, label: state.level >= c.level ? `${num(c.coins)} xu` : `Cấp ${c.level}` });
  }
}

/** Tưới cả vườn: hidden below level 10; from there it counts the plots still thirsty. */
function updateWaterAll() {
  const btn = $("water-btn");
  btn.hidden = !F.hasWaterAll(state);
  if (btn.hidden) return;
  const n = F.thirstyPlots(state).length;
  btn.setAttribute("aria-disabled", String(!n));
  btn.classList.toggle("off", !n);
  btn.title = n ? `Tưới cả vườn: ${n} luống đang khát (T)` : "Cả vườn đã đủ nước (T)";
  $("water-badge").hidden = !n;
  $("water-badge").textContent = n;
}

/** Gom nhanh is not in the HUD at all below level 10; from there it says what it would gather. */
function updateGather() {
  const btn = $("gather-btn");
  btn.hidden = !F.hasQuickCollect(state);
  if (btn.hidden) return;
  const ready = F.quickReady(state);
  const can = ready.filter((t) => t.room);
  // Inert rather than `disabled`: it still takes a tap, and the tap says why nothing happened
  // (a tooltip alone would never reach a phone).
  btn.setAttribute("aria-disabled", String(!can.length));
  btn.classList.toggle("off", !can.length);
  const plots = can.filter((t) => t.kind === "plot").length;
  const why = ready.length
    ? `Kho đã đầy — bán bớt hàng rồi gom tiếp (${ready.length} chỗ đang chờ)`
    : "Chưa có gì để gom";
  btn.title = can.length
    ? `Gom nhanh: ${[plots && `${plots} luống`, can.length - plots && `${can.length - plots} công trình`].filter(Boolean).join(" và ")} (G)`
    : `${why} (G)`;
  $("gather-badge").hidden = !can.length;
  $("gather-badge").textContent = can.length;
}

function tickHud(light, weather) {
  if (Math.round(shownCoins) !== state.coins) {
    shownCoins += (state.coins - shownCoins) * 0.15;
    if (Math.abs(state.coins - shownCoins) < 0.6) shownCoins = state.coins;
    $("coins").textContent = num(shownCoins);
  }
  const wIcon = light.night > 0.5 ? "moon" : weather === "rain" ? "rain" : weather === "cloud" ? "cloud" : "sun";
  if ($("weather-icon").dataset.w !== wIcon) {
    $("weather-icon").dataset.w = wIcon;
    $("weather-icon").innerHTML = icon(wIcon);
  }
  const name = weather === "rain" ? `${light.name} · Mưa` : light.name;
  if ($("time-text").textContent !== name) $("time-text").textContent = name;
}

$("orders-btn").onclick = () => { sfx.click(); panels.orders(G); };
$("shop-btn").onclick = () => { sfx.click(); panels.shop(G); };
$("barn-btn").onclick = () => { sfx.click(); panels.barn(G); };
$("trophy-btn").onclick = () => { sfx.click(); panels.achievements(G); };
$("profile-btn").onclick = () => { sfx.click(); panels.achievements(G); };
$("settings-btn").onclick = () => { sfx.click(); panels.settings(G); };
$("gift-btn").onclick = () => { sfx.click(); panels.daily(G, todayStr()); };
$("water-btn").onclick = () => { sfx.click(); doWaterAll($("water-btn")); };
$("gather-btn").onclick = () => { sfx.click(); doQuickCollect($("gather-btn")); };

function applyPrefs() {
  setSound(prefs.sound);
  setMusic(prefs.music && !!state);
  ui.reducedMotion = prefs.reduced;
  document.body.classList.toggle("reduced", prefs.reduced);
}

// ============================================================================ loop

function phaseAt(t) {
  if (params.has("phase")) return Number(params.get("phase")) % 1;
  // each farm's first day starts in the morning
  return ((((t - (state?.created ?? 0)) / DAY_MS + 0.1) % 1) + 1) % 1;
}

let lastPanelRefresh = 0;
function frame() {
  const t = now();
  if (state) {
    if (t > state.time) F.advance(state, t - state.time);
    ui.phase = phaseAt(t);
    const view = params.get("weather") || (params.has("demo") ? "sun" : null);
    const { light, weather } = scene.render(state, { ...ui, weather: view || undefined }, performance.now());
    tickHud(light, view || weather);
    if (performance.now() - lastSave > 4000) persist();
    if (sheetCtx?.refresh && performance.now() - lastPanelRefresh > 1000) {
      lastPanelRefresh = performance.now();
      sheetCtx.refresh();
    }
    if (performance.now() - (frame.hud ?? 0) > 500) {
      frame.hud = performance.now();
      updateHud();
    }
  }
  requestAnimationFrame(frame);
}

window.addEventListener("pagehide", persist);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) persist();
  else if (state) {
    const r = F.catchUp(state, now());
    if (r.away > 90e3) enqueue(() => panels.welcome(G, r));
  }
});

// ============================================================================ start

function startGame(fresh, name = "") {
  if (fresh) {
    state = F.newGame({ seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0, now: now(), name });
    ui.seed = "rau-muong";
  }
  shownCoins = state.coins;
  $("coins").textContent = num(state.coins);
  persist();
  for (const id of ["hud", "side", "zoom", "dock"]) $(id).hidden = false;
  fillIcons();
  renderDock();
  updateHud();
  applyPrefs();
  const z = window.innerWidth < 640 ? 0.72 : 0.95;
  scene.focus(7.6, 7.2, z * 0.6);
  scene.zoomTo(z);
  if (fresh) {
    setTimeout(() => toast("Chạm vào luống rau đã chín để thu hoạch", { iconId: "hand" }), 1200);
  }
  if (F.canClaimDaily(state, todayStr()) && !params.has("demo")) setTimeout(() => enqueue(() => panels.daily(G, todayStr())), fresh ? 45000 : 600);
}

function showTitle() {
  const title = $("title");
  const existing = loadRaw("farm");
  const saved = existing ? restore(existing) : null;
  title.hidden = false;
  title.innerHTML = `${titleScene()}
    <div class="title-card">
      <h1 class="logo" data-text="Đồng Vui">Đồng Vui</h1>
      <p class="tagline">Nông trại vui vẻ của Bé Cốm</p>
      <div class="start-box">
        ${saved ? `<button class="btn sun play" id="continue">Vào nông trại</button>
          <p style="margin:0;font-weight:500;color:var(--muted)">${esc(saved.name || "Nông trại của bạn")} · Cấp ${saved.level} · ${num(saved.coins)} xu</p>
          <button class="btn ghost small" id="new-farm">Lập nông trại mới</button>`
        : `<label for="farm-input">Đặt tên cho nông trại</label>
          <input class="field" id="farm-input" maxlength="18" placeholder="Ví dụ: Vườn nhà Cốm" autocomplete="off">
          <button class="btn sun play" id="start">Bắt đầu trồng trọt</button>`}
      </div>
    </div>
    <footer>Vẽ hoàn toàn bằng code · Nhạc và âm thanh tổng hợp · Không cần cài đặt</footer>`;
  const go = (fresh, name) => {
    unlock(prefs.music);
    sfx.harvest();
    title.style.transition = "opacity .6s, transform .8s";
    title.style.opacity = "0";
    title.style.transform = "scale(1.12)";
    setTimeout(() => {
      title.hidden = true;
      title.style.cssText = "";
    }, 800);
    if (!fresh) {
      state = saved;
      const r = F.catchUp(state, now());
      startGame(false);
      if (r.away > 90e3) enqueue(() => panels.welcome(G, r));
    } else startGame(true, name);
  };
  if (saved) {
    $("continue").onclick = () => go(false);
    $("new-farm").onclick = () => {
      remove("farm");
      showTitle();
    };
  } else {
    const input = $("farm-input");
    $("start").onclick = () => go(true, input.value);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") go(true, input.value);
    });
  }
}

state = null;
if (DEBUG) {
  window.__farm = {
    get state() {
      return state;
    },
    skip(minutes) {
      clockOffset += minutes * 60e3;
    },
    coins(n) {
      state.coins = n;
      updateHud();
    },
    xp(n) {
      rewards({ xp: n, levels: F.addXp(state, n) }, { x: innerWidth / 2, y: innerHeight / 2 });
    },
    G,
    ui,
    scene,
    F,
  };
}

if (params.has("demo")) {
  // A grown showcase farm that is never saved: ?demo
  state = demoFarm(now());
  startGame(false);
} else if (params.has("play")) {
  // Skip the title (screenshots, demos): ?play or ?play&debug
  const existing = loadRaw("farm");
  state = existing ? restore(existing) : null;
  if (state) F.catchUp(state, now());
  startGame(!state, "Vườn nhà Cốm");
} else showTitle();
fillIcons();
requestAnimationFrame(frame);

