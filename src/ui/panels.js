// The panels that slide up over the farm: orders, shop, barn, pens, workshops, achievements,
// settings, the daily gift, level ups and the welcome-back card. Each takes the game API `G`.

import {
  ACHIEVEMENTS, CROPS, DECOR, FACTORIES, FACTORY, FEATURES, GOODS, ITEMS, NPCS, PEN, PENS, QUICK_LEVEL, RECIPE, RECIPES, WATER_ALL_LEVEL,
} from "../core/data.js";
import {
  canClaimDaily, canDeliver, countKind, dailyReward, expandCost, factorySlots, have, levelProgress, maxPlots, statValue,
  xpToReach,
} from "../core/farm.js";
import { duration, esc, num } from "../core/text.js";
import { cropThumb, thumbnail } from "./art.js";
import { icon, portrait } from "./icons.js";

const thumbs = new Map();
export function thumb(kind, type) {
  const key = `${kind}:${type}`;
  if (!thumbs.has(key)) thumbs.set(key, kind === "crop" ? cropThumb(type) : thumbnail(kind, type));
  return thumbs.get(key);
}

const pi = (id, cls = "pi") => `<span class="${cls}">${icon(id)}</span>`;
const price = (n, id = "coin") => `<span class="price">${pi(id)}${num(n)}</span>`;
const xpTag = (n) => `<span class="price">${pi("xp")}${num(n)}</span>`;

function head(G, { iconId, title, sub = "", tone = "" }) {
  return `<header class="sheet-head ${tone}">${pi(iconId)}<h2 id="sheet-title">${title}${sub ? `<small>${sub}</small>` : ""}</h2>
    <button class="close" data-close aria-label="Đóng">×</button></header>`;
}

function needs(G, list) {
  return `<div class="needs">${list.map(([id, n]) => {
    const h = have(G.state, id);
    return `<span class="need${h >= n ? " ok" : ""}" title="${esc(ITEMS.get(id).name)}">${pi(id)}${Math.min(h, n)}/${n}</span>`;
  }).join("")}</div>`;
}

// ------------------------------------------------------------------ orders

export function orders(G) {
  const s = G.state;
  const npc = (id) => NPCS.find((n) => n.id === id) ?? NPCS[0];
  const body = s.orders.map((o, i) => {
    if (!o.items) {
      return `<article class="order waiting" style="animation-delay:${i * 0.05}s"><span class="face">${portrait("anh-hai")}</span>
        <div class="who"><b>Khách đang tới…</b><q>Còn ${duration(o.waitUntil - s.time)}</q></div></article>`;
    }
    const ok = canDeliver(s, o);
    const n = npc(o.npc);
    return `<article class="order${ok ? " ready" : ""}" style="animation-delay:${i * 0.05}s">
      <span class="face">${portrait(n.id)}</span>
      <div class="who"><b>${esc(n.name)}</b><q>${esc(n.line)}</q>${needs(G, o.items)}</div>
      <div class="reward">
        <span class="statline">${price(o.coins)}${xpTag(o.xp)}</span>
        <span class="acts"><button class="btn small ghost" data-skip="${o.id}" aria-label="Bỏ qua đơn">✕</button>
        <button class="btn small${ok ? " sun" : ""}" data-deliver="${o.id}" ${ok ? "" : "disabled"}>Giao hàng</button></span>
      </div></article>`;
  }).join("");
  G.sheet(`${head(G, { iconId: "orders", title: "Bảng đơn hàng", sub: "Bà con trong làng cần hàng của bạn", tone: "wood" })}
    <div class="sheet-body"><div class="list">${body}</div></div>`, {
    refresh: () => orders(G),
    on: {
      deliver: (id, el) => G.deliver(Number(id), el),
      skip: (id) => G.skipOrder(Number(id)),
    },
  });
}

// ------------------------------------------------------------------ shop

const TABS = [
  ["seeds", "seed", "Hạt giống"],
  ["pens", "barn", "Vật nuôi"],
  ["factories", "shop", "Xưởng"],
  ["decor", "sparkle", "Trang trí"],
  ["supplies", "fert", "Vật tư"],
  ["land", "land", "Đất đai"],
];

export function shop(G, tab = "seeds") {
  const s = G.state;
  let body = "";
  const lock = (lvl) => (lvl > s.level ? ` locked" data-lock="Cấp ${lvl}` : "");
  if (tab === "seeds") {
    body = `<div class="grid">${CROPS.map((c) => `
      <button class="card${lock(c.level)}" data-seed="${c.id}" ${c.level > s.level ? "disabled" : ""}>
        <img src="${thumb("crop", c.id)}" alt=""><h3>${esc(c.name)}</h3>
        <p class="row">${pi("clock")}${duration(c.time * 1000)} · thu ${c.yield}</p>
        <div class="row">${price(c.seed)}<span>→</span>${price(c.value * c.yield)}</div></button>`).join("")}</div>`;
  } else if (tab === "pens" || tab === "factories" || tab === "decor") {
    const list = tab === "pens" ? PENS : tab === "factories" ? FACTORIES : DECOR;
    const kind = tab === "pens" ? "pen" : tab === "factories" ? "factory" : "decor";
    body = `<div class="grid">${list.map((d) => {
      const owned = kind !== "decor" && countKind(s, kind, d.id) > 0;
      const can = d.level <= s.level && !owned;
      return `<button class="card${lock(d.level)}" data-build="${kind}:${d.id}" ${can ? "" : "disabled"}>
        ${owned ? `<span class="owned">Đã có</span>` : ""}
        <img src="${thumb(kind, d.id)}" alt=""><h3>${esc(d.name)}</h3>
        ${d.blurb ? `<p>${esc(d.blurb)}</p>` : d.scare ? `<p>Đuổi sâu quanh 2 ô</p>` : d.light ? `<p>Sáng lung linh về đêm</p>` : ""}
        <div class="row">${price(d.cost)}</div></button>`;
    }).join("")}</div>`;
  } else if (tab === "supplies") {
    const f = GOODS.find((g) => g.id === "phan-bon");
    body = `<div class="grid"><div class="card">${pi("fert", "pi big")}<h3>Phân bón</h3>
      <p>Bón vào luống: cây lớn nhanh hơn và cho thêm 1 nông sản.</p><p>Đang có: <b>${have(s, "phan-bon")}</b></p>
      <div class="row"><button class="btn small" data-buy="1">Mua 1 · ${f.buy}</button><button class="btn small sun" data-buy="5">Mua 5 · ${f.buy * 5}</button></div></div>
      <div class="card">${pi("hoe", "pi big")}<h3>Luống đất</h3><p>Dùng Cuốc trên bãi cỏ để làm luống mới.</p>
      <p>Đang có <b>${countKind(s, "plot")}/${maxPlots(s.level)}</b> luống</p></div></div>`;
  } else if (tab === "land") {
    const c = expandCost(s);
    body = `<div class="panel-hero">${pi("land", "pi big")}<div><p>Mở rộng nông trại sang mảnh đất hoang bên cạnh. Mỗi mảnh rộng 4 × 4 ô.</p>
      <div class="statline">Lần tới: ${price(c.coins)} · cần cấp ${c.level}</div></div></div>
      <p class="center"><b>Chạm vào biển gỗ trên mảnh đất hoang</b> để khai hoang.</p>
      <div class="actions"><button class="btn sun" data-show-land>Xem đất hoang</button></div>`;
  }
  G.sheet(`${head(G, { iconId: "shop", title: "Cửa hàng", sub: `Bạn có ${num(s.coins)} xu`, tone: "sun" })}
    <nav class="tabs" role="tablist">${TABS.map(([id, ic, label]) => `<button class="tab${id === tab ? " on" : ""}" data-tab="${id}" role="tab" aria-selected="${id === tab}">${pi(ic)}${label}</button>`).join("")}</nav>
    <div class="sheet-body">${body}</div>`, {
    on: {
      tab: (id) => shop(G, id),
      seed: (id) => G.chooseSeed(id),
      build: (v) => {
        const [kind, type] = v.split(":");
        G.startPlacing(kind, type);
      },
      buy: (n) => G.buySupply(Number(n)),
      "show-land": () => G.showLand(),
    },
  });
}

// ------------------------------------------------------------------ barn

export function barn(G, filter = "all") {
  const s = G.state;
  const entries = Object.entries(s.inv).filter(([, n]) => n > 0);
  const kindOf = (id) => ITEMS.get(id)?.kind;
  const shown = entries.filter(([id]) => filter === "all" || kindOf(id) === filter);
  const worth = entries.reduce((t, [id, n]) => t + ITEMS.get(id).value * n, 0);
  const chips = [["all", "Tất cả"], ["crop", "Nông sản"], ["good", "Vật nuôi"], ["food", "Món ngon"]];
  const body = shown.length
    ? `<div class="grid">${shown.map(([id, n]) => {
      const it = ITEMS.get(id);
      return `<div class="card item">${pi(id, "pi big")}<span class="count">×${n}</span><h3>${esc(it.name)}</h3>
        <p>Giá chợ ${price(it.value)}</p>
        <div class="row"><button class="btn small ghost" data-sell="${id}:1">Bán 1</button><button class="btn small" data-sell="${id}:${n}">Bán hết</button></div></div>`;
    }).join("")}</div>`
    : `<div class="empty">${pi("barn")}Kho đang trống — thu hoạch để có hàng nhé</div>`;
  G.sheet(`${head(G, { iconId: "barn", title: "Kho hàng", sub: `Giá trị ${num(worth)} xu`, tone: "wood" })}
    <div class="sheet-body"><div class="barn-head"><div class="chips">${chips.map(([id, l]) => `<button class="chip${id === filter ? " on" : ""}" data-filter="${id}">${l}</button>`).join("")}</div></div>${body}</div>`, {
    refresh: () => barn(G, filter),
    on: {
      filter: (f) => barn(G, f),
      sell: (v, el) => {
        const [id, n] = v.split(":");
        G.sell(id, Number(n), el);
      },
    },
  });
}

// ------------------------------------------------------------------ pens & workshops

export function penPanel(G, obj) {
  const s = G.state;
  const o = s.objects.find((x) => x.id === obj.id);
  if (!o) return G.close();
  const def = PEN.get(o.type);
  const [food, per] = def.feed;
  let status;
  if (o.ready) status = `<div class="actions"><button class="btn sun" data-collect>${pi(def.product)}Thu ${o.ready} ${esc(ITEMS.get(def.product).name)}</button></div>`;
  else if (o.timer != null) {
    const k = 1 - o.timer / (def.time * 1000);
    status = `<div class="progress"><i style="width:${(k * 100).toFixed(1)}%"></i><em>Đang ${o.type.startsWith("ao") ? "lớn" : "ăn no"} · còn ${duration(o.timer)}</em></div>`;
  } else {
    status = `${needs(G, [[food, per * o.animals]])}<div class="actions"><button class="btn" data-feed ${have(s, food) >= per * o.animals ? "" : "disabled"}>${pi(food)}Cho ăn</button></div>`;
  }
  G.sheet(`${head(G, { iconId: "barn", title: def.name, sub: def.blurb })}
    <div class="sheet-body">
      <div class="panel-hero"><img src="${thumb("pen", o.type)}" alt="">
        <div><p>Mỗi con ăn ${per} ${esc(ITEMS.get(food).name)}, sau ${duration(def.time * 1000)} cho ${def.amount} ${esc(ITEMS.get(def.product).name)}.</p>
        <div class="statline">Đàn: <b>${o.animals}/${def.capacity}</b> ${esc(def.animal.name)}
        ${o.animals < def.capacity ? `<button class="btn small sky" data-animal>+1 · ${price(def.animal.cost)}</button>` : ""}</div></div></div>
      ${status}
    </div>`, {
    refresh: () => penPanel(G, o),
    on: {
      feed: () => G.feed(o.id),
      collect: (_, el) => G.collect(o.id, el),
      animal: () => G.buyAnimal(o.id),
    },
  });
}

export function factoryPanel(G, obj) {
  const s = G.state;
  const o = s.objects.find((x) => x.id === obj.id);
  if (!o) return G.close();
  const def = FACTORY.get(o.type);
  const cap = factorySlots(s, def); // the rule's own number, so the screen can never disagree
  const slots = Array.from({ length: cap }, (_, i) => {
    const q = o.queue[i];
    if (!q) return `<div class="slot">Trống</div>`;
    const r = RECIPE.get(q.recipe);
    const k = i === 0 ? 1 - q.left / (r.time * 1000) : 0;
    return `<div class="slot busy">${pi(q.recipe)}<div class="progress"><i style="width:${(k * 100).toFixed(1)}%"></i></div>${i === 0 ? duration(q.left) : "Chờ"}</div>`;
  }).join("");
  const done = o.done.length
    ? `<div class="actions"><button class="btn sun" data-collect>Thu ${o.done.length} món</button></div>`
    : "";
  const recipes = def.recipes.map((id) => {
    const r = RECIPE.get(id);
    const locked = r.level > s.level;
    const can = !locked && r.needs.every(([i, n]) => have(s, i) >= n) && o.queue.length < cap;
    return `<div class="recipe${locked ? " locked" : ""}">${pi(id)}<div><h3>${esc(r.name)} <small class="price">${pi("clock")}${duration(r.time * 1000)}</small></h3>
      ${locked ? `<p>Mở khóa ở cấp ${r.level}</p>` : needs(G, r.needs)}</div>
      <button class="btn small" data-craft="${id}" ${can ? "" : "disabled"}>Làm</button></div>`;
  }).join("");
  G.sheet(`${head(G, { iconId: "shop", title: def.name, sub: def.blurb, tone: "sun" })}
    <div class="sheet-body">
      <div class="panel-hero"><img src="${thumb("factory", o.type)}" alt=""><div><p>Xếp tối đa ${cap} món vào hàng chờ. Làm xong thì chạm để thu.</p>
        ${s.level < QUICK_LEVEL ? `<p>Lên cấp ${QUICK_LEVEL}: hàng chờ rộng ra ${factorySlots({ level: QUICK_LEVEL }, def)} chỗ.</p>` : ""}</div></div>
      <div class="slots${cap > def.slots ? " many" : ""}">${slots}</div>${done}
      <div class="list">${recipes}</div>
    </div>`, {
    refresh: () => factoryPanel(G, o),
    on: {
      craft: (id) => G.craft(o.id, id),
      collect: (_, el) => G.collect(o.id, el),
    },
  });
}

// ------------------------------------------------------------------ profile & achievements

export function achievements(G) {
  const s = G.state;
  const got = ACHIEVEMENTS.filter((a) => s.achievements[a.id]).length;
  const list = ACHIEVEMENTS.map((a) => {
    const v = Math.min(a.goal, statValue(s, a.stat));
    const done = !!s.achievements[a.id];
    return `<div class="ach${done ? " done" : ""}">${pi("trophy")}<div><h3>${esc(a.name)}</h3><p>${esc(a.text)}</p>
      <div class="progress"><i style="width:${((v / a.goal) * 100).toFixed(1)}%"></i><em>${num(v)} / ${num(a.goal)}</em></div></div>
      ${price(a.reward)}</div>`;
  }).join("");
  const next = xpToReach(s.level + 1);
  G.sheet(`${head(G, { iconId: "trophy", title: s.name || "Nông trại của bạn", sub: `Cấp ${s.level} · ${got}/${ACHIEVEMENTS.length} thành tích`, tone: "sun" })}
    <div class="sheet-body">
      <div class="panel-hero"><span class="pi" style="width:96px;height:96px">${portrait("be-com")}</span>
        <div><p>Bé Cốm và bạn đã thu hoạch <b>${num(s.stats.harvested)}</b> lần, giao <b>${num(s.stats.orders)}</b> đơn và kiếm <b>${num(s.stats.earned)}</b> xu.</p>
        <div class="progress"><i style="width:${(levelProgress(s) * 100).toFixed(1)}%"></i><em>${num(s.xp)} / ${num(next)} kinh nghiệm</em></div></div></div>
      <div class="list">${list}</div>
    </div>`, {});
}

export function settings(G) {
  const sw = (key, label) => `<div class="setting"><span>${label}</span><button class="switch" role="switch" aria-checked="${!!G.prefs[key]}" data-pref="${key}" aria-label="${label}"></button></div>`;
  G.sheet(`${head(G, { iconId: "gear", title: "Cài đặt", tone: "sky" })}
    <div class="sheet-body">
      <label class="setting" style="flex-direction:column;align-items:stretch">Tên nông trại
        <input class="field" id="rename" maxlength="18" value="${esc(G.state.name)}" placeholder="Nông trại của bạn"></label>
      ${sw("sound", "Hiệu ứng âm thanh")}${sw("music", "Nhạc nền")}${sw("reduced", "Giảm chuyển động")}
      <p class="setting" style="border:0;color:var(--muted);font-size:14px">Phím tắt: 1–6 chọn dụng cụ · O đơn hàng · B cửa hàng · K kho${G.state.level >= WATER_ALL_LEVEL ? " · T tưới cả vườn" : ""}${G.state.level >= QUICK_LEVEL ? " · G gom nhanh" : ""} · mũi tên / WASD di chuyển · + − phóng to · Esc đóng</p>
      <div class="actions"><button class="btn berry small" data-reset>Làm lại từ đầu</button></div>
    </div>`, {
    on: {
      pref: (key) => {
        G.setPref(key, !G.prefs[key]);
        settings(G);
      },
      reset: () => G.confirmReset(),
    },
    after: (root) => {
      const input = root.querySelector("#rename");
      input.addEventListener("change", () => G.rename(input.value));
    },
  });
}

export function confirmReset(G) {
  G.sheet(`${head(G, { iconId: "gear", title: "Làm lại từ đầu?", tone: "sky" })}
    <div class="sheet-body center"><p>Cả nông trại, kho hàng và thành tích sẽ bị xóa. Không thể hoàn tác.</p>
    <div class="actions"><button class="btn ghost" data-close>Giữ lại</button><button class="btn berry" data-yes>Xóa và chơi mới</button></div></div>`, {
    on: { yes: () => G.reset() },
  });
}

// ------------------------------------------------------------------ moments

export function daily(G, today) {
  const s = G.state;
  const can = canClaimDaily(s, today);
  const streak = s.daily.streak;
  const nextStreak = can ? (G.isYesterday(s.daily.last, today) ? streak + 1 : 1) : streak;
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = i + 1;
    const r = dailyReward(d);
    const cls = d < nextStreak || (!can && d === nextStreak) ? " got" : can && d === Math.min(7, nextStreak) ? " today" : "";
    return `<div class="day${cls}">${pi(d === 7 ? "gift" : "coin")}Ngày ${d}<br>${r.coins}</div>`;
  }).join("");
  const r = dailyReward(nextStreak);
  G.sheet(`${head(G, { iconId: "gift", title: "Quà mỗi ngày", sub: "Ghé nông trại mỗi ngày để quà to hơn", tone: "sun" })}
    <div class="sheet-body center">
      <div class="big-burst">${pi("gift")}</div>
      <div class="days">${days}</div>
      <p>${can ? `Hôm nay: <b>${r.coins} xu</b> và <b>${r.fert} phân bón</b>` : "Bạn đã nhận quà hôm nay rồi, mai quay lại nhé"}</p>
      <div class="actions">${can ? `<button class="btn sun" data-claim>Nhận quà</button>` : `<button class="btn" data-close>Đóng</button>`}</div>
    </div>`, {
    on: { claim: (_, el) => G.claimDaily(el) },
  });
}

export function levelUp(G, levels) {
  const lvl = levels[levels.length - 1];
  const fresh = [
    ...CROPS.filter((c) => levels.includes(c.level)).map((c) => ({ img: thumb("crop", c.id), name: c.name })),
    ...PENS.filter((c) => levels.includes(c.level)).map((c) => ({ img: thumb("pen", c.id), name: c.name })),
    ...FACTORIES.filter((c) => levels.includes(c.level)).map((c) => ({ img: thumb("factory", c.id), name: c.name })),
    ...DECOR.filter((c) => levels.includes(c.level)).map((c) => ({ img: thumb("decor", c.id), name: c.name })),
    ...RECIPES.filter((r) => levels.includes(r.level)).map((r) => ({ icon: r.id, name: r.name })),
    ...FEATURES.filter((f) => levels.includes(f.level)).map((f) => ({ icon: f.icon, name: f.name, note: f.note })),
  ];
  const bonus = levels.reduce((t, l) => t + 20 * l, 0);
  const was = lvl - levels.length;
  G.sheet(`${head(G, { iconId: "xp", title: "Lên cấp", sub: `Thưởng ${bonus} xu`, tone: "sun" })}
    <div class="sheet-body center">
      <div class="big-burst stamp"><b data-count="${lvl}" data-from="${was}">${was}</b></div>
      <p class="prize">${pi("coin")} <b data-count="${bonus}">0</b> xu vào túi</p>
      <p>Thêm luống đất: tối đa <b>${maxPlots(lvl)}</b> luống.</p>
      ${fresh.length ? `<p><b>Mở khóa mới</b></p><div class="unlocks">${fresh.map((f, i) => `<div class="card settle${f.note ? " wide" : ""}" style="--i:${i}">${f.img ? `<img src="${f.img}" alt="">` : pi(f.icon, "pi big")}<p><b>${esc(f.name)}</b></p>${f.note ? `<p>${esc(f.note)}</p>` : ""}</div>`).join("")}</div>` : ""}
      <div class="actions"><button class="btn sun" data-close>Tuyệt vời</button></div>
    </div>`, { celebrate: true });
}

export function welcome(G, r) {
  const rows = [
    r.ripe && `${pi("lua")} ${r.ripe} luống đã chín`,
    r.products && `${pi("trung")} Vật nuôi đã có sản phẩm`,
    r.crafted && `${pi("banh-xeo")} ${r.crafted} món đã làm xong`,
    r.pests && `${pi("bug")} ${r.pests} ổ sâu xuất hiện`,
    r.rained && `${pi("rain")} Trời mưa đã tưới cây giúp bạn`,
    r.orders && `${pi("orders")} Có khách mới đặt hàng`,
  ].filter(Boolean);
  G.sheet(`${head(G, { iconId: "sun", title: "Chào mừng trở lại", sub: `Bạn đã đi vắng ${duration(r.away)}`, tone: "sky" })}
    <div class="sheet-body center">
      <div class="big-burst"><span class="pi">${portrait("be-com")}</span></div>
      ${rows.length ? `<div class="list" style="text-align:left">${rows.map((x) => `<div class="ach done" style="grid-template-columns:auto 1fr">${x}</div>`).join("")}</div>` : `<p>Nông trại vẫn yên bình như lúc bạn đi.</p>`}
      ${r.capped ? `<p style="color:var(--muted)">Cây chỉ lớn tối đa 8 giờ khi bạn vắng mặt.</p>` : ""}
      <div class="actions"><button class="btn" data-close>Ra đồng thôi</button></div>
    </div>`, {});
}

export function expandPanel(G, parcel) {
  const s = G.state;
  const c = expandCost(s);
  const okLevel = s.level >= c.level;
  const okCoins = s.coins >= c.coins;
  G.sheet(`${head(G, { iconId: "land", title: "Khai hoang", sub: "Mở thêm một mảnh đất 4 × 4 ô" })}
    <div class="sheet-body center">
      <div class="big-burst">${pi("land")}</div>
      <div class="statline" style="justify-content:center">${price(c.coins)} · cần cấp ${c.level}</div>
      ${!okLevel ? `<p>Lên cấp ${c.level} để khai hoang mảnh này.</p>` : !okCoins ? `<p>Bạn cần thêm ${num(c.coins - s.coins)} xu.</p>` : `<p>Cỏ dại và bụi rậm sẽ được dọn sạch.</p>`}
      <div class="actions"><button class="btn ghost" data-close>Để sau</button><button class="btn sun" data-expand="${parcel}" ${okLevel && okCoins ? "" : "disabled"}>Khai hoang</button></div>
    </div>`, { on: { expand: (p) => G.expand(Number(p)) } });
}
