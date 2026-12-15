// SVG icons drawn in code: every crop and good, the tools, the HUD, and the faces of Bé Cốm
// and the customers. icon(id) gives markup; iconImage(id) gives a cached <img> for the canvas.

const S = (inner, label = "") =>
  `<svg viewBox="0 0 64 64" class="ic" aria-hidden="${label ? "false" : "true"}"${label ? ` role="img" aria-label="${label}"` : ""}>` +
  `<ellipse cx="32" cy="57" rx="20" ry="4" fill="rgba(60,40,10,.18)"/>${inner}</svg>`;

const shine = (x, y, rx, ry, r = -20) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${r} ${x} ${y})" fill="#fff" opacity=".45"/>`;

const ART = {
  // ------------------------------------------------------------------ crops
  "rau-muong": `
    <g stroke="#3f8a2c" stroke-width="3" stroke-linecap="round" fill="none">
      <path d="M30 52 Q24 34 14 18"/><path d="M32 52 Q32 30 30 10"/><path d="M34 52 Q40 32 50 16"/><path d="M31 52 Q28 36 22 24"/></g>
    <g fill="#5dbb44" stroke="#3f8a2c" stroke-width="1.5">
      <path d="M14 18 q-8 -2 -6 -10 q8 2 6 10z"/><path d="M30 10 q-5 -7 0 -9 q5 2 0 9z"/><path d="M50 16 q8 -4 9 4 q-8 3 -9 -4z"/><path d="M22 24 q-9 0 -9 -7 q8 0 9 7z"/></g>
    <rect x="25" y="40" width="14" height="6" rx="3" fill="#e2443a"/>${shine(28, 42, 3, 1.2, 0)}`,
  lua: `
    <g stroke="#c9962c" stroke-width="2.4" stroke-linecap="round" fill="none">
      <path d="M32 54 L32 22"/><path d="M30 54 L22 20"/><path d="M34 54 L42 20"/><path d="M28 54 L14 26"/><path d="M36 54 L50 26"/></g>
    <g fill="#f4c84e" stroke="#c9962c" stroke-width="1">
      ${[[32, 18], [22, 16], [42, 16], [14, 22], [50, 22]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="4" ry="7"/><ellipse cx="${x - 3}" cy="${y + 7}" rx="2.6" ry="4"/><ellipse cx="${x + 3}" cy="${y + 7}" rx="2.6" ry="4"/>`).join("")}</g>
    <rect x="24" y="40" width="16" height="6" rx="3" fill="#7a4a28"/>`,
  ngo: `
    <path d="M18 54 Q10 30 30 8 Q22 34 30 54z" fill="#7cc04f" stroke="#4f8f2f" stroke-width="1.5"/>
    <ellipse cx="34" cy="30" rx="11" ry="21" fill="#f5cf3c" stroke="#c99a1c" stroke-width="1.5" transform="rotate(12 34 30)"/>
    <g fill="#ffe68a">${[0, 1, 2, 3, 4, 5].map((r) => [0, 1, 2].map((c) => `<circle cx="${29 + c * 5 + r * 0.9}" cy="${14 + r * 6}" r="2"/>`).join("")).join("")}</g>
    <path d="M46 54 Q54 30 38 10 Q44 34 34 54z" fill="#8ed05a" stroke="#4f8f2f" stroke-width="1.5"/>
    ${shine(29, 20, 3, 7, 12)}`,
  "khoai-lang": `
    <path d="M40 18 q6 -10 14 -8 q-2 8 -14 8z" fill="#5dae3f"/>
    <ellipse cx="26" cy="40" rx="17" ry="11" transform="rotate(-20 26 40)" fill="#a24f8f" stroke="#6d2d5f" stroke-width="1.5"/>
    <ellipse cx="42" cy="30" rx="13" ry="9" transform="rotate(-35 42 30)" fill="#b8609f" stroke="#6d2d5f" stroke-width="1.5"/>
    <g stroke="#6d2d5f" stroke-width="1.2" stroke-linecap="round"><path d="M20 38 l3 2"/><path d="M30 44 l2 2"/><path d="M40 28 l2 2"/></g>
    ${shine(20, 34, 6, 2.5, -20)}${shine(39, 25, 4, 2, -35)}`,
  ot: `
    <path d="M22 14 q-4 26 10 40 q4 -16 -2 -38z" fill="#e8352b" stroke="#a51d15" stroke-width="1.5"/>
    <path d="M38 12 q-2 26 14 38 q2 -18 -6 -38z" fill="#f2483a" stroke="#a51d15" stroke-width="1.5"/>
    <path d="M20 14 q4 -6 10 0 q-4 4 -10 0z M36 12 q4 -6 10 0 q-4 4 -10 0z" fill="#4f9d36"/>
    <path d="M25 10 q0 -6 4 -8 M41 8 q0 -6 4 -8" stroke="#3e7a26" stroke-width="2.4" fill="none"/>
    ${shine(25, 26, 2, 7, -8)}${shine(41, 24, 2, 7, -14)}`,
  "bi-do": `
    <ellipse cx="20" cy="38" rx="12" ry="15" fill="#e57a1a"/><ellipse cx="44" cy="38" rx="12" ry="15" fill="#e57a1a"/>
    <ellipse cx="32" cy="38" rx="13" ry="17" fill="#f59a2e" stroke="#b85a10" stroke-width="1.5"/>
    <path d="M32 22 q2 -10 10 -12" stroke="#5a7f2a" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M36 14 q8 -6 14 0 q-6 6 -14 0z" fill="#6db843"/>
    ${shine(25, 30, 3, 8, 10)}`,
  "dua-hau": `
    <ellipse cx="26" cy="36" rx="20" ry="16" fill="#3e8f3a" stroke="#1f5e26" stroke-width="1.5"/>
    <g stroke="#1f5e26" stroke-width="2.5" fill="none"><path d="M14 26 q4 10 0 22"/><path d="M24 21 q5 14 0 30"/><path d="M34 21 q5 14 0 30"/></g>
    <path d="M30 46 L58 46 A14 14 0 0 1 30 46z" fill="#e8434a" stroke="#2f7a33" stroke-width="3"/>
    <g fill="#2a1a10"><ellipse cx="40" cy="51" rx="1.2" ry="2"/><ellipse cx="46" cy="53" rx="1.2" ry="2"/><ellipse cx="51" cy="50" rx="1.2" ry="2"/></g>
    ${shine(18, 28, 5, 3)}`,
  mia: `
    ${[[20, -14], [30, -4], [40, 8]].map(([x, r]) => `<g transform="rotate(${r} ${x} 34)"><rect x="${x - 4}" y="8" width="8" height="48" rx="4" fill="#8a3d7a" stroke="#5a2050" stroke-width="1.4"/>
      ${[18, 30, 42].map((y) => `<rect x="${x - 4.5}" y="${y}" width="9" height="2.4" fill="#5a2050"/>`).join("")}<rect x="${x - 2.5}" y="10" width="2" height="44" fill="#fff" opacity=".3"/></g>`).join("")}
    <path d="M44 10 q10 -6 16 2 q-10 0 -16 -2z" fill="#6cbf3f"/>`,
  "thanh-long": `
    <path d="M32 54 C12 54 10 30 18 22 C24 14 40 14 46 22 C54 30 52 54 32 54z" fill="#e8338a" stroke="#a51d60" stroke-width="1.5"/>
    <g fill="#8ed05a" stroke="#4f9d36" stroke-width="1">
      <path d="M18 30 q-10 -4 -10 -12 q8 2 12 10z"/><path d="M46 30 q10 -4 10 -12 q-8 2 -12 10z"/><path d="M30 18 q-4 -10 2 -16 q4 8 0 16z"/>
      <path d="M22 42 q-10 0 -12 -6 q8 -2 12 4z"/><path d="M42 42 q10 0 12 -6 q-8 -2 -12 4z"/></g>
    ${shine(26, 28, 5, 9, 10)}`,
  // ------------------------------------------------------------------ goods
  trung: `
    <path d="M14 46 q18 12 36 0 l-2 6 q-16 8 -32 0z" fill="#c9a15a"/>
    <ellipse cx="25" cy="34" rx="11" ry="14" fill="#f2c9a0" stroke="#c69060" stroke-width="1.5"/>
    <ellipse cx="40" cy="36" rx="10" ry="13" fill="#f7dcbc" stroke="#c69060" stroke-width="1.5"/>
    <path d="M12 44 q20 8 40 0" stroke="#a87a3a" stroke-width="3" fill="none"/>
    ${shine(21, 27, 3, 5)}${shine(36, 29, 2.6, 4.6)}`,
  "trung-vit": `
    <ellipse cx="24" cy="36" rx="12" ry="15" fill="#d9eee4" stroke="#8fb5a4" stroke-width="1.5"/>
    <ellipse cx="41" cy="38" rx="11" ry="14" fill="#c6e6d8" stroke="#8fb5a4" stroke-width="1.5"/>
    ${shine(20, 28, 3, 5)}${shine(37, 31, 2.6, 4.6)}`,
  "phan-bon": `
    <path d="M14 22 q18 -8 36 0 l4 30 q-22 6 -44 0z" fill="#8a6239" stroke="#5a3a1c" stroke-width="1.5"/>
    <path d="M18 18 q14 -6 28 0 l-2 -6 q-12 -4 -24 0z" fill="#a57a4a" stroke="#5a3a1c" stroke-width="1.5"/>
    <circle cx="32" cy="38" r="9" fill="#f6e7c4"/>
    <path d="M32 44 q0 -8 6 -12 q0 8 -6 12z M32 44 q-1 -6 -6 -8 q0 6 6 8z" fill="#5dbb44"/>`,
  ca: `
    <path d="M10 34 q14 -18 34 -6 q-14 16 -34 6z" fill="#e2a33a" stroke="#9c6114" stroke-width="1.5"/>
    <path d="M44 28 l14 -10 l-3 14 l3 14 l-14 -10z" fill="#d48a26" stroke="#9c6114" stroke-width="1.5"/>
    <path d="M22 22 q8 -8 14 0" fill="#c97f1e"/>
    <circle cx="17" cy="31" r="2.4" fill="#222"/><circle cx="16.4" cy="30.4" r=".8" fill="#fff"/>
    <g stroke="#b87516" stroke-width="1.2" fill="none"><path d="M26 30 q2 4 0 8"/><path d="M31 29 q2 5 0 10"/></g>
    ${shine(24, 27, 6, 2, -10)}`,
  // ------------------------------------------------------------------ food
  "bot-gao": `
    <path d="M14 24 q18 -10 36 0 l3 28 q-21 6 -42 0z" fill="#f4efe4" stroke="#b9ae96" stroke-width="1.5"/>
    <path d="M20 20 q12 -10 24 0" fill="#fffdf6" stroke="#b9ae96" stroke-width="1.5"/>
    <rect x="22" y="32" width="20" height="12" rx="3" fill="#e2443a"/><text x="32" y="41.5" font-size="8" font-weight="800" text-anchor="middle" fill="#fff" font-family="sans-serif">GẠO</text>`,
  cam: `
    <path d="M14 24 q18 -10 36 0 l3 28 q-21 6 -42 0z" fill="#d8b46a" stroke="#9c7a3a" stroke-width="1.5"/>
    <ellipse cx="32" cy="22" rx="15" ry="5" fill="#b8913f"/>
    <g fill="#8a6a2a">${[[24, 21], [30, 23], [37, 21], [34, 19], [27, 19]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4"/>`).join("")}</g>
    <path d="M24 40 q8 -10 16 0" stroke="#5dbb44" stroke-width="3" fill="none"/>`,
  duong: `
    <path d="M12 34 h40 l-4 18 h-32z" fill="#7ec8e3" stroke="#3d8fb8" stroke-width="1.5"/>
    <g fill="#f8f0dc" stroke="#c9b48a" stroke-width="1.2"><rect x="18" y="22" width="11" height="11" rx="2"/><rect x="31" y="20" width="11" height="11" rx="2"/><rect x="25" y="12" width="11" height="11" rx="2"/></g>
    ${shine(22, 40, 6, 2, 0)}`,
  "banh-xeo": `
    <ellipse cx="32" cy="46" rx="26" ry="8" fill="#fff" stroke="#d9d0bf" stroke-width="1.5"/>
    <path d="M8 42 A24 18 0 0 1 56 42 z" fill="#f5c542" stroke="#c98f1a" stroke-width="1.5"/>
    <g fill="#d99520" opacity=".6"><circle cx="20" cy="34" r="2.4"/><circle cx="34" cy="28" r="2"/><circle cx="44" cy="35" r="2.6"/></g>
    <path d="M14 40 q6 -6 10 0 q-4 3 -10 0z" fill="#ff8a6a"/><path d="M40 40 q6 -6 10 0 q-4 3 -10 0z" fill="#ff8a6a"/>
    <path d="M26 40 q4 -8 10 -2" stroke="#5dbb44" stroke-width="3" fill="none"/>`,
  "banh-khoai": `
    <ellipse cx="32" cy="46" rx="24" ry="7" fill="#fff" stroke="#d9d0bf" stroke-width="1.5"/>
    <ellipse cx="32" cy="38" rx="20" ry="10" fill="#b8609f"/><rect x="12" y="28" width="40" height="10" fill="#c977b0"/>
    <ellipse cx="32" cy="28" rx="20" ry="9" fill="#e7a4d0" stroke="#9c4a8a" stroke-width="1.5"/>
    <g fill="#fff6c8"><circle cx="26" cy="27" r="1.6"/><circle cx="34" cy="25" r="1.6"/><circle cx="38" cy="29" r="1.6"/></g>
    ${shine(24, 25, 6, 2, 0)}`,
  "banh-bi-do": `
    <ellipse cx="32" cy="48" rx="24" ry="7" fill="#fff" stroke="#d9d0bf" stroke-width="1.5"/>
    <path d="M10 44 L32 18 L54 44 z" fill="#f59a2e" stroke="#b85a10" stroke-width="1.5"/>
    <path d="M10 44 L54 44 L54 48 L10 48z" fill="#d4781a"/>
    <path d="M24 32 q8 -6 16 0" stroke="#fff3c4" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="32" cy="24" r="3" fill="#6db843"/>`,
  "nuoc-mia": `
    <path d="M18 18 h28 l-4 36 h-20z" fill="rgba(220,240,255,.7)" stroke="#9cc3d6" stroke-width="1.5"/>
    <path d="M20 26 h24 l-3 26 h-18z" fill="#d6e8a0"/>
    <rect x="22" y="22" width="8" height="8" rx="2" fill="#fff" opacity=".7"/><rect x="33" y="24" width="7" height="7" rx="2" fill="#fff" opacity=".7"/>
    <path d="M38 6 l-4 30" stroke="#e2443a" stroke-width="3" stroke-linecap="round"/>
    <circle cx="46" cy="20" r="5" fill="#f7b32b" stroke="#c98f1a"/>`,
  "sinh-to-dua-hau": `
    <path d="M18 18 h28 l-4 36 h-20z" fill="rgba(220,240,255,.7)" stroke="#9cc3d6" stroke-width="1.5"/>
    <path d="M20 24 h24 l-3 28 h-18z" fill="#f2525a"/>
    <path d="M38 6 l-4 30" stroke="#3fae5a" stroke-width="3" stroke-linecap="round"/>
    <path d="M40 18 L56 18 A8 8 0 0 1 40 18z" fill="#e8434a" stroke="#2f7a33" stroke-width="2"/>
    ${shine(24, 34, 2, 8, 0)}`,
  "sinh-to-thanh-long": `
    <path d="M18 18 h28 l-4 36 h-20z" fill="rgba(220,240,255,.7)" stroke="#9cc3d6" stroke-width="1.5"/>
    <path d="M20 24 h24 l-3 28 h-18z" fill="#e8338a"/>
    <g fill="#2a1a10">${[[26, 32], [34, 30], [30, 40], [37, 44], [25, 46]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1"/>`).join("")}</g>
    <path d="M38 6 l-4 30" stroke="#ffd84a" stroke-width="3" stroke-linecap="round"/>
    ${shine(24, 34, 2, 8, 0)}`,
  // ------------------------------------------------------------------ tools
  hand: `
    <path d="M22 54 q-10 -10 -10 -20 q0 -4 4 -4 q3 0 6 6 l0 -24 q0 -4 4 -4 q4 0 4 4 l0 14 l0 -18 q0 -4 4 -4 q4 0 4 4 l0 18 l0 -14 q0 -4 4 -4 q4 0 4 4 l0 16 l0 -10 q0 -4 4 -4 q4 0 4 4 l0 18 q0 12 -10 18z" fill="#ffd9b8" stroke="#c48a5a" stroke-width="2"/>
    ${shine(28, 22, 2, 6, 0)}`,
  hoe: `
    <path d="M14 54 L46 16" stroke="#9c6a3a" stroke-width="6" stroke-linecap="round"/>
    <path d="M40 10 L58 22 L52 30 L36 18z" fill="#aab3bd" stroke="#5d6670" stroke-width="2"/>
    <path d="M42 14 L54 22" stroke="#fff" stroke-width="2" opacity=".6"/>`,
  seed: `
    <path d="M14 22 q18 -10 36 0 l3 30 q-21 6 -42 0z" fill="#e8c983" stroke="#a7843f" stroke-width="1.5"/>
    <path d="M18 20 q14 -8 28 0 l-3 -8 q-11 -4 -22 0z" fill="#f2dca2" stroke="#a7843f" stroke-width="1.5"/>
    <path d="M32 46 q0 -10 8 -14 q0 10 -8 14z M32 46 q-1 -8 -8 -10 q0 8 8 10z" fill="#5dbb44" stroke="#3f8a2c"/>
    <g fill="#7a4a28"><ellipse cx="18" cy="56" rx="2.4" ry="1.6"/><ellipse cx="46" cy="57" rx="2.4" ry="1.6"/></g>`,
  water: `
    <path d="M12 26 h30 v22 q0 6 -6 6 h-18 q-6 0 -6 -6z" fill="#5fb3e0" stroke="#2f6f9a" stroke-width="2"/>
    <path d="M42 30 L58 18 L60 22 L44 38z" fill="#4a9fd0" stroke="#2f6f9a" stroke-width="2"/>
    <path d="M18 26 q10 -14 22 0" stroke="#2f6f9a" stroke-width="3" fill="none"/>
    <g fill="#8fd6ff"><circle cx="58" cy="28" r="2"/><circle cx="56" cy="34" r="1.6"/></g>
    ${shine(20, 36, 3, 8, 0)}`,
  fert: `
    <path d="M14 22 q18 -8 36 0 l4 30 q-22 6 -44 0z" fill="#8a6239" stroke="#5a3a1c" stroke-width="1.5"/>
    <circle cx="32" cy="38" r="10" fill="#f6e7c4"/>
    <path d="M32 46 q0 -10 7 -14 q0 10 -7 14z M32 46 q-1 -7 -7 -9 q0 7 7 9z" fill="#5dbb44"/>
    <g fill="#ffe27a"><path d="M50 10 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2z"/></g>`,
  move: `
    <g fill="#ffcf5a" stroke="#b8860b" stroke-width="2" stroke-linejoin="round">
      <path d="M32 6 l9 10 h-6 v10 h-6 v-10 h-6z"/><path d="M32 58 l9 -10 h-6 v-10 h-6 v10 h-6z"/>
      <path d="M6 32 l10 -9 v6 h10 v6 h-10 v6z"/><path d="M58 32 l-10 -9 v6 h-10 v6 h10 v6z"/></g>
    <circle cx="32" cy="32" r="5" fill="#fff" stroke="#b8860b" stroke-width="2"/>`,
  // ------------------------------------------------------------------ hud
  coin: `
    <circle cx="32" cy="32" r="22" fill="#f2b632" stroke="#b07a10" stroke-width="2.5"/>
    <circle cx="32" cy="32" r="16" fill="#ffd45a" stroke="#d99a1c" stroke-width="2"/>
    <rect x="27" y="27" width="10" height="10" fill="#d99a1c" transform="rotate(45 32 32)" opacity=".8"/>
    ${shine(24, 22, 6, 3)}`,
  xp: `
    <path d="M32 6 l7.6 15.4 l17 2.5 l-12.3 12 l2.9 16.9 l-15.2 -8 l-15.2 8 l2.9 -16.9 l-12.3 -12 l17 -2.5z" fill="#7fd36b" stroke="#3f8a2c" stroke-width="2.5" stroke-linejoin="round"/>
    ${shine(26, 22, 4, 2)}`,
  orders: `
    <rect x="10" y="12" width="44" height="40" rx="5" fill="#b98a55" stroke="#7a5230" stroke-width="2"/>
    <rect x="15" y="17" width="34" height="30" rx="3" fill="#fff8e6"/>
    <g stroke="#c9a46a" stroke-width="2.4" stroke-linecap="round"><path d="M20 25 h22"/><path d="M20 32 h18"/><path d="M20 39 h14"/></g>
    <circle cx="32" cy="12" r="4" fill="#e2443a" stroke="#9c2a22" stroke-width="1.5"/>
    <path d="M40 40 l4 4 l8 -10" stroke="#3fae5a" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  shop: `
    <rect x="12" y="28" width="40" height="24" rx="3" fill="#fff4dc" stroke="#a46d3d" stroke-width="2"/>
    <path d="M8 18 h48 l-4 12 h-40z" fill="#e8433a"/>
    <g fill="#fff">${[0, 1, 2, 3].map((k) => `<path d="M${14 + k * 10} 18 h5 l-1 12 h-5z"/>`).join("")}</g>
    <path d="M8 30 q5 6 10 0 q5 6 10 0 q5 6 10 0 q5 6 10 0 q5 6 8 0" fill="#e8433a"/>
    <rect x="26" y="38" width="12" height="14" rx="2" fill="#7ec8e3" stroke="#a46d3d" stroke-width="1.5"/>`,
  barn: `
    <path d="M8 30 L32 10 L56 30 V54 H8z" fill="#d2453a" stroke="#8a2a20" stroke-width="2" stroke-linejoin="round"/>
    <path d="M4 32 L32 8 L60 32" stroke="#f6f1e6" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="22" y="32" width="20" height="22" fill="#f6f1e6"/>
    <path d="M22 32 L42 54 M42 32 L22 54" stroke="#d2453a" stroke-width="3"/>
    <rect x="28" y="18" width="8" height="8" fill="#ffd45a" stroke="#8a2a20" stroke-width="1.5"/>`,
  trophy: `
    <path d="M20 10 h24 v14 q0 14 -12 16 q-12 -2 -12 -16z" fill="#f2b632" stroke="#b07a10" stroke-width="2"/>
    <path d="M20 14 h-8 q0 12 10 14 M44 14 h8 q0 12 -10 14" stroke="#b07a10" stroke-width="3" fill="none"/>
    <rect x="28" y="40" width="8" height="8" fill="#d99a1c"/><rect x="20" y="48" width="24" height="6" rx="2" fill="#8a5e35"/>
    ${shine(26, 18, 3, 6, 0)}`,
  gift: `
    <rect x="12" y="26" width="40" height="28" rx="3" fill="#e8433a" stroke="#9c2a22" stroke-width="2"/>
    <rect x="9" y="20" width="46" height="10" rx="3" fill="#f2584e" stroke="#9c2a22" stroke-width="2"/>
    <rect x="28" y="20" width="8" height="34" fill="#ffd45a"/>
    <path d="M32 20 q-14 -14 -18 -4 q4 6 18 4z M32 20 q14 -14 18 -4 q-4 6 -18 4z" fill="#ffd45a" stroke="#c98f1a" stroke-width="1.5"/>`,
  gear: `
    <path d="M27 6 h10 l2 7 l6 3 l7 -3 l5 8 l-5 6 v6 l5 6 l-5 8 l-7 -3 l-6 3 l-2 7 h-10 l-2 -7 l-6 -3 l-7 3 l-5 -8 l5 -6 v-6 l-5 -6 l5 -8 l7 3 l6 -3z" fill="#9aa7b4" stroke="#5d6670" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="32" cy="32" r="9" fill="#e9eef3" stroke="#5d6670" stroke-width="2"/>`,
  sun: `
    <g stroke="#f2a62a" stroke-width="4" stroke-linecap="round">${[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
      const a = (k / 8) * Math.PI * 2;
      return `<path d="M${32 + Math.cos(a) * 18} ${30 + Math.sin(a) * 18} L${32 + Math.cos(a) * 26} ${30 + Math.sin(a) * 26}"/>`;
    }).join("")}</g>
    <circle cx="32" cy="30" r="13" fill="#ffd45a" stroke="#f2a62a" stroke-width="2"/>${shine(27, 25, 4, 2.4)}`,
  moon: `
    <path d="M40 8 A22 22 0 1 0 54 42 A18 18 0 1 1 40 8z" fill="#ffe9a8" stroke="#d9b65a" stroke-width="2"/>
    <g fill="#fff6d0"><circle cx="50" cy="16" r="1.6"/><circle cx="56" cy="26" r="1.2"/></g>`,
  cloud: `
    <path d="M16 46 q-10 0 -10 -9 q0 -9 10 -9 q2 -12 15 -12 q12 0 15 11 q12 0 12 10 q0 9 -11 9z" fill="#fff" stroke="#b9c7d6" stroke-width="2"/>
    ${shine(24, 30, 6, 2.4, 0)}`,
  rain: `
    <path d="M16 36 q-10 0 -10 -9 q0 -9 10 -9 q2 -12 15 -12 q12 0 15 11 q12 0 12 10 q0 9 -11 9z" fill="#dfe8f2" stroke="#8fa3b8" stroke-width="2"/>
    <g stroke="#4a9fd0" stroke-width="3" stroke-linecap="round"><path d="M20 44 l-3 8"/><path d="M32 44 l-3 8"/><path d="M44 44 l-3 8"/></g>`,
  lock: `
    <path d="M22 28 v-6 q0 -10 10 -10 q10 0 10 10 v6" stroke="#7a8590" stroke-width="5" fill="none"/>
    <rect x="16" y="28" width="32" height="24" rx="5" fill="#f2b632" stroke="#b07a10" stroke-width="2"/>
    <circle cx="32" cy="38" r="3.4" fill="#7a5210"/><rect x="31" y="39" width="2" height="7" fill="#7a5210"/>`,
  clock: `
    <circle cx="32" cy="32" r="22" fill="#fff8e6" stroke="#a46d3d" stroke-width="3"/>
    <path d="M32 18 V32 L42 38" stroke="#5a3a1c" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  bug: `
    <ellipse cx="32" cy="36" rx="13" ry="15" fill="#5dbb44" stroke="#2f7a2c" stroke-width="2"/>
    <circle cx="32" cy="18" r="8" fill="#3f8a2c"/>
    <g stroke="#2f5a1c" stroke-width="2.4" stroke-linecap="round"><path d="M20 30 l-8 -4"/><path d="M19 38 l-9 0"/><path d="M44 30 l8 -4"/><path d="M45 38 l9 0"/><path d="M28 12 l-4 -6"/><path d="M36 12 l4 -6"/></g>
    <circle cx="29" cy="17" r="2" fill="#fff"/><circle cx="35" cy="17" r="2" fill="#fff"/>
    <g fill="#f2d23a"><circle cx="28" cy="34" r="2.4"/><circle cx="36" cy="40" r="2.4"/></g>`,
  drop: `
    <path d="M32 8 q16 20 16 32 a16 16 0 0 1 -32 0 q0 -12 16 -32z" fill="#5fb3e0" stroke="#2f6f9a" stroke-width="2"/>
    ${shine(26, 36, 3, 7, 0)}`,
  land: `
    <path d="M32 14 L58 28 L32 42 L6 28z" fill="#8fd16a" stroke="#4f8f2f" stroke-width="2"/>
    <path d="M6 28 v8 L32 50 V42z" fill="#9b6a3c"/><path d="M58 28 v8 L32 50 V42z" fill="#7a5230"/>
    <path d="M38 8 v18" stroke="#7a5230" stroke-width="3"/><path d="M38 8 l12 4 l-12 4z" fill="#e2443a"/>`,
  gather: `
    <path d="M20 26 q12 -16 24 0" stroke="#8a5a28" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <circle cx="24" cy="25" r="6.5" fill="#5dbb44" stroke="#3f8a2c" stroke-width="1.5"/>
    <circle cx="36" cy="23" r="6.5" fill="#f4c84e" stroke="#c9962c" stroke-width="1.5"/>
    <circle cx="44" cy="27" r="5.5" fill="#e2443a" stroke="#a51d15" stroke-width="1.5"/>
    <path d="M10 30 q22 -8 44 0 l-5 22 q-17 6 -34 0z" fill="#d2a05c" stroke="#8a5a28" stroke-width="2" stroke-linejoin="round"/>
    <g stroke="#8a5a28" stroke-width="1.6" fill="none" opacity=".7"><path d="M12 37 q20 6 40 0"/><path d="M13.5 44 q18.5 6 37 0"/></g>
    <path d="M54 6 l2.4 6.4 l6.4 2.4 l-6.4 2.4 l-2.4 6.4 l-2.4 -6.4 l-6.4 -2.4 l6.4 -2.4z" fill="#ffe27a" stroke="#d9a41c" stroke-width="1.5" stroke-linejoin="round"/>
    ${shine(20, 35, 7, 2.2, 0)}`,
  waterall: `
    <path d="M8 22 h26 v20 q0 6 -6 6 h-14 q-6 0 -6 -6z" fill="#5fb3e0" stroke="#2f6f9a" stroke-width="2"/>
    <path d="M34 26 L48 15 L50 19 L36 33z" fill="#4a9fd0" stroke="#2f6f9a" stroke-width="2"/>
    <path d="M13 22 q8 -12 17 0" stroke="#2f6f9a" stroke-width="3" fill="none"/>
    <g fill="#8fd6ff" stroke="#3d8fb8" stroke-width="1.2"><path d="M50 26 q4 6 0 9 q-4 -3 0 -9z"/><path d="M42 40 q4 6 0 9 q-4 -3 0 -9z"/><path d="M56 40 q4 6 0 9 q-4 -3 0 -9z"/><path d="M49 50 q3.5 5 0 8 q-3.5 -3 0 -8z"/></g>
    ${shine(15, 32, 3, 7, 0)}`,
  sparkle: `<path d="M32 4 l6 20 l20 8 l-20 8 l-6 20 l-6 -20 l-20 -8 l20 -8z" fill="#ffe27a" stroke="#d9a41c" stroke-width="2" stroke-linejoin="round"/>`,
};

const cache = new Map();

/** SVG markup for an icon, or a neutral circle if the id is unknown. */
export function icon(id, label = "") {
  return S(ART[id] ?? `<circle cx="32" cy="32" r="20" fill="#ccc"/>`, label);
}

export function hasIcon(id) {
  return id in ART;
}

/** A decoded image of the icon, for drawing on the canvas. */
export function iconImage(id) {
  let img = cache.get(id);
  if (!img && typeof Image === "function") {
    img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(icon(id).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" '))}`;
    cache.set(id, img);
  }
  return img;
}

export const ICON_IDS = Object.keys(ART);

// ------------------------------------------------------------------ faces

const NPC_LOOK = {
  "ba-tu": { skin: "#f2c9a6", hair: "#e9e9e9", top: "#8a5ab8", hat: "khan" },
  "chu-ba": { skin: "#e3b48c", hair: "#2b1e1a", top: "#3f9e8a", hat: "beret" },
  "co-ut": { skin: "#ffd9b8", hair: "#2b1e1a", top: "#ff8fb1", hat: "non" },
  "anh-hai": { skin: "#e8bb94", hair: "#3a2a20", top: "#4a7fd0", hat: "none" },
  "be-bi": { skin: "#ffe0c4", hair: "#3a2a20", top: "#ffcf3a", hat: "pig" },
  "ong-sau": { skin: "#ddb08a", hair: "#bfbfbf", top: "#c25a3a", hat: "non" },
};

/** A round portrait of a customer (or of Bé Cốm with id "be-com"). */
export function portrait(id) {
  const L = id === "be-com" ? { skin: "#ffd9b8", hair: "#2b1e1a", top: "#5aa7e0", hat: "non" } : NPC_LOOK[id] ?? NPC_LOOK["anh-hai"];
  const hat = {
    non: `<path d="M8 26 L32 4 L56 26 Q32 34 8 26z" fill="#f2dda0" stroke="#c9a85a" stroke-width="1.5"/><path d="M30 6 L14 25 L22 27z" fill="#fff" opacity=".35"/>`,
    khan: `<path d="M14 24 Q32 6 50 24 Q32 18 14 24z" fill="#3d3d55"/>`,
    beret: `<path d="M14 22 Q32 6 50 20 Q32 14 14 22z" fill="#2f5a7a"/><circle cx="32" cy="10" r="2.4" fill="#2f5a7a"/>`,
    pig: `<path d="M20 16 q-4 -8 2 -10 M44 16 q4 -8 -2 -10" stroke="#3a2a20" stroke-width="5" stroke-linecap="round"/>`,
    none: "",
  }[L.hat];
  const hairLong = id === "co-ut" || id === "be-com";
  return `<svg viewBox="0 0 64 64" class="face" aria-hidden="true">
    <circle cx="32" cy="32" r="31" fill="#fff4dc"/>
    <path d="M10 64 Q12 44 32 44 Q52 44 54 64z" fill="${L.top}"/>
    ${hairLong ? `<path d="M15 30 q-2 18 6 22 h22 q8 -4 6 -22z" fill="${L.hair}"/>` : ""}
    <circle cx="32" cy="31" r="15" fill="${L.skin}"/>
    <path d="M17 28 Q20 14 32 15 Q44 14 47 28 Q40 20 32 21 Q24 20 17 28z" fill="${L.hair}"/>
    <circle cx="26" cy="32" r="2.2" fill="#2b1e1a"/><circle cx="38" cy="32" r="2.2" fill="#2b1e1a"/>
    <circle cx="26.8" cy="31.2" r=".8" fill="#fff"/><circle cx="38.8" cy="31.2" r=".8" fill="#fff"/>
    <ellipse cx="22" cy="37" rx="3" ry="1.8" fill="#ff7a7a" opacity=".45"/><ellipse cx="42" cy="37" rx="3" ry="1.8" fill="#ff7a7a" opacity=".45"/>
    <path d="M28 38 q4 4 8 0" stroke="#a5453c" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    ${id === "ong-sau" ? `<path d="M26 41 q6 8 12 0" fill="#e9e9e9"/>` : ""}
    ${hat}
  </svg>`;
}
