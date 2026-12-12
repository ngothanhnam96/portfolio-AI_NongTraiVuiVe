// The living picture of the farm: camera, cached terrain, depth-sorted objects, day and
// night, weather, particles, and the status bubbles over things that need you.

import { PEN, RECIPE, sizeOf } from "../core/data.js";
import { MAP, isRipe, stageOf, weatherAt } from "../core/farm.js";
import { hash01 } from "../core/rng.js";
import { HH, HW, P, beCom, crop, decor, drawTerrain, factory, footprint, house, pen, soil, weed } from "./art.js";
import { iconImage } from "./icons.js";

export const DAY_MS = 12 * 60e3; // one day on the farm lasts 12 real minutes
const RING = 5;
const DEPTH = 26;

// Light through the day: [phase, multiply colour, strength, sky top, sky bottom, name]
const KEYS = [
  [0.0, [255, 196, 170], 0.35, [255, 170, 150], [255, 222, 180], "Bình minh"],
  [0.08, [255, 244, 224], 0.1, [128, 200, 255], [214, 240, 255], "Buổi sáng"],
  [0.3, [255, 255, 255], 0, [110, 190, 255], [205, 236, 255], "Buổi trưa"],
  [0.55, [255, 236, 206], 0.16, [120, 190, 250], [222, 236, 240], "Buổi chiều"],
  [0.68, [255, 172, 100], 0.6, [255, 150, 110], [255, 214, 150], "Hoàng hôn"],
  [0.76, [150, 130, 220], 0.48, [90, 80, 160], [220, 140, 150], "Chạng vạng"],
  [0.82, [90, 110, 190], 0.52, [20, 30, 70], [50, 60, 120], "Đêm"],
  [0.95, [90, 110, 190], 0.52, [20, 30, 70], [50, 60, 120], "Đêm"],
  [1.0, [255, 196, 170], 0.35, [255, 170, 150], [255, 222, 180], "Bình minh"],
];

const lerp = (a, b, k) => a + (b - a) * k;
const lerp3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

export function dayLight(phase) {
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1][0] <= phase) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const k = Math.max(0, Math.min(1, (phase - a[0]) / (b[0] - a[0] || 1)));
  const night = phase > 0.72 && phase < 1 ? Math.min(1, (phase - 0.72) / 0.08, (1 - phase) / 0.05) : 0;
  return {
    tint: lerp3(a[1], b[1], k),
    strength: lerp(a[2], b[2], k),
    skyTop: lerp3(a[3], b[3], k),
    skyBottom: lerp3(a[4], b[4], k),
    name: k < 0.5 ? a[5] : b[5],
    night: Math.max(0, night),
  };
}

export function createScene(canvas) {
  const ctx = canvas.getContext("2d");
  const cam = { x: P(8, 8).x, y: P(8, 8).y, z: 0.7, tz: 0.7 };
  let W = 0, H = 0, dpr = 1;
  let terrain = null;
  let terrainKey = "";
  const parts = [];
  const pops = [];
  const rings = [];
  const anims = new Map();
  let reduced = false;

  // offscreen terrain bounds
  const left = P(-RING, MAP + RING).x, right = P(MAP + RING, -RING).x;
  const top = P(-RING, -RING).y, bottom = P(MAP + RING, MAP + RING).y + DEPTH + 10;

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }

  function buildTerrain(parcels) {
    const key = parcels.map((p) => (p ? 1 : 0)).join("");
    if (key === terrainKey && terrain) return;
    terrainKey = key;
    const scale = (window.devicePixelRatio || 1) >= 1.5 && Math.min(innerWidth, innerHeight) > 600 ? 1.2 : 1;
    terrain = document.createElement("canvas");
    terrain.width = Math.ceil((right - left) * scale);
    terrain.height = Math.ceil((bottom - top) * scale);
    const t = terrain.getContext("2d");
    t.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
    drawTerrain(t, parcels, MAP, RING);
    terrain.scale = scale;
  }

  // ------------------------------------------------------------------ camera

  const toScreen = (wx, wy) => ({ x: (wx - cam.x) * cam.z + W / 2, y: (wy - cam.y) * cam.z + H / 2 });
  const toWorld = (sx, sy) => ({ x: (sx - W / 2) / cam.z + cam.x, y: (sy - H / 2) / cam.z + cam.y });

  function clampCam() {
    const minX = P(0, MAP).x, maxX = P(MAP, 0).x;
    const minY = P(0, 0).y - 120, maxY = P(MAP, MAP).y;
    cam.x = Math.max(minX, Math.min(maxX, cam.x));
    cam.y = Math.max(minY, Math.min(maxY, cam.y));
  }

  function zoomAt(f, sx = W / 2, sy = H / 2, easing = false) {
    const before = toWorld(sx, sy);
    cam.z = Math.max(0.32, Math.min(1.7, cam.z * f));
    if (!easing) cam.tz = cam.z;
    const after = toWorld(sx, sy);
    cam.x += before.x - after.x;
    cam.y += before.y - after.y;
    clampCam();
  }

  function panBy(dx, dy) {
    cam.x -= dx / cam.z;
    cam.y -= dy / cam.z;
    clampCam();
  }

  /** The tile under a screen point, preferring tall objects drawn over it. */
  function pick(state, sx, sy) {
    const w = toWorld(sx, sy);
    const HEIGHT = { house: 130, factory: 110, pen: 50, decor: 85, plot: 30, weed: 26 };
    let best = null;
    for (const o of state.objects) {
      const s = sizeOf(o);
      const l = P(o.x, o.y + s).x, r = P(o.x + s, o.y).x;
      const b = P(o.x + s, o.y + s).y, tp = P(o.x, o.y).y - (HEIGHT[o.kind] ?? 40);
      if (w.x < l || w.x > r || w.y < tp || w.y > b) continue;
      // inside the diamond, or above it within the object's height
      const t = tileOf(w.x, w.y);
      const onBase = t.x >= o.x && t.x < o.x + s && t.y >= o.y && t.y < o.y + s;
      const above = !onBase && o.kind !== "plot" && o.kind !== "weed" && w.y < P(o.x + s / 2, o.y + s / 2).y && Math.abs(w.x - P(o.x + s / 2, o.y + s / 2).x) < (r - l) * 0.38;
      if (!onBase && !above) continue;
      const key = o.x + o.y + 2 * (s - 1);
      if (!best || key > best.key) best = { o, key };
    }
    const tile = tileOf(w.x, w.y);
    return { tile, obj: best?.o ?? null };
  }

  function tileOf(wx, wy) {
    return { x: Math.floor((wx / HW + wy / HH) / 2), y: Math.floor((wy / HH - wx / HW) / 2) };
  }

  function screenOf(tx, ty, h = 0) {
    const p = P(tx, ty, h);
    return toScreen(p.x, p.y);
  }

  function focus(tx, ty, z = null) {
    const p = P(tx, ty);
    cam.x = p.x;
    cam.y = p.y;
    if (z) cam.z = cam.tz = z;
    clampCam();
  }

  // ------------------------------------------------------------------ effects

  function burst(tx, ty, h, kind, n = 12, colors = null) {
    if (reduced) n = Math.ceil(n / 3);
    const p = P(tx, ty, h);
    const COL = {
      leaf: ["#5dbb44", "#7fd36b", "#3f8a2c", "#a8e07a"],
      spark: ["#fff6b0", "#ffe27a", "#ffffff"],
      dust: ["#c9a46a", "#b38a52", "#dcc394"],
      drop: ["#8fd6ff", "#5fb3e0", "#d8f2ff"],
      soil: ["#7a5232", "#9b6a3c", "#5d3b23"],
      coin: ["#ffd45a", "#f2b632"],
      smoke: ["rgba(240,240,240,.7)"],
      petal: ["#ff9cc4", "#ffd1e8", "#fff"],
    }[kind];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = kind === "smoke" ? 10 : 60 + Math.random() * 120;
      parts.push({
        x: p.x + (Math.random() - 0.5) * 24,
        y: p.y + (Math.random() - 0.5) * 10,
        vx: Math.cos(a) * sp * (kind === "drop" ? 0.6 : 1),
        vy: kind === "smoke" ? -20 - Math.random() * 15 : -Math.abs(Math.sin(a)) * sp - 60,
        g: kind === "smoke" ? -6 : kind === "spark" ? 80 : 380,
        life: 0,
        max: kind === "smoke" ? 2.4 : 0.6 + Math.random() * 0.6,
        size: kind === "smoke" ? 7 + Math.random() * 6 : kind === "spark" ? 2.5 + Math.random() * 2.5 : 2.5 + Math.random() * 3,
        color: (colors ?? COL)[Math.floor(Math.random() * (colors ?? COL).length)],
        kind,
        rot: Math.random() * 6,
        vr: (Math.random() - 0.5) * 10,
      });
    }
  }

  function text(tx, ty, h, str, color = "#fff", fs = 26) {
    const p = P(tx, ty, h);
    parts.push({ x: p.x, y: p.y, vx: 0, vy: -55, g: 0, life: 0, max: 1.3, size: 1, color, kind: "text", text: str, fs });
  }

  /** A crop leaping out of its plot when harvested. */
  function popCrop(tx, ty, id, now) {
    pops.push({ tx, ty, id, t0: now });
  }

  /**
   * A ring of light opening on the ground, flattened to the isometric grid, with
   * a short pool of light inside it. This is what gives a harvest its weight:
   * the plot answers back instead of only the crop moving.
   */
  function ring(tx, ty, { color = "255,234,176", max = 74, life = 0.52 } = {}) {
    rings.push({ p: P(tx, ty), color, max, life: 0, maxLife: reduced ? life * 0.5 : life });
  }

  function drawRings(dt) {
    if (!rings.length) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.life += dt;
      const k = r.life / r.maxLife;
      if (k >= 1) {
        rings.splice(i, 1);
        continue;
      }
      const rad = 8 + (1 - (1 - k) ** 3) * r.max;
      if (k < 0.5) {
        const g = ctx.createRadialGradient(r.p.x, r.p.y, 2, r.p.x, r.p.y, rad);
        g.addColorStop(0, `rgba(${r.color},${(0.46 * (1 - k * 2)).toFixed(3)})`);
        g.addColorStop(1, `rgba(${r.color},0)`);
        ctx.fillStyle = g;
        ctx.save();
        ctx.translate(r.p.x, r.p.y);
        ctx.scale(1, 0.5);
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = (1 - k) ** 1.4 * 0.78;
      ctx.strokeStyle = `rgb(${r.color})`;
      ctx.lineWidth = 1.5 + 6 * (1 - k);
      ctx.beginPath();
      ctx.ellipse(r.p.x, r.p.y, rad, rad * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function animate(id, kind, now) {
    anims.set(id, { kind, t0: now });
  }

  function squashOf(id, now) {
    const a = anims.get(id);
    if (!a) return null;
    const t = (now - a.t0) / 1000;
    if (t > 0.6) {
      anims.delete(id);
      return null;
    }
    const k = Math.exp(-t * 7) * Math.sin(t * 26);
    return a.kind === "plant" ? { sx: 1 + k * 0.25, sy: 1 - k * 0.3, s: Math.min(1, t * 5) } : { sx: 1 - k * 0.08, sy: 1 + k * 0.12, s: 1 };
  }

  // ------------------------------------------------------------------ render

  function render(state, ui, now) {
    const t = now / 1000;
    reduced = ui.reducedMotion;
    if (canvas.clientWidth !== W || canvas.clientHeight !== H) resize();
    buildTerrain(state.parcels);
    // ease zoom toward its target
    const dtz = Math.min(0.1, (now - (render.last ?? now)) / 1000);
    render.last = now;
    if (Math.abs(cam.tz - cam.z) > 0.001) zoomAt(lerp(1, cam.tz / cam.z, 1 - Math.exp(-dtz * 6)), W / 2, H / 2, true);

    const phase = ui.phase;
    const light = dayLight(phase);
    const weather = ui.weather ?? weatherAt(state.seed, state.time);
    const night = light.night;

    // sky / haze behind everything
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    const wet = weather === "rain" ? 0.45 : weather === "cloud" ? 0.18 : 0;
    sky.addColorStop(0, rgb(lerp3(light.skyTop, [150, 160, 175], wet)));
    sky.addColorStop(1, rgb(lerp3(light.skyBottom, [190, 200, 205], wet)));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    drawSkyClouds(t, W, H, light, wet);

    // world
    const z = cam.z * dpr;
    ctx.setTransform(z, 0, 0, z, (W / 2 - cam.x * cam.z) * dpr, (H / 2 - cam.y * cam.z) * dpr);
    ctx.drawImage(terrain, left, top, terrain.width / terrain.scale, terrain.height / terrain.scale);
    drawParcelEdges(state, ui, t);

    // ground pass: soil under every plot
    for (const o of state.objects) {
      if (o.kind === "plot") soil(ctx, o.x, o.y, !!o.crop?.watered && !isRipe(o.crop));
    }
    drawRings(1 / 60);
    if (ui.hover && ui.showHover) hoverTile(ui.hover, ui.hoverOk);

    // sorted pass
    const list = [];
    for (const o of state.objects) {
      const s = sizeOf(o);
      list.push({ key: o.x + o.y + 2 * (s - 1) + (o.kind === "plot" ? -0.1 : 0), o });
    }
    const home = state.objects.find((o) => o.kind === "house");
    if (home) list.push({ key: home.x + home.y + 2.6, girl: { x: home.x + 0.85, y: home.y + 2.35 } });
    list.sort((a, b) => a.key - b.key || a.o?.x - b.o?.x);
    const lights = [];
    const wind = weather === "rain" ? 2.2 : weather === "cloud" ? 1.4 : 1;
    for (const it of list) {
      if (it.girl) {
        const p = P(it.girl.x, it.girl.y);
        beCom(ctx, p.x, p.y, t, 1.05, Math.sin(t * 0.35) > 0.82);
        continue;
      }
      const o = it.o;
      if (ui.moving === o.id) ctx.globalAlpha = 0.35;
      const sq = squashOf(o.id, now);
      if (sq && o.kind !== "plot") {
        const c = P(o.x + sizeOf(o) / 2, o.y + sizeOf(o) / 2);
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.scale(sq.sx, sq.sy);
        ctx.translate(-c.x, -c.y);
      }
      if (o.kind === "plot" && o.crop) {
        crop(ctx, o.x, o.y, o.crop.id, stageOf(o.crop), t, { wind, scale: sq?.s ?? 1, squashX: sq?.sx, squashY: sq?.sy, pest: o.crop.pest });
        if (isRipe(o.crop)) twinkle(o, t);
      } else if (o.kind === "house") {
        lights.push(...house(ctx, o, t, night > 0.3).lights);
      } else if (o.kind === "pen") pen(ctx, o, t, night > 0.3);
      else if (o.kind === "factory") lights.push(...factory(ctx, o, t, night > 0.3, o.queue.length > 0));
      else if (o.kind === "decor") {
        decor(ctx, o, t, night > 0.3);
        if (o.type === "den-long") lights.push({ ...P(o.x + 0.5, o.y + 0.5), y: P(o.x + 0.5, o.y + 0.5).y - 45, x: P(o.x + 0.5, o.y + 0.5).x + 14, big: true });
      } else if (o.kind === "weed") weed(ctx, o, t);
      if (sq && o.kind !== "plot") ctx.restore();
      ctx.globalAlpha = 1;
      // smoke from a working oven
      if (o.kind === "factory" && o.type === "lo-banh" && o.queue.length && Math.random() < 0.06 && !reduced) burst(o.x + 1.31, o.y + 0.56, 92, "smoke", 1);
    }

    // harvest pops
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i];
      const k = (now - p.t0) / 450;
      if (k >= 1) {
        pops.splice(i, 1);
        continue;
      }
      ctx.save();
      const c = P(p.tx + 0.5, p.ty + 0.5);
      // it leaves the ground fast and slows at the top, like something thrown
      const lift = Math.sin(Math.min(1, k * 1.12) * Math.PI * 0.6) * 56;
      ctx.globalAlpha = (1 - k) * 0.3;
      ctx.fillStyle = "#3a2a16";
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 4, 22 * (1 - lift / 110), 9 * (1 - lift / 110), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1 - k * k;
      ctx.translate(c.x, c.y - lift);
      const s = 1 + Math.sin(k * Math.PI) * 0.38;
      ctx.scale(s, s * (1 + Math.sin(k * Math.PI * 2) * 0.08));
      ctx.translate(-c.x, -c.y);
      crop(ctx, p.tx, p.ty, p.id, 4, t);
      ctx.restore();
    }

    if (ui.ghost) ghost(state, ui.ghost, t);
    drawCloudShadows(t, light, night);
    drawParticles(1 / 60);
    drawBubbles(state, ui, t, now);

    // ---- screen-space light and weather
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const k = light.strength + wet * 0.3;
    if (k > 0.01) {
      ctx.globalCompositeOperation = "multiply";
      const tint = lerp3(lerp3([255, 255, 255], light.tint, Math.min(1, light.strength / 0.6)), [175, 185, 200], wet * 0.6);
      ctx.fillStyle = rgb(lerp3([255, 255, 255], tint, Math.min(1, k * 1.5)));
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "source-over";
    }
    if (night > 0.05) drawLights(lights, night, t);
    if (weather === "sun" && phase < 0.74 && night < 0.05) sunRays(t, phase);
    if (weather === "rain") rain(t);
    if (night > 0.2) fireflies(state, t, night);
    // warm golden-hour glow from the bottom
    if (light.strength > 0.2 && night < 0.5) {
      ctx.globalCompositeOperation = "screen";
      const g = ctx.createLinearGradient(0, H, 0, H * 0.4);
      g.addColorStop(0, rgb(light.tint, 0.3 * (1 - night)));
      g.addColorStop(1, rgb(light.tint, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "source-over";
    }
    // the frame settles back at its corners, so the farm sits in a picture
    ctx.globalCompositeOperation = "multiply";
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.48, Math.min(W, H) * 0.34, W * 0.5, H * 0.52, Math.max(W, H) * 0.72);
    vig.addColorStop(0, "rgba(255,255,255,1)");
    vig.addColorStop(1, `rgba(${184 - night * 60},${196 - night * 70},${170 - night * 40},1)`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = "source-over";

    return { light, weather };
  }

  function drawParcelEdges(state, ui, t) {
    // dashed fence along the border between owned and wild land; price signs on buyable parcels
    ctx.strokeStyle = "rgba(255,255,255,.55)";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -t * 8;
    for (let py = 0; py < 4; py++) {
      for (let px = 0; px < 4; px++) {
        if (!state.parcels[py * 4 + px]) continue;
        for (const [dx, dy, a, b] of [[1, 0, [px + 1, py], [px + 1, py + 1]], [-1, 0, [px, py], [px, py + 1]], [0, 1, [px, py + 1], [px + 1, py + 1]], [0, -1, [px, py], [px + 1, py]]]) {
          const nx = px + dx, ny = py + dy;
          if (nx < 0 || ny < 0 || nx > 3 || ny > 3 || state.parcels[ny * 4 + nx]) continue;
          const p = P(a[0] * 4, a[1] * 4), q = P(b[0] * 4, b[1] * 4);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.stroke();
        }
      }
    }
    ctx.setLineDash([]);
    for (const s of ui.signs ?? []) sign(s, t);
  }

  function sign(s, t) {
    const p = P(s.px * 4 + 2, s.py * 4 + 2);
    const bob = Math.sin(t * 2 + s.px) * 2;
    ctx.fillStyle = "#7a5230";
    ctx.fillRect(p.x - 2.5, p.y - 46, 5, 46);
    const w = 86, h = 30;
    ctx.fillStyle = s.ok ? "#ffe9a8" : "#e9e1cf";
    ctx.strokeStyle = "#8a5e35";
    ctx.lineWidth = 3;
    roundRect(p.x - w / 2, p.y - 78 + bob, w, h, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#5a3a1c";
    ctx.font = "800 15px 'Baloo 2', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(s.label, p.x, p.y - 62 + bob);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function hoverTile(h, ok) {
    const pts = footprint(h.x, h.y, h.size ?? 1, h.size ?? 1, 0.02);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.closePath();
    ctx.fillStyle = ok ? "rgba(255,255,255,.18)" : "rgba(255,90,90,.18)";
    ctx.fill();
    ctx.strokeStyle = ok ? "rgba(255,255,255,.8)" : "rgba(255,120,120,.8)";
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  function ghost(state, g, t) {
    hoverTile({ x: g.x, y: g.y, size: g.size }, g.ok);
    ctx.globalAlpha = 0.72 + Math.sin(t * 6) * 0.08;
    const o = { ...g.obj, x: g.x, y: g.y };
    if (o.kind === "pen") pen(ctx, { animals: 1, ...o }, t, false);
    else if (o.kind === "factory") factory(ctx, { queue: [], done: [], ...o }, t, false, false);
    else if (o.kind === "decor") decor(ctx, o, t, false);
    else if (o.kind === "house") house(ctx, o, t, false);
    else if (o.kind === "plot") soil(ctx, o.x, o.y, false);
    ctx.globalAlpha = 1;
  }

  function twinkle(o, t) {
    const k = (Math.sin(t * 3 + o.x * 1.7 + o.y) + 1) / 2;
    if (k < 0.55) return;
    const p = P(o.x + 0.3 + hash01(o.x, o.y) * 0.4, o.y + 0.3, 30 + hash01(o.y, o.x) * 18);
    const r = (k - 0.55) * 18;
    ctx.fillStyle = "rgba(255,250,200,.95)";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - r);
    ctx.quadraticCurveTo(p.x, p.y, p.x + r * 0.6, p.y);
    ctx.quadraticCurveTo(p.x, p.y, p.x, p.y + r);
    ctx.quadraticCurveTo(p.x, p.y, p.x - r * 0.6, p.y);
    ctx.quadraticCurveTo(p.x, p.y, p.x, p.y - r);
    ctx.fill();
  }

  function bubble(x, y, iconId, t, opts = {}) {
    const bob = opts.still ? 0 : Math.sin(t * 3 + x * 0.01) * 3;
    const r = opts.r ?? 19;
    const cy = y - r - 10 + bob;
    ctx.fillStyle = "rgba(40,30,10,.18)";
    ctx.beginPath();
    ctx.ellipse(x, y, 10, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = opts.bg ?? "#fffdf6";
    ctx.strokeStyle = opts.border ?? "rgba(160,120,60,.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, cy, r, 0, Math.PI * 2);
    ctx.moveTo(x - 6, cy + r - 2);
    ctx.lineTo(x, cy + r + 8);
    ctx.lineTo(x + 6, cy + r - 2);
    ctx.fill();
    ctx.stroke();
    if (opts.progress != null) {
      ctx.strokeStyle = "rgba(0,0,0,.08)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, cy, r - 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "#5dbb44";
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(x, cy, r - 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * opts.progress);
      ctx.stroke();
      ctx.lineCap = "butt";
    }
    const img = iconImage(iconId);
    if (img?.complete && img.naturalWidth) {
      ctx.globalAlpha = opts.dim ? 0.55 : 1;
      const s = r * 1.5;
      ctx.drawImage(img, x - s / 2, cy - s / 2, s, s);
      ctx.globalAlpha = 1;
    }
    if (opts.badge) {
      ctx.fillStyle = "#e8433a";
      ctx.beginPath();
      ctx.arc(x + r * 0.75, cy - r * 0.7, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "800 11px 'Baloo 2', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(opts.badge, x + r * 0.75, cy - r * 0.7 + 0.5);
    }
  }

  function drawBubbles(state, ui, t) {
    for (const o of state.objects) {
      if (o.kind === "plot" && o.crop?.pest) {
        const p = P(o.x + 0.5, o.y + 0.5, 34);
        bubble(p.x, p.y, "bug", t, { r: 16, bg: "#fff1f0", border: "rgba(200,60,50,.6)" });
      } else if (o.kind === "plot" && o.crop && !o.crop.watered && !isRipe(o.crop) && ui.tool === "water") {
        const p = P(o.x + 0.5, o.y + 0.5, 24);
        bubble(p.x, p.y, "drop", t, { r: 13, still: true });
      } else if (o.kind === "pen") {
        const def = PEN.get(o.type);
        const p = P(o.x + 1, o.y + 1, 70);
        if (o.ready) bubble(p.x, p.y, def.product, t, { badge: o.ready > 1 ? String(o.ready) : null });
        else if (o.timer != null) bubble(p.x, p.y, def.product, t, { progress: 1 - o.timer / (def.time * 1000), dim: true, still: true, r: 16 });
        else bubble(p.x, p.y, def.feed[0], t, { r: 16, bg: "#fff8e0", border: "rgba(220,150,40,.8)" });
      } else if (o.kind === "factory") {
        const p = P(o.x + 1, o.y + 1, 118);
        if (o.done.length) bubble(p.x, p.y, o.done[0], t, { badge: o.done.length > 1 ? String(o.done.length) : null });
        else if (o.queue.length) {
          const head = o.queue[0];
          bubble(p.x, p.y, head.recipe, t, { progress: 1 - head.left / (RECIPE.get(head.recipe).time * 1000), dim: true, still: true, r: 16 });
        }
      }
    }
  }

  function drawParticles(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += dt;
      if (p.life >= p.max) {
        parts.splice(i, 1);
        continue;
      }
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.985;
      p.rot += p.vr * dt;
      const k = 1 - p.life / p.max;
      ctx.globalAlpha = Math.min(1, k * 1.6);
      if (p.kind === "text") {
        const fs = p.fs ?? 26;
        // the first moments punch a little past the final size
        const punch = p.life < 0.16 ? 1 + (1 - p.life / 0.16) * 0.3 : 1;
        ctx.font = `800 ${(fs * punch).toFixed(1)}px 'Baloo 2', system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.lineWidth = 5 * punch;
        ctx.strokeStyle = "rgba(60,30,0,.7)";
        ctx.strokeText(p.text, p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      } else if (p.kind === "spark") {
        ctx.fillStyle = p.color;
        const r = p.size * (0.5 + k);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - r * 2);
        ctx.lineTo(p.x + r * 0.5, p.y);
        ctx.lineTo(p.x, p.y + r * 2);
        ctx.lineTo(p.x - r * 0.5, p.y);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(p.x - r * 2, p.y);
        ctx.lineTo(p.x, p.y + r * 0.5);
        ctx.lineTo(p.x + r * 2, p.y);
        ctx.lineTo(p.x, p.y - r * 0.5);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === "leaf" || p.kind === "petal") {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.6, p.size * 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.kind === "smoke") {
        ctx.globalAlpha = k * 0.5;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x + Math.sin(p.life * 2) * 4, p.y, p.size * (1.6 - k), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawSkyClouds(t, W, H, light, wet) {
    const n = 6;
    for (let i = 0; i < n; i++) {
      const sp = 6 + i * 2;
      const x = ((hash01(i, 1) * (W + 400) + t * sp) % (W + 400)) - 200;
      const y = H * (0.04 + hash01(i, 2) * 0.22);
      const s = 0.6 + hash01(i, 3) * 0.8;
      const a = (0.5 + wet * 0.4) * (1 - light.night * 0.6);
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      for (const [dx, dy, r] of [[0, 0, 34], [34, -8, 40], [70, 2, 30], [30, 12, 34]]) {
        ctx.beginPath();
        ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawCloudShadows(t, light, night) {
    if (night > 0.6) return;
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    for (let i = 0; i < 3; i++) {
      const x = ((t * 14 + hash01(i, 9) * 3000) % 3600) - 1800;
      const y = P(0, 0).y + hash01(i, 8) * 900;
      const g = ctx.createRadialGradient(x, y, 20, x, y, 260);
      g.addColorStop(0, "rgba(170,180,190,.28)");
      g.addColorStop(1, "rgba(170,180,190,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, 320, 150, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawLights(lights, night, t) {
    ctx.globalCompositeOperation = "lighter";
    for (const l of lights) {
      const s = toScreen(l.x, l.y);
      const r = (l.big ? 90 : 70) * cam.z * (0.95 + Math.sin(t * 5 + l.x) * 0.04);
      const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
      g.addColorStop(0, `rgba(255,200,110,${0.55 * night})`);
      g.addColorStop(0.4, `rgba(255,160,70,${0.2 * night})`);
      g.addColorStop(1, "rgba(255,140,60,0)");
      ctx.fillStyle = g;
      ctx.fillRect(s.x - r, s.y - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = "source-over";
  }

  function fireflies(state, t, night) {
    ctx.globalCompositeOperation = "lighter";
    const n = reduced ? 10 : 28;
    for (let i = 0; i < n; i++) {
      const bx = -1 + hash01(i, 21) * 18, by = -1 + hash01(i, 22) * 18;
      const w = P(bx + Math.sin(t * 0.3 + i) * 0.6, by + Math.cos(t * 0.27 + i * 2) * 0.6, 20 + Math.sin(t + i) * 12);
      const s = toScreen(w.x, w.y);
      const blink = (Math.sin(t * 2.2 + i * 1.7) + 1) / 2;
      const r = 10 * cam.z + 4;
      const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
      g.addColorStop(0, `rgba(230,255,140,${0.9 * blink * night})`);
      g.addColorStop(1, "rgba(200,255,120,0)");
      ctx.fillStyle = g;
      ctx.fillRect(s.x - r, s.y - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = "source-over";
  }

  function sunRays(t, phase) {
    ctx.globalCompositeOperation = "screen";
    // morning rays are pale gold; late afternoon rays are amber and slant the other way
    const late = phase > 0.5;
    const a = late ? Math.min(1, (phase - 0.5) / 0.08) * Math.min(1, (0.74 - phase) / 0.05) * 0.22 : Math.min(1, phase / 0.05) * Math.min(1, (0.5 - phase) / 0.08) * 0.16;
    const col = late ? "255,190,120" : "255,245,200";
    for (let i = 0; i < 5; i++) {
      const breathe = reduced ? 1 : 0.7 + Math.sin(t * 0.4 + i * 1.3) * 0.3;
      const dir = late ? -1 : 1;
      const x0 = late ? W * (0.95 - i * 0.16) : W * (0.05 + i * 0.16);
      const g = ctx.createLinearGradient(x0, 0, x0 + dir * H * 0.6, H);
      g.addColorStop(0, `rgba(${col},${a * breathe})`);
      g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x0, -10);
      ctx.lineTo(x0 + dir * (40 + i * 12), -10);
      ctx.lineTo(x0 + dir * (H * 0.7 + 140), H);
      ctx.lineTo(x0 + dir * (H * 0.7 + 30), H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  }

  function rain(t) {
    ctx.strokeStyle = "rgba(220,235,255,.55)";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    const n = reduced ? 50 : 160;
    for (let i = 0; i < n; i++) {
      const x = (hash01(i, 31) * (W + 200) + t * 120) % (W + 200) - 100;
      const y = (hash01(i, 32) * H + t * (700 + hash01(i, 33) * 300)) % (H + 40) - 20;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + 16);
    }
    ctx.stroke();
    // splashes
    ctx.strokeStyle = "rgba(230,240,255,.5)";
    for (let i = 0; i < 18; i++) {
      const ph = (t * 1.5 + hash01(i, 41)) % 1;
      const x = hash01(i, 42 + Math.floor(t * 1.5 + hash01(i, 41))) * W;
      const y = H * 0.25 + hash01(i, 43 + Math.floor(t * 1.5 + hash01(i, 41))) * H * 0.75;
      ctx.globalAlpha = 1 - ph;
      ctx.beginPath();
      ctx.ellipse(x, y, 4 + ph * 10, 1.5 + ph * 3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  resize();
  return {
    render,
    pick,
    screenOf,
    toScreen,
    toWorld,
    zoomAt,
    zoomTo(z) {
      cam.tz = Math.max(0.32, Math.min(1.7, z));
    },
    panBy,
    focus,
    burst,
    text,
    popCrop,
    ring,
    animate,
    cam,
    resize,
    invalidate() {
      terrainKey = "";
    },
  };
}

