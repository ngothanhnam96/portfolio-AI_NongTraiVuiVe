// The title screen: a countryside at golden morning, drawn in SVG. Terraced paddies, coconut
// palms, a bamboo gate and Bé Cốm waving under her nón lá.

const palm = (x, y, s, d = 0) => `
  <g transform="translate(${x} ${y}) scale(${s})">
    <g class="sway" style="animation-delay:${d}s">
      <path d="M0 0 Q8 -80 22 -160" stroke="#8a6239" stroke-width="12" fill="none" stroke-linecap="round"/>
      ${[-150, -120, -80, -40, -10, 20, 50, 80].map((a, i) => `<path d="M22 -160 q${Math.cos((a * Math.PI) / 180) * 60} ${Math.sin((a * Math.PI) / 180) * 30 - 20} ${Math.cos((a * Math.PI) / 180) * 110} ${Math.sin((a * Math.PI) / 180) * 50 + 30}" stroke="${i % 2 ? "#3f8f3a" : "#55a845"}" stroke-width="14" fill="none" stroke-linecap="round"/>`).join("")}
      <circle cx="18" cy="-150" r="9" fill="#8bb84a"/><circle cx="30" cy="-148" r="9" fill="#7aa83e"/>
    </g>
  </g>`;

const terraces = (y0, rows, w, col1, col2) =>
  Array.from({ length: rows }, (_, i) => {
    const y = y0 + i * 34;
    const amp = 24 - i * 2;
    return `<path d="M-40 ${y} Q${w * 0.25} ${y - amp} ${w * 0.5} ${y} T${w + 40} ${y} V${y + 60} H-40z" fill="${i % 2 ? col1 : col2}"/>
      <path d="M-40 ${y} Q${w * 0.25} ${y - amp} ${w * 0.5} ${y} T${w + 40} ${y}" stroke="rgba(255,255,255,.55)" stroke-width="3" fill="none" class="shimmer" style="animation-delay:${i * 0.4}s"/>`;
  }).join("");

const girl = `
  <g transform="translate(150 340)">
    <ellipse cx="0" cy="8" rx="70" ry="14" fill="rgba(60,90,20,.25)"/>
    <rect x="-26" y="-70" width="20" height="74" rx="8" fill="#2f3b63"/><rect x="6" y="-70" width="20" height="74" rx="8" fill="#2f3b63"/>
    <ellipse cx="-16" cy="4" rx="16" ry="8" fill="#5b3a22"/><ellipse cx="16" cy="4" rx="16" ry="8" fill="#5b3a22"/>
    <path d="M-44 -60 Q-50 -150 -24 -166 H24 Q50 -150 44 -60z" fill="#5aa7e0"/>
    <path d="M-36 -150 v84" stroke="rgba(255,255,255,.3)" stroke-width="10"/>
    ${[0, 1, 2, 3].map((k) => `<circle cx="0" cy="${-150 + k * 22}" r="4" fill="#fff"/>`).join("")}
    <path d="M-40 -150 Q-64 -110 -50 -80" stroke="#5aa7e0" stroke-width="20" fill="none" stroke-linecap="round"/>
    <circle cx="-50" cy="-76" r="11" fill="#ffd2ae"/>
    <g transform="translate(-56 -84) rotate(-30)">
      <path d="M0 0 L-6 -70" stroke="#c9962c" stroke-width="3"/>
      ${[0, 1, 2, 3, 4].map((k) => `<ellipse cx="${-6 - k * 3}" cy="${-70 + k * 9}" rx="6" ry="10" fill="#f4c84e" transform="rotate(${-20 + k * 8} ${-6 - k * 3} ${-70 + k * 9})"/>`).join("")}
    </g>
    <g class="wave-arm"><path d="M40 -150 Q76 -170 84 -224" stroke="#5aa7e0" stroke-width="20" fill="none" stroke-linecap="round"/><circle cx="86" cy="-232" r="13" fill="#ffd2ae"/></g>
    <circle cx="0" cy="-206" r="46" fill="#ffd9b8"/>
    <path d="M-46 -206 Q-48 -150 -30 -136 L-34 -200z M46 -206 Q48 -150 30 -136 L34 -200z" fill="#2b1e1a"/>
    <path d="M-46 -214 Q-40 -258 0 -258 Q40 -258 46 -214 Q30 -236 0 -232 Q-30 -236 -46 -214z" fill="#2b1e1a"/>
    <ellipse cx="-17" cy="-204" rx="7" ry="9" fill="#2b1e1a"/><ellipse cx="17" cy="-204" rx="7" ry="9" fill="#2b1e1a"/>
    <circle cx="-14" cy="-208" r="3" fill="#fff"/><circle cx="20" cy="-208" r="3" fill="#fff"/>
    <ellipse cx="-30" cy="-186" rx="10" ry="6" fill="#ff8a8a" opacity=".55"/><ellipse cx="30" cy="-186" rx="10" ry="6" fill="#ff8a8a" opacity=".55"/>
    <path d="M-12 -184 Q0 -170 12 -184" stroke="#b5524a" stroke-width="4" fill="#e86a6a" stroke-linecap="round"/>
    <path d="M-100 -236 L0 -322 L100 -236 Q0 -206 -100 -236z" fill="#f2dda0" stroke="#c9a85a" stroke-width="3"/>
    <path d="M-4 -318 L-80 -238 L-40 -228z" fill="#fff" opacity=".35"/>
    ${[1, 2, 3].map((k) => `<path d="M${-100 * (k / 4)} ${-322 + 86 * (k / 4)} Q0 ${-322 + 96 * (k / 4)} ${100 * (k / 4)} ${-322 + 86 * (k / 4)}" stroke="rgba(160,120,50,.5)" stroke-width="2" fill="none"/>`).join("")}
    <path d="M-40 -226 Q-40 -170 -28 -160 M40 -226 Q40 -170 28 -160" stroke="#c94a4a" stroke-width="2.5" fill="none"/>
  </g>`;

export function titleScene() {
  const W = 1600, H = 900;
  return `<svg class="scene" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs>
      <linearGradient id="t-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#6fc8ff"/><stop offset=".55" stop-color="#bfe9ff"/><stop offset="1" stop-color="#fff1c8"/>
      </linearGradient>
      <radialGradient id="t-sun" cx=".5" cy=".5" r=".5">
        <stop offset="0" stop-color="#fffbe0"/><stop offset=".35" stop-color="#ffe680"/><stop offset="1" stop-color="#ffe680" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="t-river" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#8fd9f2"/><stop offset=".5" stop-color="#c9f0ff"/><stop offset="1" stop-color="#8fd9f2"/>
      </linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#t-sky)"/>
    <g transform="translate(1180 190)">
      <g class="rays">${Array.from({ length: 16 }, (_, i) => `<path d="M0 0 L${Math.cos((i / 16) * Math.PI * 2 - 0.09) * 520} ${Math.sin((i / 16) * Math.PI * 2 - 0.09) * 520} L${Math.cos((i / 16) * Math.PI * 2 + 0.09) * 520} ${Math.sin((i / 16) * Math.PI * 2 + 0.09) * 520}z" fill="#fff6c8" opacity=".28"/>`).join("")}</g>
      <circle r="190" fill="url(#t-sun)"/><circle r="70" fill="#fff4b0"/>
    </g>
    ${[[120, 140, 1.1, 70], [600, 90, 0.8, 95], [1000, 300, 0.7, 120], [-200, 260, 0.9, 85]].map(([x, y, s, d]) => `
      <g class="cloud" style="animation-duration:${d}s;animation-delay:-${d * 0.4}s"><g transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity=".92">
        <circle cx="0" cy="0" r="50"/><circle cx="60" cy="-20" r="62"/><circle cx="125" cy="0" r="48"/><rect x="0" y="0" width="125" height="48"/></g></g>`).join("")}
    <path d="M0 470 L140 330 L260 420 L400 280 L560 430 L700 330 L860 450 L1000 320 L1160 440 L1320 300 L1480 420 L1600 360 V900 H0z" fill="#a9cfe0" opacity=".7"/>
    <path d="M0 520 L180 400 L330 500 L470 390 L640 510 L820 410 L980 520 L1150 420 L1330 520 L1490 430 L1600 480 V900 H0z" fill="#7fbf9a" opacity=".85"/>
    ${terraces(540, 6, W, "#8fd16a", "#a6dc7a")}
    <path d="M-20 780 Q400 700 800 760 T1640 740 V900 H-20z" fill="url(#t-river)" opacity=".85"/>
    <path d="M100 770 q60 -10 120 0 M600 752 q80 -12 160 0 M1100 748 q70 -10 140 0" stroke="#fff" stroke-width="4" fill="none" class="shimmer"/>
    <path d="M-20 820 Q400 790 800 820 T1640 810 V900 H-20z" fill="#79c35a"/>
    ${palm(120, 820, 1.25, 0)}${palm(330, 790, 0.9, 0.8)}${palm(1480, 810, 1.15, 1.6)}${palm(1360, 560, 0.55, 0.4)}${palm(260, 560, 0.5, 1.2)}
    <g transform="translate(380 640)">
      <path d="M0 0 h170 v-80 h-170z" fill="#f6d98b"/><path d="M-20 -78 L85 -140 L190 -78z" fill="#d24a35"/>
      <rect x="66" y="-56" width="38" height="56" fill="#7a4a28"/><rect x="16" y="-56" width="34" height="28" fill="#7ec8e3" stroke="#7a4a28" stroke-width="4"/><rect x="120" y="-56" width="34" height="28" fill="#7ec8e3" stroke="#7a4a28" stroke-width="4"/>
    </g>
  </svg>
  <svg class="hero" viewBox="0 0 300 360" aria-hidden="true">${girl}</svg>`;
}
