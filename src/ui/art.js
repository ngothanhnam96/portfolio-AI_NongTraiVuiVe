// Everything in the world, drawn on a 2D canvas in isometric projection. No image files.
//
// World units: a tile is a 128 × 64 diamond. P(tx, ty, h) is the screen point of map point
// (tx, ty) lifted h pixels. Draw functions get a context already set to the camera.

import { hash01 } from "../core/rng.js";

export const HW = 64;
export const HH = 32;

export function P(tx, ty, h = 0) {
  return { x: (tx - ty) * HW, y: (tx + ty) * HH - h };
}

const TAU = Math.PI * 2;

function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

/** The footprint of a w × d block of tiles, shrunk by `inset` tiles, lifted h. */
export function footprint(tx, ty, w = 1, d = 1, inset = 0, h = 0) {
  return [P(tx + inset, ty + inset, h), P(tx + w - inset, ty + inset, h), P(tx + w - inset, ty + d - inset, h), P(tx + inset, ty + d - inset, h)];
}

function fillPoly(ctx, pts, fill, stroke, lw = 1.5) {
  poly(ctx, pts);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

/** An isometric box on a footprint: top, the face toward the viewer's left, the face toward the right. */
export function box(ctx, tx, ty, w, d, h, c, base = 0) {
  const b = (x, y, z) => P(x, y, base + z);
  // left-front face (y = ty + d)
  fillPoly(ctx, [b(tx, ty + d, 0), b(tx + w, ty + d, 0), b(tx + w, ty + d, h), b(tx, ty + d, h)], c.left, c.edge, 1.2);
  // right-front face (x = tx + w)
  fillPoly(ctx, [b(tx + w, ty, 0), b(tx + w, ty + d, 0), b(tx + w, ty + d, h), b(tx + w, ty, h)], c.right, c.edge, 1.2);
  if (c.top) fillPoly(ctx, footprint(tx, ty, w, d, 0, base + h), c.top, c.edge, 1.2);
}

/** A gable roof whose ridge runs along x. */
function roof(ctx, tx, ty, w, d, h, r, c, o = 0.12) {
  const x0 = tx - o, x1 = tx + w + o, y0 = ty - o, y1 = ty + d + o, ym = ty + d / 2;
  fillPoly(ctx, [P(x0, y0, h), P(x1, y0, h), P(x1, ym, h + r), P(x0, ym, h + r)], c.back, c.edge, 1.4);
  fillPoly(ctx, [P(tx + w, ty, h), P(tx + w, ty + d, h), P(tx + w, ym, h + r)], c.gable, c.edge, 1.2);
  fillPoly(ctx, [P(x0, y1, h), P(x1, y1, h), P(x1, ym, h + r), P(x0, ym, h + r)], c.front, c.edge, 1.4);
  // tile rows
  if (c.rows) {
    ctx.strokeStyle = c.rows;
    ctx.lineWidth = 1.2;
    for (let i = 1; i < 4; i++) {
      const f = i / 4;
      const a = P(x0, y1 - (y1 - ym) * f, h + r * f);
      const b = P(x1, y1 - (y1 - ym) * f, h + r * f);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  // ridge highlight
  const a = P(x0, ym, h + r), b = P(x1, ym, h + r);
  ctx.strokeStyle = c.ridge ?? "rgba(255,255,255,.45)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function shadow(ctx, x, y, rx, ry, a = 0.22) {
  ctx.fillStyle = `rgba(30,40,10,${a})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
}

function blob(ctx, x, y, rx, ry, fill, rot = 0) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU);
  ctx.fill();
}

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

// ============================================================================ terrain

const GRASS = ["#8fd16a", "#86cb62", "#93d46f", "#8acd66"];

/**
 * The static land: the rice-paddy ring around the farm and the farm's raised plot of land with
 * earth sides. Drawn once into an offscreen canvas and redrawn when land is bought.
 */
export function drawTerrain(ctx, parcels, map = 16, ring = 6) {
  // Paddy fields in 2 × 2 blocks around the farm, a river along the front, all fading out at the edge.
  const fadeOf = (tx, ty) => {
    const dist = Math.max(-tx, -ty, tx - map + 1, ty - map + 1);
    return Math.max(0, Math.min(1, (1 - dist / (ring + 0.5)) * 1.5));
  };
  const isRiver = (ty) => ty >= map && ty < map + 2;
  for (let ty = -ring; ty < map + ring; ty++) {
    for (let tx = -ring; tx < map + ring; tx++) {
      if (tx >= 0 && ty >= 0 && tx < map && ty < map) continue;
      ctx.globalAlpha = fadeOf(tx, ty);
      if (isRiver(ty)) river(ctx, tx, ty, map);
      else paddy(ctx, tx, ty);
    }
  }
  // bunds: the little earth walls around each 2 × 2 field
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  for (let by = -ring; by < map + ring; by += 2) {
    for (let bx = -ring; bx < map + ring; bx += 2) {
      if (bx >= 0 && by >= 0 && bx < map && by < map) continue;
      if (isRiver(by)) continue;
      ctx.globalAlpha = fadeOf(bx, by) * 0.9;
      poly(ctx, footprint(bx, by, 2, 2, 0.03));
      ctx.strokeStyle = "#b3cf80";
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  // palms along the bunds
  for (let ty = -ring; ty < map + ring; ty++) {
    for (let tx = -ring; tx < map + ring; tx++) {
      if ((tx >= 0 && ty >= 0 && tx < map && ty < map) || isRiver(ty)) continue;
      const h = hash01(tx * 13 + 7, ty * 17 + 3);
      if (h > 0.93 && (tx % 2 === 0 || ty % 2 === 0)) {
        ctx.globalAlpha = fadeOf(tx, ty);
        const c = P(tx, ty);
        palm(ctx, c.x, c.y, 0.85, 0, h);
      }
    }
  }
  ctx.globalAlpha = 1;
  // The raised land: earth sides first.
  const depth = 26;
  const L = [P(0, map), P(map, map), P(map, map, -depth), P(0, map, -depth)];
  const R = [P(map, 0), P(map, map), P(map, map, -depth), P(map, 0, -depth)];
  let g = ctx.createLinearGradient(0, P(0, map).y, 0, P(0, map).y + depth);
  g.addColorStop(0, "#9b6a3c");
  g.addColorStop(1, "#6e4626");
  fillPoly(ctx, L, g);
  g = ctx.createLinearGradient(0, P(map, 0).y, 0, P(map, map).y + depth);
  g.addColorStop(0, "#835a33");
  g.addColorStop(1, "#5a381d");
  fillPoly(ctx, R, g);
  for (let i = 0; i < 26; i++) {
    const side = i % 2;
    const f = hash01(i, 7);
    const h = 6 + hash01(i, 9) * 14;
    const p = side ? P(map, f * map, -h) : P(f * map, map, -h);
    blob(ctx, p.x, p.y, 4 + hash01(i, 3) * 4, 2.5 + hash01(i, 4) * 2, side ? "#6c4a2b" : "#80552f");
  }
  ctx.strokeStyle = "#5fae45";
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  ctx.beginPath();
  const a = P(0, map), b = P(map, map), c = P(map, 0);
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.stroke();
  // Tiles.
  for (let ty = 0; ty < map; ty++) {
    for (let tx = 0; tx < map; tx++) {
      const open = parcels[Math.floor(ty / 4) * 4 + Math.floor(tx / 4)];
      grassTile(ctx, tx, ty, open);
    }
  }
  // Wild land not yet bought: a few bushes and young palms.
  for (let ty = 0; ty < map; ty++) {
    for (let tx = 0; tx < map; tx++) {
      if (parcels[Math.floor(ty / 4) * 4 + Math.floor(tx / 4)]) continue;
      const h = hash01(tx * 31 + ty, 11);
      if (h < 0.11) bush(ctx, tx + 0.5, ty + 0.5, 0.65 + hash01(tx, ty) * 0.45, hash01(ty, tx));
      else if (h > 0.965) {
        const c = P(tx + 0.5, ty + 0.5);
        palm(ctx, c.x, c.y, 0.8, 0, hash01(ty, tx));
      }
    }
  }
}

function river(ctx, tx, ty, map) {
  const pts = footprint(tx, ty, 1, 1, -0.01);
  const g = ctx.createLinearGradient(P(tx, ty).x, P(tx, ty).y, P(tx + 1, ty + 1).x, P(tx + 1, ty + 1).y);
  g.addColorStop(0, "#86d4ec");
  g.addColorStop(1, "#5ab8d8");
  fillPoly(ctx, pts, g);
  const h = hash01(tx, ty * 3);
  ctx.strokeStyle = "rgba(255,255,255,.5)";
  ctx.lineWidth = 2;
  for (let k = 0; k < 2; k++) {
    const u = 0.15 + hash01(tx + k, ty) * 0.5, v = 0.3 + hash01(ty + k, tx) * 0.4;
    const p = P(tx + u, ty + v), q = P(tx + u + 0.3, ty + v);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.stroke();
  }
  if (ty === map + 1) {
    const a = P(tx, ty + 1), b = P(tx + 1, ty + 1);
    ctx.strokeStyle = "#b3cf80";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  if (h > 0.84) {
    const c = P(tx + 0.5, ty + 0.5);
    blob(ctx, c.x, c.y, 10, 4.5, "#4f9d46");
    blob(ctx, c.x + 8, c.y - 3, 7, 3, "#5aa84f");
    if (h > 0.95) lotus(ctx, c.x + 2, c.y - 3, 0.8, 0);
  }
}

function paddy(ctx, tx, ty) {
  const pts = footprint(tx, ty, 1, 1, 0);
  const h = hash01(Math.floor(tx / 2) * 13 + 7, Math.floor(ty / 2) * 17 + 3);
  const kind = h < 0.16 ? "ripe" : h < 0.36 ? "mirror" : h < 0.7 ? "young" : "green";
  const base = { ripe: "#dccb6e", mirror: "#b3e2f2", young: "#a6da84", green: "#82c870" }[kind];
  fillPoly(ctx, pts, base);
  if (kind === "mirror") {
    const c = P(tx + 0.5, ty + 0.5);
    blob(ctx, c.x - 10, c.y - 2, 22, 5, "rgba(255,255,255,.4)", -0.1);
  }
  const along = (Math.floor(tx / 2) + Math.floor(ty / 2)) % 2 === 0;
  const tuft = { ripe: "#b8962e", mirror: "#6fb85a", young: "#62b048", green: "#48963e" }[kind];
  ctx.strokeStyle = tuft;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 1; i < 5; i++) {
    for (let j = 1; j < 5; j++) {
      if (kind === "mirror" && (i + j) % 2) continue;
      const p = along ? P(tx + j / 5, ty + i / 5) : P(tx + i / 5, ty + j / 5);
      const hh = kind === "ripe" ? 6 : kind === "mirror" ? 3 : 5;
      ctx.moveTo(p.x - 2, p.y);
      ctx.lineTo(p.x - 3, p.y - hh);
      ctx.moveTo(p.x + 1, p.y);
      ctx.lineTo(p.x + 2, p.y - hh);
    }
  }
  ctx.stroke();
}

/**
 * A field is not a quilt of equal squares. This is a slow value noise over the
 * tiles — smooth across four or five of them — used to drift the colour of the
 * grass and to move the highlight about, so patches of the field read as drier
 * or lusher instead of every tile looking the same.
 */
function patch(tx, ty, scale = 4.5, seed = 0) {
  const fx = tx / scale;
  const fy = ty / scale;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const u = fx - x0;
  const v = fy - y0;
  const su = u * u * (3 - 2 * u);
  const sv = v * v * (3 - 2 * v);
  const a = hash01(x0 * 31 + seed, y0 * 17);
  const b = hash01((x0 + 1) * 31 + seed, y0 * 17);
  const c = hash01(x0 * 31 + seed, (y0 + 1) * 17);
  const d = hash01((x0 + 1) * 31 + seed, (y0 + 1) * 17);
  return (a + (b - a) * su) + ((c + (d - c) * su) - (a + (b - a) * su)) * sv;
}

function grassTile(ctx, tx, ty, open) {
  const pts = footprint(tx, ty);
  const n = Math.floor(hash01(tx, ty) * 4);
  const soft = patch(tx, ty);
  const dry = patch(tx, ty, 7, 91);
  // the tile's own tone, then drifted towards a drier or a lusher green
  const base = mix(mix(GRASS[(tx + ty + n) % 4], "#b9cf6a", (soft - 0.5) * 0.5 + 0.25), "#4f9b45", (dry - 0.5) * 0.3 + 0.15);
  fillPoly(ctx, pts, open ? base : mix(base, "#b5c46a", 0.35));
  // a highlight that wanders with the patch instead of sitting in every tile
  const c = P(tx + 0.5, ty + 0.5);
  const g = ctx.createRadialGradient(c.x + (soft - 0.5) * 34, c.y + (dry - 0.5) * 22, 2, c.x, c.y, 54 + soft * 26);
  g.addColorStop(0, `rgba(255,255,220,${(0.06 + soft * 0.2).toFixed(3)})`);
  g.addColorStop(1, "rgba(255,255,220,0)");
  fillPoly(ctx, pts, g);
  // tufts and flowers
  for (let i = 0; i < 3; i++) {
    const u = hash01(tx * 7 + i, ty * 5 + 1);
    const v = hash01(tx * 3 + 2, ty * 11 + i);
    if (u < 0.25) continue;
    const p = P(tx + 0.15 + u * 0.7, ty + 0.15 + v * 0.7);
    ctx.strokeStyle = open ? "#5aa83e" : "#4f9638";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(p.x - 3, p.y);
    ctx.lineTo(p.x - 4, p.y - 6);
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x, p.y - 8);
    ctx.moveTo(p.x + 3, p.y);
    ctx.lineTo(p.x + 5, p.y - 5);
    ctx.stroke();
    if (open && u > 0.88) {
      const col = ["#fff7c2", "#ffd1e8", "#ffffff", "#ffe27a"][i];
      for (let k = 0; k < 5; k++) blob(ctx, p.x + 6 + Math.cos((k / 5) * TAU) * 2.2, p.y - 4 + Math.sin((k / 5) * TAU) * 1.4, 1.6, 1.2, col);
      blob(ctx, p.x + 6, p.y - 4, 1.2, 1, "#f2a93b");
    }
  }
}

export function bush(ctx, tx, ty, s = 1, h = 0.5) {
  const c = P(tx, ty);
  shadow(ctx, c.x, c.y + 2, 22 * s, 9 * s);
  const greens = h < 0.5 ? ["#3f8f3a", "#55a845", "#6cc055"] : ["#4b8f2f", "#62a83c", "#83c457"];
  blob(ctx, c.x - 10 * s, c.y - 8 * s, 14 * s, 11 * s, greens[0]);
  blob(ctx, c.x + 10 * s, c.y - 9 * s, 13 * s, 10 * s, greens[0]);
  blob(ctx, c.x, c.y - 16 * s, 16 * s, 13 * s, greens[1]);
  blob(ctx, c.x - 5 * s, c.y - 21 * s, 8 * s, 6 * s, greens[2]);
  if (h > 0.7) for (let i = 0; i < 4; i++) blob(ctx, c.x - 12 * s + i * 8 * s, c.y - 12 * s - (i % 2) * 8 * s, 2.4 * s, 2.4 * s, "#ff8fb1");
}

// ============================================================================ plots & crops

export function soil(ctx, tx, ty, wet, wetFade = 1) {
  const outer = footprint(tx, ty, 1, 1, 0.06);
  fillPoly(ctx, outer, "#7a5232");
  const inner = footprint(tx, ty, 1, 1, 0.1, 3);
  // raised bed
  fillPoly(ctx, [outer[3], outer[2], inner[2], inner[3]], "#6a4429");
  fillPoly(ctx, [outer[1], outer[2], inner[2], inner[1]], "#5d3b23");
  const g = ctx.createLinearGradient(inner[0].x, inner[0].y, inner[2].x, inner[2].y);
  const k = wet ? wetFade : 0;
  g.addColorStop(0, mix("#a8794c", "#6b4a33", k));
  g.addColorStop(1, mix("#8d6139", "#523624", k));
  fillPoly(ctx, inner, g);
  // furrows
  ctx.strokeStyle = wet ? "rgba(40,22,10,.45)" : "rgba(80,48,22,.45)";
  ctx.lineWidth = 2.2;
  for (let i = 1; i < 4; i++) {
    const a = P(tx + 0.18, ty + 0.1 + i * 0.2, 3);
    const b = P(tx + 0.9, ty + 0.1 + i * 0.2, 3);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  if (wet) {
    const c = P(tx + 0.45, ty + 0.4, 3);
    blob(ctx, c.x, c.y, 18, 6, `rgba(190,230,255,${0.22 * k})`, -0.1);
  }
}

function mix(a, b, k) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(((pa >> s) & 255) * (1 - k) + ((pb >> s) & 255) * k);
  // hex out, so a mix can be fed straight back into another mix
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, "0")}`;
}

const SPOTS4 = [[0.32, 0.32], [0.68, 0.32], [0.32, 0.68], [0.68, 0.68]];
const SPOTS2 = [[0.38, 0.4], [0.64, 0.62]];
const SPOT1 = [[0.52, 0.52]];

/**
 * A crop on its plot. stage 0–4, t is time in seconds (for sway), pop scales the plants
 * (harvest pop and planting squash).
 */
export function crop(ctx, tx, ty, id, stage, t, opts = {}) {
  const spots = { "bi-do": SPOT1, "dua-hau": SPOT1, "thanh-long": SPOT1, mia: SPOTS2, ngo: SPOTS2 }[id] ?? SPOTS4;
  const sorted = [...spots].sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
  for (const [u, v] of sorted) {
    const p = P(tx + u, ty + v, 3);
    const sway = Math.sin(t * 1.6 + (tx + u) * 2.1 + (ty + v) * 1.3) * (opts.wind ?? 1);
    ctx.save();
    ctx.translate(p.x, p.y);
    const s = (opts.scale ?? 1) * 1.35;
    ctx.scale(s * (opts.squashX ?? 1), s * (opts.squashY ?? 1));
    if (stage === 0) seeds(ctx);
    else if (stage === 1) sproutArt(ctx, id, sway);
    else PLANTS[id](ctx, stage, sway, opts.pest);
    ctx.restore();
  }
}

function seeds(ctx) {
  blob(ctx, 0, 0, 7, 3, "#5d3b22");
  blob(ctx, -2, -1, 1.6, 1.2, "#f3e2b0");
  blob(ctx, 2, 0, 1.6, 1.2, "#f3e2b0");
}

function sproutArt(ctx, id, sway) {
  const col = id === "lua" ? "#7ccf4a" : id === "thanh-long" ? "#5fb36a" : "#6fcf52";
  ctx.strokeStyle = "#4e9a33";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(sway, -5, sway * 1.5, -9);
  ctx.stroke();
  blob(ctx, sway * 1.5 - 4, -10, 5, 2.6, col, -0.5);
  blob(ctx, sway * 1.5 + 4, -10, 5, 2.6, shade(col, -0.1), 0.5);
}

function leaf(ctx, x, y, len, wid, angle, fill, vein = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, -wid, len, 0);
  ctx.quadraticCurveTo(len * 0.5, wid, 0, 0);
  ctx.fill();
  if (vein) {
    ctx.strokeStyle = "rgba(255,255,255,.25)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(1, 0);
    ctx.lineTo(len * 0.85, 0);
    ctx.stroke();
  }
  ctx.restore();
}

const PLANTS = {
  "rau-muong"(ctx, stage, sway) {
    const s = stage === 2 ? 0.6 : stage === 3 ? 0.85 : 1;
    const n = 5;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.42 + sway * 0.04;
      const len = (16 + (i % 2) * 6) * s;
      const ex = Math.cos(a) * len, ey = Math.sin(a) * len;
      ctx.strokeStyle = "#5c9e3a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(ex * 0.3, ey * 0.7, ex, ey);
      ctx.stroke();
      leaf(ctx, ex, ey, 12 * s, 4.5 * s, a, i % 2 ? "#4fae3f" : "#63c24a");
    }
    if (stage === 4) blob(ctx, 2, -20, 2.8, 2.4, "#f4e8ff");
  },
  lua(ctx, stage, sway) {
    const s = stage === 2 ? 0.6 : stage === 3 ? 0.85 : 1;
    const ripe = stage === 4;
    const blade = ripe ? "#d8b44a" : stage === 3 ? "#9ccc4a" : "#6cc047";
    for (let i = 0; i < 7; i++) {
      const a = (i - 3) * 0.16;
      const h = (24 + (i % 3) * 5) * s;
      const tipx = Math.sin(a) * h + sway * 2.2 * s;
      ctx.strokeStyle = i % 2 ? blade : shade(blade.startsWith("#") ? blade : "#6cc047", -0.12);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(tipx * 0.3, -h * 0.6, tipx, -h);
      ctx.stroke();
    }
    if (stage >= 3) {
      // drooping panicles with grains
      for (const dir of [-1, 1]) {
        const x0 = dir * 3 + sway * 2, y0 = -26 * s;
        ctx.strokeStyle = ripe ? "#c9962c" : "#a9c95a";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(x0 + dir * 8, y0 - 4, x0 + dir * 11, y0 + 6);
        ctx.stroke();
        for (let k = 0; k < 5; k++) blob(ctx, x0 + dir * (3 + k * 2), y0 - 2 + k * 1.7, 1.8, 1.2, ripe ? "#f2c64f" : "#c7dc78");
      }
    }
  },
  ngo(ctx, stage, sway) {
    const s = stage === 2 ? 0.55 : stage === 3 ? 0.85 : 1;
    const h = 46 * s;
    ctx.strokeStyle = "#5e9a35";
    ctx.lineWidth = 3.4 * s + 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(sway, -h * 0.5, sway * 2, -h);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const y = -h * (0.25 + i * 0.18);
      const dir = i % 2 ? 1 : -1;
      leaf(ctx, sway * (0.5 + i * 0.4), y, 22 * s, 4.5 * s, dir > 0 ? -0.35 : Math.PI + 0.35, i % 2 ? "#6db843" : "#5aa93a");
    }
    if (stage >= 3) {
      const cx = sway + 4, cy = -h * 0.55;
      blob(ctx, cx + 2, cy, 4.5 * s + 1, 9 * s + 1, stage === 4 ? "#f5cf3c" : "#b5d66b", 0.3);
      leaf(ctx, cx - 2, cy + 7 * s, 14 * s, 5 * s, -1.3, "#7cc04f", false);
      if (stage === 4) for (let k = 0; k < 4; k++) blob(ctx, cx + 3, cy - 6 + k * 3.5, 1.4, 1.2, "#ffe68a");
      // tassel
      ctx.strokeStyle = "#e3c46a";
      ctx.lineWidth = 1.4;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(sway * 2, -h);
        ctx.lineTo(sway * 2 + k * 5, -h - 8);
        ctx.stroke();
      }
    }
  },
  "khoai-lang"(ctx, stage, sway) {
    const s = stage === 2 ? 0.6 : stage === 3 ? 0.85 : 1;
    if (stage === 4) {
      blob(ctx, -6, 1, 7, 4, "#9c4a8a", 0.3);
      blob(ctx, 5, 2, 6, 3.6, "#b35a9c", -0.2);
      blob(ctx, -7, 0, 2.4, 1.2, "rgba(255,255,255,.35)");
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + sway * 0.05;
      const x = Math.cos(a) * 9 * s, y = Math.sin(a) * 4 * s - 8 * s;
      heart(ctx, x, y - (i % 2) * 5 * s, 8 * s, i % 2 ? "#5fae3f" : "#4b9a34");
    }
    heart(ctx, sway * 0.6, -15 * s, 9 * s, "#6cc04a");
  },
  ot(ctx, stage, sway) {
    const s = stage === 2 ? 0.6 : stage === 3 ? 0.85 : 1;
    ctx.strokeStyle = "#4d8a30";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(sway, -14 * s);
    ctx.stroke();
    blob(ctx, sway - 6 * s, -16 * s, 9 * s, 6 * s, "#4b9a34");
    blob(ctx, sway + 6 * s, -17 * s, 9 * s, 6 * s, "#3f8a2e");
    blob(ctx, sway, -22 * s, 9 * s, 7 * s, "#5fb143");
    if (stage >= 3) {
      const red = stage === 4;
      for (const [x, y, r] of [[-7, -12, 0.3], [5, -11, -0.3], [0, -15, 0.1]]) {
        ctx.save();
        ctx.translate(sway + x * s, y * s);
        ctx.rotate(r);
        ctx.fillStyle = red ? "#e8352b" : "#7cc04a";
        ctx.beginPath();
        ctx.moveTo(-2.4, 0);
        ctx.quadraticCurveTo(-2.6, 8, 0.5, 12);
        ctx.quadraticCurveTo(2.6, 7, 2.4, 0);
        ctx.fill();
        blob(ctx, -0.8, 3, 0.8, 2.4, "rgba(255,255,255,.4)");
        blob(ctx, 0, -0.5, 2.6, 1.4, "#3e7a26");
        ctx.restore();
      }
    }
  },
  "bi-do"(ctx, stage, sway) {
    const s = stage === 2 ? 0.55 : stage === 3 ? 0.8 : 1;
    for (const [x, y] of [[-20, -4], [18, -2], [-6, -14], [10, -16], [-16, 6], [16, 8]]) heart(ctx, x * s + sway * 0.3, y * s, 12 * s, "#4f9d36");
    ctx.strokeStyle = "#5a8f2c";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-24 * s, 4);
    ctx.bezierCurveTo(-8 * s, -14 * s, 8 * s, 12 * s, 24 * s, -6 * s);
    ctx.stroke();
    if (stage >= 3) {
      const ripe = stage === 4;
      const col = ripe ? "#f08a24" : "#a7c450";
      const r = ripe ? 15 : 9;
      shadow(ctx, 2, 2, r + 2, 5);
      for (const dx of [-0.55, 0.55]) blob(ctx, dx * r, -r * 0.7, r * 0.62, r * 0.72, shade(col, -0.08));
      blob(ctx, 0, -r * 0.72, r * 0.6, r * 0.76, col);
      blob(ctx, -r * 0.35, -r * 1.05, r * 0.2, r * 0.3, "rgba(255,255,255,.35)");
      ctx.strokeStyle = "#5a7f2a";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.4);
      ctx.quadraticCurveTo(3, -r * 1.7, 6, -r * 1.65);
      ctx.stroke();
    }
  },
  "dua-hau"(ctx, stage, sway) {
    const s = stage === 2 ? 0.55 : stage === 3 ? 0.8 : 1;
    for (const [x, y] of [[-22, -6], [20, -4], [-4, -16], [14, -15], [-14, 6]]) {
      ctx.save();
      ctx.translate(x * s + sway * 0.3, y * s);
      for (let k = 0; k < 3; k++) leaf(ctx, 0, 0, 10 * s, 4 * s, -Math.PI / 2 + (k - 1) * 0.8, "#4a9a3a", false);
      ctx.restore();
    }
    if (stage >= 3) {
      const ripe = stage === 4;
      const rx = ripe ? 17 : 10, ry = ripe ? 11 : 7;
      shadow(ctx, 2, 3, rx + 2, 5);
      blob(ctx, 0, -ry + 2, rx, ry, ripe ? "#3e8f3a" : "#79b84f");
      ctx.strokeStyle = ripe ? "#1f5e26" : "#4d8a33";
      ctx.lineWidth = 2.2;
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.ellipse(k * rx * 0.32, -ry + 2, rx * 0.12, ry * 0.95, 0, 0, TAU);
        ctx.stroke();
      }
      blob(ctx, -rx * 0.4, -ry * 1.3 + 2, rx * 0.25, ry * 0.18, "rgba(255,255,255,.35)");
    }
  },
  mia(ctx, stage, sway) {
    const s = stage === 2 ? 0.5 : stage === 3 ? 0.8 : 1;
    const h = 62 * s;
    for (const dx of [-6, 0, 6]) {
      const lean = sway * 2.5 + dx * 0.3;
      const col = stage === 4 ? "#8a3d7a" : "#7fae3f";
      ctx.strokeStyle = col;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(dx, 0);
      ctx.lineTo(dx + lean, -h);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,.35)";
      ctx.lineWidth = 1;
      for (let k = 1; k < 6; k++) {
        const f = k / 6;
        ctx.beginPath();
        ctx.moveTo(dx + lean * f - 2.2, -h * f);
        ctx.lineTo(dx + lean * f + 2.2, -h * f);
        ctx.stroke();
      }
      leaf(ctx, dx + lean, -h, 22 * s, 3 * s, -0.4 + dx * 0.05, "#6cbf3f", false);
      leaf(ctx, dx + lean, -h + 2, 20 * s, 3 * s, Math.PI + 0.5 + dx * 0.05, "#59ad35", false);
    }
  },
  "thanh-long"(ctx, stage, sway) {
    const s = stage === 2 ? 0.55 : stage === 3 ? 0.8 : 1;
    // concrete post
    ctx.fillStyle = "#b7aa96";
    ctx.fillRect(-3, -40 * s, 6, 40 * s);
    ctx.fillStyle = "#9c8f7b";
    ctx.fillRect(1, -40 * s, 2, 40 * s);
    const arms = [[-16, -44, -0.6], [16, -46, 0.6], [-10, -54, -1.1], [10, -55, 1.1], [0, -58, 0], [-18, -36, -0.2], [18, -36, 0.2]];
    for (const [x, y, a] of arms) {
      ctx.save();
      ctx.translate(sway * 0.4, -40 * s);
      ctx.strokeStyle = "#4fa25a";
      ctx.lineWidth = 5 * s + 1;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(x * 0.5 * s, (y + 40) * 0.2 * s, x * s, (y + 40) * s);
      ctx.stroke();
      ctx.lineCap = "butt";
      if (stage >= 3 && Math.abs(x) > 12) {
        const fx = x * s, fy = (y + 40) * s;
        const ripe = stage === 4;
        blob(ctx, fx, fy + 3, 5.5, 7, ripe ? "#e8338a" : "#9ad05e", a * 0.3);
        if (ripe) {
          for (const k of [-1, 1]) leaf(ctx, fx, fy, 6, 2, -Math.PI / 2 + k * 0.7, "#8ed05a", false);
          blob(ctx, fx - 1.6, fy + 1, 1.4, 2.6, "rgba(255,255,255,.4)");
        }
      }
      ctx.restore();
    }
  },
};

function heart(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.45);
  ctx.bezierCurveTo(x - r, y - r * 0.2, x - r * 0.4, y - r * 0.9, x, y - r * 0.35);
  ctx.bezierCurveTo(x + r * 0.4, y - r * 0.9, x + r, y - r * 0.2, x, y + r * 0.45);
  ctx.fill();
}

// ============================================================================ weeds & decor

export function weed(ctx, o, t) {
  const c = P(o.x + 0.5, o.y + 0.5);
  if (o.type === "da") {
    shadow(ctx, c.x, c.y + 2, 18, 6);
    blob(ctx, c.x - 6, c.y - 4, 11, 7, "#9aa0a6");
    blob(ctx, c.x + 7, c.y - 2, 8, 5.5, "#868d93");
    blob(ctx, c.x - 8, c.y - 8, 5, 2.5, "rgba(255,255,255,.35)");
    blob(ctx, c.x - 2, c.y - 9, 4, 2, "#78b04e");
    return;
  }
  shadow(ctx, c.x, c.y + 2, 16, 5);
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (i - 4) * 0.28;
    const h = 14 + (i % 3) * 5;
    const sw = Math.sin(t * 2 + i) * 1.5;
    ctx.strokeStyle = i % 2 ? "#6f9e2c" : "#86b33a";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(c.x + (i - 4) * 1.6, c.y);
    ctx.quadraticCurveTo(c.x + Math.cos(a) * h * 0.4, c.y + Math.sin(a) * h * 0.6, c.x + Math.cos(a) * h + sw, c.y + Math.sin(a) * h);
    ctx.stroke();
  }
  blob(ctx, c.x + 4, c.y - 14, 2.4, 2.4, "#f7e36a");
}

export function palm(ctx, x, y, s, t, seed = 0.5) {
  shadow(ctx, x + 10 * s, y + 2, 26 * s, 9 * s, 0.18);
  const lean = (seed - 0.5) * 30 * s;
  const sway = Math.sin(t * 0.9 + seed * 9) * 3 * s;
  const top = { x: x + lean + sway, y: y - 92 * s };
  ctx.strokeStyle = "#8a6239";
  ctx.lineWidth = 7 * s;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + lean * 0.2, y - 50 * s, top.x, top.y);
  ctx.stroke();
  ctx.strokeStyle = "rgba(60,35,15,.35)";
  ctx.lineWidth = 1.2;
  for (let k = 1; k < 9; k++) {
    const f = k / 9;
    const px = x + (top.x - x) * f * f * 0.6 + (top.x - x) * f * 0.4, py = y + (top.y - y) * f;
    ctx.beginPath();
    ctx.moveTo(px - 3.5 * s, py);
    ctx.lineTo(px + 3.5 * s, py + 1);
    ctx.stroke();
  }
  ctx.lineCap = "butt";
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.sin(t * 1.2 + i) * 0.05;
    const len = (40 + (i % 2) * 10) * s;
    const ex = top.x + Math.cos(a) * len, ey = top.y + Math.sin(a) * len * 0.45 + 14 * s;
    ctx.strokeStyle = i % 2 ? "#3f8f3a" : "#4fa646";
    ctx.lineWidth = 6 * s;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.quadraticCurveTo((top.x + ex) / 2, Math.min(top.y, ey) - 14 * s, ex, ey);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,.18)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  for (const [dx, dy] of [[-4, 6], [4, 7], [0, 10]]) blob(ctx, top.x + dx * s, top.y + dy * s, 5 * s, 5 * s, "#8bb84a");
}

export function decor(ctx, o, t, night) {
  const c = P(o.x + 0.5, o.y + 0.5);
  const seed = hash01(o.x, o.y);
  switch (o.type) {
    case "cay-dua":
      palm(ctx, c.x, c.y, 1, t, seed);
      break;
    case "dong-rom": {
      shadow(ctx, c.x, c.y + 2, 30, 11);
      const g = ctx.createRadialGradient(c.x - 10, c.y - 34, 4, c.x, c.y - 18, 34);
      g.addColorStop(0, "#ffe7a0");
      g.addColorStop(1, "#d9a441");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(c.x - 28, c.y);
      ctx.quadraticCurveTo(c.x - 30, c.y - 40, c.x, c.y - 46);
      ctx.quadraticCurveTo(c.x + 30, c.y - 40, c.x + 28, c.y);
      ctx.quadraticCurveTo(c.x, c.y + 8, c.x - 28, c.y);
      ctx.fill();
      ctx.strokeStyle = "rgba(150,100,30,.5)";
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 12; i++) {
        const x = c.x - 22 + i * 4;
        ctx.beginPath();
        ctx.moveTo(x, c.y - 4);
        ctx.lineTo(x + 2, c.y - 16 - (6 - Math.abs(i - 6)) * 3);
        ctx.stroke();
      }
      ctx.fillStyle = "#7a5230";
      ctx.fillRect(c.x - 1.5, c.y - 58, 3, 14);
      break;
    }
    case "den-long": {
      shadow(ctx, c.x, c.y + 1, 12, 4);
      ctx.fillStyle = "#5b3a22";
      ctx.fillRect(c.x - 2, c.y - 64, 4, 64);
      ctx.fillRect(c.x - 2, c.y - 64, 18, 3);
      const sw = Math.sin(t * 1.4 + seed * 5) * 0.12;
      ctx.save();
      ctx.translate(c.x + 14, c.y - 61);
      ctx.rotate(sw);
      ctx.strokeStyle = "#5b3a22";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 6);
      ctx.stroke();
      const g = ctx.createRadialGradient(-3, 14, 2, 0, 16, 14);
      g.addColorStop(0, night ? "#fff2a8" : "#ff6b4a");
      g.addColorStop(1, "#c8202a");
      blob(ctx, 0, 16, 10, 12, g);
      ctx.strokeStyle = "rgba(120,10,10,.5)";
      for (const k of [-5, 0, 5]) {
        ctx.beginPath();
        ctx.ellipse(0, 16, Math.abs(k) + 1, 12, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.fillStyle = "#f2c14e";
      ctx.fillRect(-5, 3, 10, 3);
      ctx.fillRect(-5, 26, 10, 3);
      ctx.strokeStyle = "#f2c14e";
      ctx.beginPath();
      ctx.moveTo(0, 29);
      ctx.lineTo(0, 37);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case "chum-nuoc": {
      shadow(ctx, c.x, c.y + 2, 18, 6);
      const g = ctx.createLinearGradient(c.x - 16, 0, c.x + 16, 0);
      g.addColorStop(0, "#b8693a");
      g.addColorStop(0.4, "#d98a50");
      g.addColorStop(1, "#7f4423");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(c.x - 9, c.y);
      ctx.bezierCurveTo(c.x - 22, c.y - 6, c.x - 22, c.y - 30, c.x - 10, c.y - 34);
      ctx.lineTo(c.x + 10, c.y - 34);
      ctx.bezierCurveTo(c.x + 22, c.y - 30, c.x + 22, c.y - 6, c.x + 9, c.y);
      ctx.closePath();
      ctx.fill();
      blob(ctx, c.x, c.y - 35, 11, 4, "#5e3219");
      blob(ctx, c.x, c.y - 35, 8, 2.6, "#4d8fb5");
      blob(ctx, c.x - 2, c.y - 36, 3, 0.8, "rgba(255,255,255,.6)");
      blob(ctx, c.x - 10, c.y - 20, 2.4, 7, "rgba(255,255,255,.22)");
      ctx.strokeStyle = "rgba(255,220,160,.35)";
      ctx.beginPath();
      ctx.ellipse(c.x, c.y - 18, 15, 4, 0, 0, Math.PI);
      ctx.stroke();
      break;
    }
    case "bu-nhin": {
      shadow(ctx, c.x, c.y + 1, 14, 5);
      const flap = Math.sin(t * 2.2 + seed * 7) * 2;
      ctx.fillStyle = "#7a5230";
      ctx.fillRect(c.x - 2, c.y - 54, 4, 54);
      ctx.fillRect(c.x - 20, c.y - 42, 40, 3.5);
      ctx.fillStyle = "#c2433a";
      ctx.beginPath();
      ctx.moveTo(c.x - 16, c.y - 42);
      ctx.lineTo(c.x + 16, c.y - 42);
      ctx.lineTo(c.x + 12 + flap, c.y - 20);
      ctx.lineTo(c.x - 12 + flap, c.y - 20);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.4)";
      ctx.beginPath();
      ctx.moveTo(c.x, c.y - 42);
      ctx.lineTo(c.x + flap * 0.5, c.y - 20);
      ctx.stroke();
      blob(ctx, c.x - 19, c.y - 40, 3.4, 3.4, "#e9c46a");
      blob(ctx, c.x + 19, c.y - 40, 3.4, 3.4, "#e9c46a");
      blob(ctx, c.x, c.y - 50, 8, 8, "#f3dcae");
      blob(ctx, c.x - 3, c.y - 51, 1.2, 1.2, "#333");
      blob(ctx, c.x + 3, c.y - 51, 1.2, 1.2, "#333");
      nonLa(ctx, c.x, c.y - 56, 1);
      break;
    }
    case "bon-sen": {
      shadow(ctx, c.x, c.y + 2, 26, 9);
      fillPoly(ctx, footprint(o.x, o.y, 1, 1, 0.14), "#9aa2a4");
      box(ctx, o.x + 0.14, o.y + 0.14, 0.72, 0.72, 12, { left: "#a9b1b3", right: "#8a9294", edge: "rgba(0,0,0,.15)" });
      fillPoly(ctx, footprint(o.x, o.y, 1, 1, 0.2, 12), "#4a97b8");
      const w = P(o.x + 0.5, o.y + 0.5, 12);
      blob(ctx, w.x - 8, w.y + 1, 9, 4, "#4c9a46");
      blob(ctx, w.x + 9, w.y - 2, 7, 3.4, "#5aa84f");
      lotus(ctx, w.x + 1, w.y - 4, 1, t);
      break;
    }
    case "bui-tre": {
      shadow(ctx, c.x, c.y + 2, 24, 8);
      for (let i = 0; i < 7; i++) {
        const dx = (i - 3) * 5;
        const sw = Math.sin(t * 1.1 + i * 0.6) * 4;
        const h = 70 + (i % 3) * 14;
        ctx.strokeStyle = i % 2 ? "#6fa83c" : "#86bd4a";
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(c.x + dx, c.y);
        ctx.quadraticCurveTo(c.x + dx * 1.2, c.y - h * 0.5, c.x + dx * 1.8 + sw, c.y - h);
        ctx.stroke();
        for (let k = 0; k < 3; k++) {
          const f = 0.5 + k * 0.2;
          leaf(ctx, c.x + dx * (1 + f * 0.8) + sw * f, c.y - h * f, 13, 3, (i % 2 ? -0.3 : Math.PI + 0.3) + k * 0.2, "#5aa83a", false);
        }
      }
      break;
    }
    case "hoa-giay": {
      shadow(ctx, c.x, c.y + 2, 24, 8);
      ctx.strokeStyle = "#7a5230";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(c.x - 18, c.y);
      ctx.lineTo(c.x - 18, c.y - 50);
      ctx.moveTo(c.x + 18, c.y);
      ctx.lineTo(c.x + 18, c.y - 50);
      ctx.moveTo(c.x - 24, c.y - 48);
      ctx.quadraticCurveTo(c.x, c.y - 64, c.x + 24, c.y - 48);
      ctx.stroke();
      for (let i = 0; i < 26; i++) {
        const u = hash01(i, 5), v = hash01(i, 6);
        const x = c.x - 24 + u * 48, y = c.y - 64 + v * 40 + Math.abs(u - 0.5) * 20;
        blob(ctx, x, y, 6, 5, i % 3 ? "#e23d8f" : "#ff6fb5");
        if (i % 4 === 0) blob(ctx, x + 3, y + 2, 4, 3, "#4f9d36");
      }
      break;
    }
    default:
      break;
  }
}

function lotus(ctx, x, y, s, t) {
  const open = 0.85 + Math.sin(t * 0.8) * 0.05;
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.45 * open;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + Math.PI / 2);
    blob(ctx, 0, -7 * s, 3.2 * s, 7 * s, i % 2 ? "#ff9cc4" : "#ffbfd8");
    ctx.restore();
  }
  blob(ctx, x, y - 2, 3, 2.2, "#ffd84a");
}

export function nonLa(ctx, x, y, s) {
  // the conical leaf hat
  ctx.fillStyle = "#f2dda0";
  ctx.beginPath();
  ctx.moveTo(x - 17 * s, y + 4 * s);
  ctx.lineTo(x, y - 12 * s);
  ctx.lineTo(x + 17 * s, y + 4 * s);
  ctx.quadraticCurveTo(x, y + 9 * s, x - 17 * s, y + 4 * s);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.35)";
  ctx.beginPath();
  ctx.moveTo(x - 1, y - 11 * s);
  ctx.lineTo(x - 13 * s, y + 3 * s);
  ctx.lineTo(x - 6 * s, y + 5 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(160,120,50,.55)";
  ctx.lineWidth = 0.9;
  for (let k = 1; k <= 3; k++) {
    ctx.beginPath();
    ctx.moveTo(x - 17 * s * (k / 4), y - 12 * s + 16 * s * (k / 4));
    ctx.quadraticCurveTo(x, y - 12 * s + 18 * s * (k / 4), x + 17 * s * (k / 4), y - 12 * s + 16 * s * (k / 4));
    ctx.stroke();
  }
}

// ============================================================================ the house & Bé Cốm

const HOUSE_COL = { left: "#f6d98b", right: "#e2bd68", top: null, edge: "rgba(90,60,20,.35)" };
const RED_ROOF = { back: "#a8382c", front: "#d24a35", gable: "#f0ca76", edge: "rgba(80,20,10,.45)", rows: "rgba(110,25,15,.35)" };

export function house(ctx, o, t, night) {
  const x = o.x, y = o.y;
  const c = P(x + 1, y + 1);
  shadow(ctx, c.x + 6, c.y + 6, 120, 46, 0.2);
  // yard tiles in front
  fillPoly(ctx, footprint(x, y, 2, 2, 0.04), "#d9c8a0");
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    poly(ctx, footprint(x + i * 0.5, y + j * 0.5, 0.5, 0.5, 0.02));
    ctx.strokeStyle = "rgba(150,120,80,.35)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  const bx = x + 0.25, by = y + 0.2, w = 1.5, d = 1.25, h = 52;
  box(ctx, bx, by, w, d, 8, { left: "#9c8d78", right: "#857663", top: "#b8a98f", edge: "rgba(0,0,0,.15)" });
  box(ctx, bx, by, w, d, h, HOUSE_COL, 8);
  // door on the left-front face
  const door = [P(bx + 0.55, by + d, 8), P(bx + 0.95, by + d, 8), P(bx + 0.95, by + d, 46), P(bx + 0.55, by + d, 46)];
  fillPoly(ctx, door, "#7a4a28", "rgba(40,20,5,.5)");
  fillPoly(ctx, [P(bx + 0.75, by + d, 8), P(bx + 0.76, by + d, 8), P(bx + 0.76, by + d, 46), P(bx + 0.75, by + d, 46)], "#4f2e17");
  // windows (glow at night)
  const win = (u0, u1, face) => {
    const pts = face === "L"
      ? [P(bx + u0, by + d, 24), P(bx + u1, by + d, 24), P(bx + u1, by + d, 42), P(bx + u0, by + d, 42)]
      : [P(bx + w, by + u0, 24), P(bx + w, by + u1, 24), P(bx + w, by + u1, 42), P(bx + w, by + u0, 42)];
    fillPoly(ctx, pts, night ? "#ffd970" : "#7ec8e3", "#7a4a28", 2.2);
    if (!night) fillPoly(ctx, [pts[0], pts[1], pts[3]], "rgba(255,255,255,.35)");
    // shutters
    ctx.strokeStyle = "#3f8f7a";
    ctx.lineWidth = 2;
    poly(ctx, pts);
    ctx.stroke();
  };
  win(0.15, 0.42, "L");
  win(1.12, 1.38, "L");
  win(0.3, 0.9, "R");
  roof(ctx, bx, by, w, d, h + 8, 30, RED_ROOF, 0.16);
  // a little altar of potted plants
  for (const [u, k] of [[0.08, 0], [1.42, 1]]) {
    const p = P(bx + u, by + d + 0.18, 0);
    blob(ctx, p.x, p.y - 4, 6, 5, "#c06a3a");
    blob(ctx, p.x, p.y - 12, 8, 7, k ? "#4f9d36" : "#5aa84f");
    blob(ctx, p.x + 2, p.y - 15, 2.4, 2.4, k ? "#ff6fae" : "#ffd84a");
  }
  // Chimney smoke at dusk and night.
  return { lights: night ? [P(bx + 0.3, by + d, 33), P(bx + 1.25, by + d, 33), P(bx + w, by + 0.6, 33)] : [] };
}

/**
 * Bé Cốm, the farmer girl in her nón lá and blue áo bà ba. She waves now and then.
 */
export function beCom(ctx, x, y, t, s = 1, wave = false) {
  const bob = Math.sin(t * 2.2) * 1.2;
  shadow(ctx, x, y, 14 * s, 5 * s);
  ctx.save();
  ctx.translate(x, y + bob * 0.2);
  ctx.scale(s, s);
  // legs
  ctx.fillStyle = "#2f3b63";
  ctx.fillRect(-6, -14, 5, 14);
  ctx.fillRect(1, -14, 5, 14);
  blob(ctx, -3.5, 0, 4, 2, "#5b3a22");
  blob(ctx, 3.5, 0, 4, 2, "#5b3a22");
  // áo bà ba
  ctx.fillStyle = "#5aa7e0";
  ctx.beginPath();
  ctx.moveTo(-10, -12 + bob);
  ctx.quadraticCurveTo(-11, -30 + bob, -6, -34 + bob);
  ctx.lineTo(6, -34 + bob);
  ctx.quadraticCurveTo(11, -30 + bob, 10, -12 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.25)";
  ctx.fillRect(-8, -30 + bob, 3, 16);
  for (let k = 0; k < 3; k++) blob(ctx, 0, -28 + k * 5 + bob, 1, 1, "#fff");
  // arms
  ctx.strokeStyle = "#5aa7e0";
  ctx.lineWidth = 4.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-8, -30 + bob);
  ctx.lineTo(-12, -18 + bob);
  ctx.stroke();
  const wa = wave ? Math.sin(t * 9) * 0.5 : 0;
  ctx.beginPath();
  ctx.moveTo(8, -30 + bob);
  if (wave) ctx.lineTo(16 + Math.sin(wa) * 3, -44 + bob);
  else ctx.lineTo(12, -18 + bob);
  ctx.stroke();
  ctx.lineCap = "butt";
  blob(ctx, -12, -17 + bob, 2.6, 2.6, "#ffd2ae");
  blob(ctx, wave ? 16 + Math.sin(wa) * 3 : 12, wave ? -46 + bob : -17 + bob, 2.8, 2.8, "#ffd2ae");
  // head
  blob(ctx, 0, -42 + bob, 9.5, 9.5, "#ffd9b8");
  blob(ctx, 0, -48 + bob, 10, 6, "#2b1e1a");
  blob(ctx, -8, -38 + bob, 3, 7, "#2b1e1a");
  blob(ctx, 8, -38 + bob, 3, 7, "#2b1e1a");
  const blink = Math.sin(t * 0.7) > 0.985;
  if (blink) {
    ctx.strokeStyle = "#2b1e1a";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-5, -41 + bob);
    ctx.lineTo(-2, -41 + bob);
    ctx.moveTo(2, -41 + bob);
    ctx.lineTo(5, -41 + bob);
    ctx.stroke();
  } else {
    blob(ctx, -3.5, -41 + bob, 1.6, 2, "#2b1e1a");
    blob(ctx, 3.5, -41 + bob, 1.6, 2, "#2b1e1a");
    blob(ctx, -3, -41.8 + bob, 0.6, 0.6, "#fff");
    blob(ctx, 4, -41.8 + bob, 0.6, 0.6, "#fff");
  }
  blob(ctx, -6, -37.5 + bob, 2.2, 1.3, "rgba(255,120,120,.5)");
  blob(ctx, 6, -37.5 + bob, 2.2, 1.3, "rgba(255,120,120,.5)");
  ctx.strokeStyle = "#b5524a";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, -37.5 + bob, 2.2, 0.2, Math.PI - 0.2);
  ctx.stroke();
  nonLa(ctx, 0, -52 + bob, 1.05);
  ctx.restore();
}

// ============================================================================ pens

function fence(ctx, x, y, w, d, t, col = "#b98a55") {
  const posts = [];
  const step = 0.34;
  for (let u = 0; u <= w + 0.001; u += step) posts.push([x + u, y + d], [x + u, y]);
  for (let v = step; v < d; v += step) posts.push([x, y + v], [x + w, y + v]);
  // back rails first, then front, so it layers right
  const rail = (a, b, hgt) => {
    const p = P(a[0], a[1], hgt), q = P(b[0], b[1], hgt);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.stroke();
  };
  ctx.strokeStyle = shade(col, -0.2);
  ctx.lineWidth = 2.4;
  for (const hgt of [8, 15]) {
    rail([x, y], [x + w, y], hgt);
    rail([x, y], [x, y + d], hgt);
  }
  return () => {
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.6;
    for (const hgt of [8, 15]) {
      rail([x, y + d], [x + w, y + d], hgt);
      rail([x + w, y], [x + w, y + d], hgt);
    }
    for (const [px, py] of posts) {
      if (py !== y + d && px !== x + w) continue;
      const p = P(px, py);
      ctx.fillStyle = shade(col, -0.1);
      ctx.fillRect(p.x - 1.8, p.y - 19, 3.6, 19);
      blob(ctx, p.x, p.y - 19, 1.8, 1, shade(col, 0.2));
    }
  };
}

function walkPos(i, t, speed = 0.25) {
  const a = t * speed + i * 2.4;
  return { u: 0.5 + Math.sin(a) * 0.3 + Math.sin(a * 2.3 + i) * 0.08, v: 0.55 + Math.cos(a * 0.8 + i) * 0.26 };
}

export function chicken(ctx, x, y, t, i, s = 1, face = 1) {
  const peck = Math.max(0, Math.sin(t * 3 + i * 1.7)) ** 6;
  shadow(ctx, x, y + 1, 7 * s, 2.5 * s);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face * s, s);
  blob(ctx, -3, -9, 8.5, 7, i % 3 === 2 ? "#d99a5a" : "#fffaf0");
  blob(ctx, -9, -12, 4, 5, i % 3 === 2 ? "#b8743a" : "#f1e7d6", -0.6);
  const hx = 4 + peck * 3, hy = -15 + peck * 9;
  blob(ctx, hx, hy, 4.6, 4.6, i % 3 === 2 ? "#d99a5a" : "#fffaf0");
  blob(ctx, hx - 0.5, hy - 5, 2, 2.6, "#e5382d");
  ctx.fillStyle = "#f2a32d";
  ctx.beginPath();
  ctx.moveTo(hx + 4, hy - 1);
  ctx.lineTo(hx + 8, hy + 0.5);
  ctx.lineTo(hx + 4, hy + 2);
  ctx.fill();
  blob(ctx, hx + 1.5, hy - 1, 0.9, 0.9, "#222");
  ctx.strokeStyle = "#e3a33a";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-3, -3);
  ctx.lineTo(-3, 0);
  ctx.moveTo(0, -3);
  ctx.lineTo(1, 0);
  ctx.stroke();
  ctx.restore();
}

function duck(ctx, x, y, t, i, s = 1) {
  const bob = Math.sin(t * 2 + i) * 1;
  ctx.strokeStyle = "rgba(255,255,255,.5)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(x, y + 1, 11 * s, 3.5 * s, 0, 0, Math.PI);
  ctx.stroke();
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(s * (i % 2 ? -1 : 1), s);
  blob(ctx, -2, -4, 9, 5.5, i % 2 ? "#e9dcc4" : "#fffdf6");
  blob(ctx, -8, -6, 4, 3, i % 2 ? "#cbb999" : "#eee6d6", -0.5);
  blob(ctx, 5, -11, 4, 4, i % 2 ? "#3f7f52" : "#fffdf6");
  ctx.fillStyle = "#f29a2d";
  ctx.beginPath();
  ctx.moveTo(8, -12);
  ctx.quadraticCurveTo(13, -11, 12.5, -9.5);
  ctx.lineTo(8, -9.5);
  ctx.fill();
  blob(ctx, 6, -12, 0.9, 0.9, "#222");
  ctx.restore();
}

function buffalo(ctx, x, y, t, i, s = 1) {
  const chew = Math.sin(t * 2.4 + i) * 1.2;
  const tail = Math.sin(t * 3 + i * 2) * 0.5;
  shadow(ctx, x, y + 2, 24 * s, 7 * s);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * (i % 2 ? -1 : 1), s);
  // legs
  ctx.fillStyle = "#3d3f47";
  for (const lx of [-14, -8, 8, 13]) ctx.fillRect(lx, -10, 4, 10);
  blob(ctx, 0, -18, 20, 11, "#555a66");
  blob(ctx, -4, -24, 12, 4, "rgba(255,255,255,.12)");
  // tail
  ctx.strokeStyle = "#3d3f47";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-19, -20);
  ctx.quadraticCurveTo(-25, -12 + tail * 6, -23 + tail * 4, -6);
  ctx.stroke();
  // head
  blob(ctx, 21, -15 + chew * 0.3, 7.5, 7, "#4a4e59");
  blob(ctx, 26, -11 + chew * 0.3, 4.5, 3.6, "#8c8f99");
  blob(ctx, 22, -18, 1.2, 1.2, "#111");
  ctx.strokeStyle = "#d9d0bf";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(17, -21);
  ctx.quadraticCurveTo(8, -30, 16, -33);
  ctx.moveTo(24, -21);
  ctx.quadraticCurveTo(32, -30, 26, -34);
  ctx.stroke();
  ctx.lineCap = "butt";
  ctx.restore();
}

function water(ctx, pts, t, c1 = "#5bb4d6", c2 = "#3d8fb8") {
  const g = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[2].x, pts[2].y);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  fillPoly(ctx, pts, g);
  ctx.save();
  poly(ctx, pts);
  ctx.clip();
  ctx.strokeStyle = "rgba(255,255,255,.35)";
  ctx.lineWidth = 1.4;
  const cx = (pts[0].x + pts[2].x) / 2, cy = (pts[1].y + pts[3].y) / 2;
  for (let k = 0; k < 5; k++) {
    const ph = (t * 0.25 + k * 0.37) % 1;
    const x = cx + Math.sin(k * 7.1) * 50, y = cy + Math.cos(k * 3.3) * 18;
    ctx.globalAlpha = 1 - ph;
    ctx.beginPath();
    ctx.ellipse(x, y, 6 + ph * 22, 2 + ph * 8, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** Returns light positions for the night pass. */
export function pen(ctx, o, t, night) {
  const x = o.x, y = o.y;
  const c = P(x + 1, y + 1);
  shadow(ctx, c.x, c.y + 4, 112, 42, 0.12);
  if (o.type === "chuong-ga") {
    fillPoly(ctx, footprint(x, y, 2, 2, 0.05), "#d8be7a");
    for (let i = 0; i < 18; i++) {
      const p = P(x + 0.2 + hash01(i, 1) * 1.6, y + 0.2 + hash01(i, 2) * 1.6);
      ctx.strokeStyle = "rgba(170,130,50,.6)";
      ctx.beginPath();
      ctx.moveTo(p.x - 4, p.y);
      ctx.lineTo(p.x + 4, p.y + 1);
      ctx.stroke();
    }
    const front = fence(ctx, x + 0.08, y + 0.08, 1.84, 1.84, t);
    // the coop at the back corner
    box(ctx, x + 0.15, y + 0.15, 0.8, 0.7, 26, { left: "#c98d4f", right: "#a8703b", edge: "rgba(60,30,10,.4)" });
    fillPoly(ctx, [P(x + 0.4, y + 0.85, 2), P(x + 0.7, y + 0.85, 2), P(x + 0.7, y + 0.85, 18), P(x + 0.4, y + 0.85, 18)], "#4a2e17");
    roof(ctx, x + 0.15, y + 0.15, 0.8, 0.7, 26, 16, { back: "#c99a3c", front: "#e6b950", gable: "#b67d40", edge: "rgba(90,60,10,.4)", rows: "rgba(150,100,20,.4)" }, 0.08);
    const chicks = [];
    for (let i = 0; i < o.animals; i++) {
      const w = walkPos(i, t, 0.18);
      chicks.push({ u: 0.45 + w.u * 1.1, v: 0.75 + w.v * 0.9, i, face: Math.cos(t * 0.18 + i * 2.4) > 0 ? 1 : -1 });
    }
    chicks.sort((a, b) => a.u + a.v - (b.u + b.v));
    for (const ch of chicks) {
      const p = P(x + ch.u, y + ch.v);
      chicken(ctx, p.x, p.y, t, ch.i, 1, ch.face);
    }
    blob(ctx, P(x + 1.5, y + 0.5).x, P(x + 1.5, y + 0.5).y - 3, 9, 4, "#8a6239");
    blob(ctx, P(x + 1.5, y + 0.5).x, P(x + 1.5, y + 0.5).y - 5, 7, 2.6, "#f2c64f");
    front();
    return [];
  }
  if (o.type === "ao-vit" || o.type === "ao-ca") {
    const fish = o.type === "ao-ca";
    fillPoly(ctx, footprint(x, y, 2, 2, 0.05), "#8cc66a");
    // stone rim
    fillPoly(ctx, footprint(x, y, 2, 2, 0.14), "#a7a08f");
    const wpts = footprint(x, y, 2, 2, 0.22, -2);
    water(ctx, wpts, t, fish ? "#4fb3a8" : "#62bde0", fish ? "#2f7f86" : "#3d8fb8");
    ctx.save();
    poly(ctx, wpts);
    ctx.clip();
    if (fish) {
      for (let i = 0; i < o.animals; i++) {
        const a = t * (0.35 + (i % 3) * 0.1) + i * 1.9;
        const p = P(x + 1 + Math.cos(a) * 0.55, y + 1 + Math.sin(a) * 0.5, -6);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(Math.cos(a) * HH, -Math.sin(a) * HW));
        ctx.globalAlpha = 0.75;
        blob(ctx, 0, 0, 7, 3, i % 2 ? "#ff8a3d" : "#f2c14e");
        ctx.fillStyle = i % 2 ? "#ff8a3d" : "#f2c14e";
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.lineTo(-11, -3.5);
        ctx.lineTo(-11, 3.5);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
    if (fish) {
      for (const [u, v, s] of [[0.5, 0.6, 1], [1.4, 0.5, 0.8], [1.5, 1.4, 1.1], [0.6, 1.5, 0.9]]) {
        const p = P(x + u, y + v, -2);
        blob(ctx, p.x, p.y, 11 * s, 5 * s, "#4f9d46");
        blob(ctx, p.x + 4 * s, p.y - 1, 3 * s, 1.4 * s, "#3d8a3a");
      }
      const lp = P(x + 1.45, y + 1.35, -2);
      lotus(ctx, lp.x, lp.y - 3, 1, t);
      const lp2 = P(x + 0.55, y + 0.62, -2);
      lotus(ctx, lp2.x, lp2.y - 3, 0.8, t + 2);
      // little wooden pier
      box(ctx, x + 1.55, y + 0.15, 0.32, 0.6, 5, { top: "#b98a55", left: "#9c7040", right: "#835c33", edge: "rgba(60,30,10,.4)" });
    } else {
      for (const [u, v] of [[0.3, 1.7], [0.25, 1.4], [1.75, 0.3]]) {
        const p = P(x + u, y + v);
        for (let k = 0; k < 5; k++) {
          ctx.strokeStyle = k % 2 ? "#6d9b38" : "#86b347";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(p.x + k * 2 - 4, p.y);
          ctx.lineTo(p.x + k * 3 - 6 + Math.sin(t + k) * 1.5, p.y - 18 - (k % 2) * 6);
          ctx.stroke();
        }
        blob(ctx, p.x, p.y - 20, 1.8, 5, "#7a4a28");
      }
      // duck house
      box(ctx, x + 0.12, y + 0.12, 0.55, 0.5, 18, { left: "#e9d8b8", right: "#cdb994", edge: "rgba(60,40,10,.35)" }, 0);
      roof(ctx, x + 0.12, y + 0.12, 0.55, 0.5, 18, 12, { back: "#3f7f9a", front: "#4f9cbc", gable: "#e9d8b8", edge: "rgba(10,40,60,.4)" }, 0.06);
      for (let i = 0; i < o.animals; i++) {
        const a = t * 0.3 + i * (TAU / Math.max(1, o.animals));
        const p = P(x + 1.05 + Math.cos(a) * 0.5, y + 1.05 + Math.sin(a) * 0.45, -2);
        duck(ctx, p.x, p.y, t, i);
      }
    }
    return [];
  }
  if (o.type === "chuong-trau") {
    fillPoly(ctx, footprint(x, y, 2, 2, 0.05), "#b9a26a");
    const front = fence(ctx, x + 0.08, y + 0.08, 1.84, 1.84, t, "#9c7448");
    // thatched shelter over the back half
    const posts = [[x + 0.15, y + 0.15], [x + 1.85, y + 0.15], [x + 0.15, y + 0.95], [x + 1.85, y + 0.95]];
    for (const [px, py] of posts.slice(0, 2)) {
      const p = P(px, py);
      ctx.fillStyle = "#6e4a2a";
      ctx.fillRect(p.x - 2, p.y - 40, 4, 40);
    }
    // hay
    const hp = P(x + 0.45, y + 0.4);
    blob(ctx, hp.x, hp.y - 6, 18, 9, "#e2b955");
    blob(ctx, hp.x - 4, hp.y - 10, 9, 4, "#f2d27a");
    const n = o.animals;
    for (let i = 0; i < n; i++) {
      const p = P(x + 0.75 + i * 0.6, y + 1.2 + (i % 2) * 0.25);
      buffalo(ctx, p.x, p.y, t, i, 0.95);
    }
    for (const [px, py] of posts.slice(2)) {
      const p = P(px, py);
      ctx.fillStyle = "#7d5532";
      ctx.fillRect(p.x - 2, p.y - 40, 4, 40);
    }
    roof(ctx, x + 0.1, y + 0.1, 1.8, 0.9, 40, 16, { back: "#b88a3a", front: "#d9a94a", gable: "#a8772f", edge: "rgba(90,60,10,.4)", rows: "rgba(140,90,20,.45)" }, 0.08);
    front();
    return [];
  }
  return [];
}

// ============================================================================ workshops

export function factory(ctx, o, t, night, working) {
  const x = o.x, y = o.y;
  const c = P(x + 1, y + 1);
  shadow(ctx, c.x + 4, c.y + 6, 110, 42, 0.18);
  fillPoly(ctx, footprint(x, y, 2, 2, 0.05), "#cdb995");
  const lights = [];
  if (o.type === "coi-xay") {
    box(ctx, x + 0.25, y + 0.3, 1.4, 1.3, 10, { left: "#a7a29a", right: "#8d877e", top: "#bcb6ab", edge: "rgba(0,0,0,.18)" });
    box(ctx, x + 0.25, y + 0.3, 1.4, 1.3, 46, { left: "#c58a54", right: "#a46d3d", edge: "rgba(60,30,10,.4)" }, 10);
    // planks
    ctx.strokeStyle = "rgba(80,40,10,.3)";
    ctx.lineWidth = 1;
    for (let k = 1; k < 6; k++) {
      const a = P(x + 0.25, y + 1.6, 10 + k * 8), b = P(x + 1.65, y + 1.6, 10 + k * 8);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    fillPoly(ctx, [P(x + 0.7, y + 1.6, 10), P(x + 1.1, y + 1.6, 10), P(x + 1.1, y + 1.6, 40), P(x + 0.7, y + 1.6, 40)], "#5a361b");
    roof(ctx, x + 0.25, y + 0.3, 1.4, 1.3, 56, 26, { back: "#6b7d8a", front: "#86a0ad", gable: "#c58a54", edge: "rgba(20,30,40,.4)", rows: "rgba(40,60,70,.35)" }, 0.12);
    // the wheel on the right face
    const hub = P(x + 1.68, y + 0.95, 34);
    const rot = working ? t * 1.6 : 0.3;
    ctx.save();
    ctx.translate(hub.x, hub.y);
    ctx.transform(1, -0.5, 0, 1, 0, 0);
    ctx.strokeStyle = "#6e4a2a";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, TAU);
    ctx.stroke();
    for (let k = 0; k < 8; k++) {
      const a = rot + (k / 8) * TAU;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 24, Math.sin(a) * 24);
      ctx.stroke();
      ctx.fillStyle = "#8a5e35";
      ctx.save();
      ctx.translate(Math.cos(a) * 24, Math.sin(a) * 24);
      ctx.rotate(a);
      ctx.fillRect(-2, -5, 8, 10);
      ctx.restore();
    }
    blob(ctx, 0, 0, 4, 4, "#4a2e17");
    ctx.restore();
    // sacks of rice
    for (const [u, v] of [[0.3, 1.75], [0.55, 1.82]]) {
      const p = P(x + u, y + v);
      blob(ctx, p.x, p.y - 8, 8, 10, "#efe3c4");
      blob(ctx, p.x, p.y - 17, 4, 2, "#c9b88f");
    }
    if (night) lights.push(P(x + 0.9, y + 1.6, 26));
  } else if (o.type === "lo-banh") {
    box(ctx, x + 0.3, y + 0.25, 1.4, 1.2, 40, { left: "#d9744a", right: "#b85a35", edge: "rgba(80,20,10,.45)" });
    // bricks
    ctx.strokeStyle = "rgba(255,220,190,.35)";
    ctx.lineWidth = 1;
    for (let r = 1; r < 5; r++) {
      const a = P(x + 0.3, y + 1.45, r * 8), b = P(x + 1.7, y + 1.45, r * 8);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    // oven mouth
    const m = [P(x + 0.65, y + 1.45, 6), P(x + 1.25, y + 1.45, 6), P(x + 1.25, y + 1.45, 24), P(x + 0.65, y + 1.45, 24)];
    fillPoly(ctx, m, working || night ? "#ffb24a" : "#3a1d10", "rgba(60,20,5,.6)", 2);
    if (working) {
      const fl = 0.6 + Math.sin(t * 12) * 0.2;
      const mc = P(x + 0.95, y + 1.45, 12);
      blob(ctx, mc.x, mc.y, 10 * fl, 5, "rgba(255,240,140,.85)");
    }
    roof(ctx, x + 0.3, y + 0.25, 1.4, 1.2, 40, 24, RED_ROOF, 0.14);
    // chimney
    box(ctx, x + 1.2, y + 0.45, 0.22, 0.22, 34, { top: "#8a3d26", left: "#c25a3a", right: "#9d4630", edge: "rgba(0,0,0,.2)" }, 50);
    // awning & table of cakes
    const tb = P(x + 1.2, y + 1.8);
    blob(ctx, tb.x, tb.y - 10, 18, 7, "#8a5e35");
    blob(ctx, tb.x - 6, tb.y - 13, 5, 2.4, "#f2c14e");
    blob(ctx, tb.x + 6, tb.y - 12, 5, 2.4, "#f0a35a");
    if (working || night) lights.push(P(x + 0.95, y + 1.45, 14));
  } else if (o.type === "quay-nuoc") {
    // the cart
    box(ctx, x + 0.45, y + 0.6, 1.1, 0.8, 26, { top: "#e9e1cf", left: "#3f9e8a", right: "#2f7f6f", edge: "rgba(10,40,30,.4)" }, 10);
    for (const [u, v] of [[0.6, 1.42], [1.4, 1.42]]) {
      const p = P(x + u, y + v, 10);
      ctx.strokeStyle = "#333";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 7, 9, 0.5, 0, TAU);
      ctx.stroke();
    }
    // jars and canes on top
    const top = P(x + 1, y + 1, 36);
    for (const [dx, col] of [[-18, "#ff6f8a"], [-4, "#9be15d"], [10, "#f7d24a"]]) {
      blob(ctx, top.x + dx, top.y - 8, 6, 9, "rgba(255,255,255,.55)");
      blob(ctx, top.x + dx, top.y - 5, 5, 6, col);
    }
    ctx.strokeStyle = "#8a3d7a";
    ctx.lineWidth = 3;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.moveTo(top.x + 22 + k * 2, top.y);
      ctx.lineTo(top.x + 28 + k * 3, top.y - 38);
      ctx.stroke();
    }
    // the striped umbrella
    const pole = P(x + 1, y + 1, 36);
    ctx.fillStyle = "#666";
    ctx.fillRect(pole.x - 1.5, pole.y - 50, 3, 50);
    const spin = working ? Math.sin(t * 2) * 0.05 : 0;
    const uc = { x: pole.x, y: pole.y - 52 };
    for (let k = 0; k < 8; k++) {
      const a0 = (k / 8) * TAU + spin, a1 = ((k + 1) / 8) * TAU + spin;
      ctx.fillStyle = k % 2 ? "#ffffff" : "#e8433a";
      ctx.beginPath();
      ctx.moveTo(uc.x, uc.y - 16);
      ctx.lineTo(uc.x + Math.cos(a0) * 46, uc.y + Math.sin(a0) * 20);
      ctx.lineTo(uc.x + Math.cos(a1) * 46, uc.y + Math.sin(a1) * 20);
      ctx.closePath();
      ctx.fill();
    }
    blob(ctx, uc.x, uc.y - 16, 3, 3, "#e8433a");
    if (night) lights.push({ x: uc.x, y: uc.y + 10 });
  }
  return lights;
}

// ============================================================================ thumbnails

/** A canvas picture of a building or decoration, for the shop. */
export function thumbnail(kind, type, size = 132) {
  const canvas = document.createElement("canvas");
  const s = 2;
  canvas.width = size * s;
  canvas.height = size * s;
  const ctx = canvas.getContext("2d");
  const big = kind !== "decor";
  const scale = big ? 0.5 : 0.85;
  ctx.setTransform(s * scale, 0, 0, s * scale, (size * s) / 2, size * s * (big ? 0.48 : 0.52));
  const o = big ? { kind, type, x: -1, y: -1, animals: kind === "pen" ? 2 : 0, queue: [], done: [] } : { kind, type, x: -0.5, y: -0.5 };
  ctx.translate(0, big ? 40 : 30);
  if (big) fillPoly(ctx, footprint(o.x, o.y, 2, 2, -0.1), "rgba(143,209,106,.9)");
  else fillPoly(ctx, footprint(o.x, o.y, 1, 1, -0.05), "rgba(143,209,106,.9)");
  if (kind === "pen") pen(ctx, o, 1.2, false);
  else if (kind === "factory") factory(ctx, o, 1.2, false, true);
  else decor(ctx, o, 1.2, false);
  return canvas.toDataURL();
}

export function cropThumb(id, size = 96) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size * 2;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(1.6, 0, 0, 1.6, size, size * 1.15);
  soil(ctx, -0.5, -0.5, false);
  crop(ctx, -0.5, -0.5, id, 4, 1.3);
  return canvas.toDataURL();
}

