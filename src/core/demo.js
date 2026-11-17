// A grown farm for demos and screenshots (?demo): level 9, every building, animals, crops at
// every stage and some decoration. Built only through the real rules, so it is always valid.

import { CROP } from "./data.js";
import * as F from "./farm.js";

export function demoFarm(now = 0, seed = 7) {
  const s = F.newGame({ seed, now, name: "Vườn nhà Cốm" });
  s.coins = 99999;
  F.addXp(s, F.xpToReach(9) + 120);
  for (const p of [1, 2, 4, 7, 8, 11, 13]) F.expand(s, p);
  // clear the starter plots and lay out a neat field
  for (const o of [...s.objects]) if (o.kind === "plot" && !o.crop) F.removePlot(s, o.id);
  const layout = [
    ["chuong-ga", 12, 5], ["ao-vit", 12, 8], ["chuong-trau", 12, 10], ["coi-xay", 9, 0], ["lo-banh", 6, 1],
    ["quay-nuoc", 1, 5], ["ao-ca", 1, 9],
  ];
  for (const [t, x, y] of layout) F.build(s, t, x, y);
  for (const o of s.objects) {
    if (o.kind === "pen") for (let i = 0; i < 3; i++) F.buyAnimal(s, o.id);
  }
  const rows = [
    ["lua", [4, 9], [5, 9], [6, 9], [7, 9]],
    ["ngo", [4, 10], [5, 10], [6, 10], [7, 10]],
    ["dua-hau", [4, 11], [5, 11], [6, 11], [7, 11]],
    ["thanh-long", [8, 9], [8, 10], [8, 11]],
    ["bi-do", [9, 9], [9, 10], [9, 11]],
    ["mia", [4, 12], [5, 12], [6, 12]],
    ["ot", [7, 12], [4, 13], [5, 13]],
    ["khoai-lang", [10, 9], [10, 10], [10, 11]],
  ];
  let i = 0;
  for (const [crop, ...spots] of rows) {
    for (const [x, y] of spots) {
      const r = F.till(s, x, y);
      if (!r.ok) continue;
      F.plant(s, r.id, crop);
      const plot = s.objects.find((o) => o.id === r.id);
      const stage = [1, 0.8, 0.55, 0.3, 1, 0.1][i++ % 6];
      plot.crop.progress = CROP.get(crop).time * 1000 * stage;
      plot.crop.pestAt = null;
      if (i % 3) plot.crop.watered = true;
    }
  }
  for (const [t, x, y] of [["cay-dua", 3, 4], ["cay-dua", 4, 14], ["den-long", 8, 6], ["den-long", 11, 6], ["bon-sen", 3, 6], ["bu-nhin", 7, 13], ["hoa-giay", 8, 3], ["bui-tre", 0, 4], ["chum-nuoc", 11, 3], ["dong-rom", 3, 8]]) F.build(s, t, x, y);
  s.inv = { lua: 12, "rau-muong": 9, ngo: 8, trung: 4, "bot-gao": 3, "khoai-lang": 4, mia: 6, duong: 2, "phan-bon": 6, "dua-hau": 2 };
  for (const o of s.objects) {
    if (o.kind === "pen" && o.type !== "ao-ca") {
      o.ready = o.type === "chuong-ga" ? 4 : 0;
      if (!o.ready) {
        o.timer = 60e3;
        o.fed = o.animals;
      }
    }
    if (o.kind === "factory") {
      if (o.type === "coi-xay") o.done = ["bot-gao", "bot-gao"];
      else o.queue = [{ recipe: o.type === "lo-banh" ? "banh-xeo" : "nuoc-mia", left: 40e3 }];
    }
  }
  const plot = s.objects.find((o) => o.kind === "plot" && o.crop && !F.isRipe(o.crop) && o.crop.id === "ngo");
  if (plot) plot.crop.pest = true;
  s.coins = 1280;
  s.stats.harvested = 64;
  s.stats.orders = 18;
  s.stats.earned = 1650;
  return s;
}
