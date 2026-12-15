// Everything the farm can grow, raise, make and place. Times are in seconds; money is in xu.
// Levels say when each thing unlocks.

export const CROPS = [
  { id: "rau-muong", name: "Rau muống", level: 1, seed: 2, time: 45, yield: 2, value: 2, xp: 1 },
  { id: "lua", name: "Lúa", level: 1, seed: 3, time: 120, yield: 3, value: 2, xp: 2 },
  { id: "ngo", name: "Ngô", level: 2, seed: 5, time: 240, yield: 2, value: 6, xp: 3 },
  { id: "khoai-lang", name: "Khoai lang", level: 3, seed: 6, time: 360, yield: 2, value: 8, xp: 4 },
  { id: "ot", name: "Ớt", level: 4, seed: 8, time: 600, yield: 3, value: 7, xp: 6 },
  { id: "bi-do", name: "Bí đỏ", level: 5, seed: 10, time: 900, yield: 2, value: 15, xp: 8 },
  { id: "dua-hau", name: "Dưa hấu", level: 6, seed: 12, time: 1200, yield: 2, value: 20, xp: 10 },
  { id: "mia", name: "Mía", level: 7, seed: 14, time: 1800, yield: 3, value: 15, xp: 14 },
  { id: "thanh-long", name: "Thanh long", level: 9, seed: 20, time: 2700, yield: 3, value: 26, xp: 18 },
];

// Animal pens: feed every animal, wait, collect what they made.
export const PENS = [
  {
    id: "chuong-ga", name: "Chuồng gà", level: 2, cost: 60, capacity: 4,
    animal: { name: "Gà mái", cost: 20 }, feed: ["lua", 1], time: 180, product: "trung", amount: 1, xp: 2,
    blurb: "Gà mái mổ thóc, đẻ trứng hồng mỗi sáng.",
  },
  {
    id: "ao-vit", name: "Ao vịt", level: 4, cost: 120, capacity: 4,
    animal: { name: "Vịt cỏ", cost: 35 }, feed: ["rau-muong", 1], time: 240, product: "trung-vit", amount: 1, xp: 3,
    blurb: "Vịt cỏ bơi lội, ăn rau muống, đẻ trứng to.",
  },
  {
    id: "chuong-trau", name: "Chuồng trâu", level: 5, cost: 200, capacity: 2,
    animal: { name: "Trâu", cost: 80 }, feed: ["ngo", 2], time: 360, product: "phan-bon", amount: 2, xp: 4,
    blurb: "Con trâu là đầu cơ nghiệp: cho phân bón tốt ruộng.",
  },
  {
    id: "ao-ca", name: "Ao cá", level: 7, cost: 260, capacity: 6,
    animal: { name: "Cá giống", cost: 15 }, feed: ["cam", 1], time: 480, product: "ca", amount: 1, xp: 4,
    blurb: "Ao cá rô dưới bóng dừa, cho cám là cá lớn.",
  },
];

// Workshops: queue a recipe, wait, collect.
export const FACTORIES = [
  {
    id: "coi-xay", name: "Cối xay", level: 3, cost: 150, slots: 3, recipes: ["bot-gao", "cam", "duong"],
    blurb: "Xay lúa thành bột, ngô thành cám, ép mía thành đường.",
  },
  {
    id: "lo-banh", name: "Lò bánh", level: 6, cost: 250, slots: 3, recipes: ["banh-xeo", "banh-khoai", "banh-bi-do"],
    blurb: "Bếp than đỏ lửa, bánh xèo giòn rụm.",
  },
  {
    id: "quay-nuoc", name: "Quầy nước", level: 8, cost: 320, slots: 3, recipes: ["nuoc-mia", "sinh-to-dua-hau", "sinh-to-thanh-long"],
    blurb: "Xe nước mía dù sọc, sinh tố mát lạnh.",
  },
];

export const RECIPES = [
  { id: "bot-gao", name: "Bột gạo", needs: [["lua", 3]], time: 60, value: 10, xp: 2 },
  { id: "cam", name: "Cám", needs: [["ngo", 2]], time: 45, value: 15, xp: 2 },
  { id: "duong", name: "Đường mía", needs: [["mia", 2]], time: 90, value: 36, xp: 3 },
  { id: "banh-xeo", name: "Bánh xèo", needs: [["bot-gao", 1], ["trung", 1], ["rau-muong", 1]], time: 120, value: 30, xp: 5 },
  { id: "banh-khoai", name: "Bánh khoai", needs: [["khoai-lang", 2], ["duong", 1]], time: 150, value: 70, xp: 6 },
  { id: "banh-bi-do", name: "Bánh bí đỏ", needs: [["bi-do", 1], ["bot-gao", 1]], time: 150, value: 32, xp: 5 },
  { id: "nuoc-mia", name: "Nước mía", needs: [["mia", 2]], time: 60, value: 40, xp: 4 },
  { id: "sinh-to-dua-hau", name: "Sinh tố dưa hấu", needs: [["dua-hau", 1], ["duong", 1]], time: 120, value: 70, xp: 6 },
  { id: "sinh-to-thanh-long", name: "Sinh tố thanh long", needs: [["thanh-long", 1], ["duong", 1]], time: 120, value: 80, xp: 7 },
];

export const GOODS = [
  { id: "trung", name: "Trứng gà", value: 8 },
  { id: "trung-vit", name: "Trứng vịt", value: 12 },
  { id: "phan-bon", name: "Phân bón", value: 6, buy: 15 },
  { id: "ca", name: "Cá rô", value: 20 },
];

export const DECOR = [
  { id: "cay-dua", name: "Cây dừa", level: 1, cost: 30 },
  { id: "dong-rom", name: "Đống rơm", level: 2, cost: 15 },
  { id: "den-long", name: "Đèn lồng", level: 2, cost: 25, light: true },
  { id: "chum-nuoc", name: "Chum nước", level: 3, cost: 20 },
  { id: "bu-nhin", name: "Bù nhìn", level: 3, cost: 40, scare: true },
  { id: "bon-sen", name: "Bồn sen", level: 4, cost: 45 },
  { id: "bui-tre", name: "Bụi tre", level: 5, cost: 35 },
  { id: "hoa-giay", name: "Giàn hoa giấy", level: 6, cost: 40 },
];

// Level 10 unlocks no new crop or building, so it is where the three whole-farm comforts land:
// watering the whole field in one tap,
// gathering the farm in one tap, and a longer queue in every workshop.
export const QUICK_LEVEL = 10;
// Tưới hết lands at the same level as Gom nhanh: the whole-farm comforts come together.
export const WATER_ALL_LEVEL = QUICK_LEVEL;
export const FACTORY_SLOT_BONUS = 2; // 3 slots → 5 from QUICK_LEVEL on
const WIDE_QUEUE = Math.max(...FACTORIES.map((f) => f.slots)) + FACTORY_SLOT_BONUS;

// Unlocks that are rules rather than things, so the level-up card can announce them too.
export const FEATURES = [
  { id: "tuoi-ca-vuon", level: WATER_ALL_LEVEL, icon: "waterall", name: "Tưới cả vườn", note: "Tưới mọi luống cần nước trong một nhịp" },
  { id: "gom-nhanh", level: QUICK_LEVEL, icon: "gather", name: "Gom nhanh", note: "Thu cả nông trại trong một nhịp" },
  { id: "hang-cho", level: QUICK_LEVEL, icon: "shop", name: "Hàng chờ rộng hơn", note: `Mỗi xưởng xếp được ${WIDE_QUEUE} món` },
];

export const NPCS = [
  { id: "ba-tu", name: "Bà Tư", line: "Cháu ơi, bà cần ít đồ nấu cơm chiều." },
  { id: "chu-ba", name: "Chú Ba", line: "Quán chú hết hàng rồi, giúp chú với!" },
  { id: "co-ut", name: "Cô Út", line: "Chợ phiên mai đông lắm, cô lấy thêm nha." },
  { id: "anh-hai", name: "Anh Hai", line: "Anh mở tiệm mới, cần nguyên liệu tươi." },
  { id: "be-bi", name: "Bé Bi", line: "Mẹ dặn em mua mấy thứ này nè!" },
  { id: "ong-sau", name: "Ông Sáu", line: "Đám giỗ nhà ông cần nhiều đồ ngon." },
];

export const ACHIEVEMENTS = [
  { id: "mua-dau", name: "Mùa đầu tiên", text: "Thu hoạch lần đầu", stat: "harvested", goal: 1, reward: 10 },
  { id: "tay-lam", name: "Tay làm hàm nhai", text: "Thu hoạch 100 lần", stat: "harvested", goal: 100, reward: 80 },
  { id: "don-dau", name: "Mối hàng đầu tiên", text: "Giao 1 đơn hàng", stat: "orders", goal: 1, reward: 15 },
  { id: "ban-hang", name: "Buôn may bán đắt", text: "Giao 25 đơn hàng", stat: "orders", goal: 25, reward: 120 },
  { id: "bat-sau", name: "Bắt sâu bảo vệ mùa", text: "Bắt 10 ổ sâu", stat: "pests", goal: 10, reward: 40 },
  { id: "chan-nuoi", name: "Nhà nông chăm chỉ", text: "Thu 25 sản phẩm từ vật nuôi", stat: "products", goal: 25, reward: 60 },
  { id: "tho-lam-banh", name: "Thợ khéo tay", text: "Làm ra 20 món", stat: "crafted", goal: 20, reward: 80 },
  { id: "trang-tri", name: "Nhà đẹp vườn xinh", text: "Đặt 5 món trang trí", stat: "decor", goal: 5, reward: 40 },
  { id: "dat-moi", name: "Khai hoang mở đất", text: "Mở rộng đất lần đầu", stat: "expanded", goal: 1, reward: 30 },
  { id: "dai-gia", name: "Đại gia làng quê", text: "Kiếm tổng cộng 2.000 xu", stat: "earned", goal: 2000, reward: 150 },
  { id: "cap-5", name: "Lão nông tập sự", text: "Lên cấp 5", stat: "level", goal: 5, reward: 50 },
  { id: "cap-10", name: "Lão nông tri điền", text: "Lên cấp 10", stat: "level", goal: 10, reward: 200 },
];

// ------------------------------------------------------------------------------- lookups

export const ITEMS = new Map();
for (const c of CROPS) ITEMS.set(c.id, { id: c.id, name: c.name, value: c.value, kind: "crop", level: c.level });
for (const g of GOODS) ITEMS.set(g.id, { ...g, kind: "good" });
for (const r of RECIPES) ITEMS.set(r.id, { id: r.id, name: r.name, value: r.value, kind: "food" });

export const CROP = new Map(CROPS.map((c) => [c.id, c]));
export const PEN = new Map(PENS.map((p) => [p.id, p]));
export const FACTORY = new Map(FACTORIES.map((f) => [f.id, f]));
export const RECIPE = new Map(RECIPES.map((r) => [r.id, r]));
export const DECO = new Map(DECOR.map((d) => [d.id, d]));

// A recipe unlocks when its workshop and all of its inputs have.
function unlockLevel(itemId, seen = new Set()) {
  if (CROP.has(itemId)) return CROP.get(itemId).level;
  const pen = PENS.find((p) => p.product === itemId);
  if (pen) return Math.max(pen.level, unlockLevel(pen.feed[0], seen));
  if (itemId === "phan-bon") return 1; // also sold in the shop
  const r = RECIPE.get(itemId);
  if (!r || seen.has(itemId)) return Infinity;
  seen.add(itemId);
  const shop = FACTORIES.find((f) => f.recipes.includes(itemId));
  return Math.max(shop.level, ...r.needs.map(([id]) => unlockLevel(id, seen)));
}
for (const r of RECIPES) r.level = unlockLevel(r.id);

export const HOUSE = { id: "nha", name: "Nhà Bé Cốm" };

/** Footprint (tiles per side) of anything on the farm. */
export function sizeOf(obj) {
  return obj.kind === "plot" || obj.kind === "decor" || obj.kind === "weed" ? 1 : 2;
}

export function itemName(id) {
  return ITEMS.get(id)?.name ?? id;
}
