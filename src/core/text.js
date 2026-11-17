// Text the player types (the farm's name) is cleaned on the way in and escaped on the way out.

const MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function esc(text) {
  return String(text ?? "").replace(/[&<>"']/g, (ch) => MAP[ch]);
}

/** Trim, drop control characters, squeeze spaces, at most 18 characters. */
export function cleanName(name) {
  return [...String(name ?? "").replace(/[\u0000-\u001f\u007f-\u009f]/g, "").replace(/\s+/g, " ").trim()]
    .slice(0, 18)
    .join("");
}

/** "1:05", "12 phút", "2 giờ 5 phút" for a duration in ms. */
export function duration(ms) {
  const s = Math.ceil(Math.max(0, ms) / 1000);
  if (s < 60) return `${s} giây`;
  if (s < 600) return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} phút`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} giờ ${m % 60} phút` : `${h} giờ`;
}

/** 1234 → "1.234" (Vietnamese thousands separator). */
export function num(n) {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}
