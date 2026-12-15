# 🎬 Đồng Vui: Presentation Script

A script for showing the farming game to a customer, in a live demo or a screen-recorded
video. It runs about **3 minutes**. Shorter versions for a quick pitch or a social post are at
the end.

> **Live link:** https://ngothanhnam96.github.io/portfolio-AI_NongTraiVuiVe/
> (check before presenting)

---

## Before you start

- [ ] Open the live link in a fresh browser window, full screen, sound **on**.
- [ ] Clear saved progress (DevTools → Application → Local Storage, keys starting `dongvui:`)
      so the title screen asks for a farm name.
- [ ] Open a second tab with `?demo&phase=0.3` (the grown level-9 showcase farm at midday).
      Have `?demo&phase=0.66` (golden hour) and `?demo&phase=0.88` (night) ready too.
- [ ] Optional: add `&debug` to the first tab so `__farm.skip(3)` can fast-forward 3 minutes.
- [ ] Have a phone ready with the same link, to show swipe-planting and the bottom sheets.

---

## Main script (≈ 3 min)

### Scene 1: The hook (0:00 – 0:20)

**On screen:** the title screen. The sun turns, clouds drift, the paddies shimmer, and Bé Cốm
waves under her nón lá.

**Say (EN):**
> "This is *Đồng Vui*, a farming game with a Vietnamese heart. Rice paddies, coconut palms, a
> buffalo, bánh xèo, and Bé Cốm, our little farmer. Everything you see is drawn in code. There
> isn't a single image file."

**Say (VI):**
> "Đây là *Đồng Vui*, trò chơi nông trại mang hồn quê Việt: đồng lúa, hàng dừa, con trâu,
> bánh xèo và Bé Cốm đội nón lá. Mọi thứ đều được vẽ bằng code, không có một tấm ảnh nào."

**Action:** type a farm name and press **Bắt đầu trồng trọt**.

---

### Scene 2: The first harvest (0:20 – 0:50)

**On screen:** the camera glides onto a small farm: a house, six plots, two of them ripe.

**Action:**
1. Tap the two ripe rau muống plots. They pop out of the soil, leaves and sparkles burst, the
   greens fly to the barn and XP stars fly to Bé Cốm's portrait.
2. Pick **Gieo** and swipe across the empty plots. Seeds squash into the soil one after another.
3. Pick **Tưới** and swipe again. Water splashes and the soil darkens.

> "Every action answers you. Crops pop, coins and stars fly to the top bar, and the buttons
> bounce. With one swipe you can plant or water a whole row, which feels great on a phone."

*(Fast-forward with `__farm.skip(3)` and harvest the row if you want to show the full loop.)*

---

### Scene 3: A grown farm (0:50 – 1:40)

**On screen:** switch to the `?demo` tab at midday.

> "This is the same game a few hours later."

Point to each part as you speak:
- **Crops:** nine of them, each drawn at five growth stages and swaying in the wind. Point to
  the pest bubble on the corn and tap it to catch the bug.
- **Animals:**
  > "The chickens peck about, the ducks paddle, the buffalo chews and swishes its tail, and
  > the fish swim under the lotus pads."
- **Collect:** tap the chicken coop with its egg bubble. Four eggs fly to the barn.
- **Workshops:** open the bakery.
  > "Rice becomes flour at the mill. Flour, eggs and water spinach become bánh xèo here. Each
  > workshop has its own queue."
- **Orders:** open the orders board.
  > "The villagers post orders, and every order can be made with what your farm has. That's
  > what keeps people coming back."
- **Tưới hết** (level 10 and up): tap the watering-can button on the right, or press T, and every plot that needs water gets it. A badge counts the thirsty plots, and the button greys out when the field is already damp.
- **Gom nhanh** (on a farm at level 10 or above): tap the basket button on the right.
  > "Later on, when the farm is big, one button harvests every ripe plot and empties every pen
  > and workshop. It sweeps across the fields, field by field, so you still see everything you
  > earned. From the same level every workshop queue widens from three slots to five."

---

### Scene 4: Day, night and weather (1:40 – 2:20)

**On screen:** switch to `phase=0.66`, then `phase=0.88`.

> "A day on the farm lasts twelve minutes. In the afternoon the light turns gold and the sun
> rays slant in. At night the lanterns and windows light up and fireflies come out. In a rain
> shower the crops water themselves."

**Action:** in the shop, buy a **Đèn lồng** (lantern), place it next to the house and watch it
glow.

---

### Scene 5: Phone and close (2:20 – 3:00)

**On screen:** the phone. Swipe-plant a row, pinch to zoom, and open the shop as a bottom sheet.

> "It plays just as well on a phone: swipe to plant, pinch to zoom, panels that slide up from
> the bottom. Your farm keeps growing while you're away, up to eight hours, and a gift waits
> every day."

**Closing line:**
> "*Đồng Vui* shows what we can build: a polished, living game that runs in the browser with
> no install and no image files. It can be set around your brand, your products or your
> campaign. Shall we grow yours?"

---

## Selling points to have ready

| They ask | You answer |
|----------|-----------|
| "Who is it for?" | Agriculture and food brands, tourism and culture campaigns, schools (where food comes from), retail loyalty programmes, and casual-game audiences. |
| "Can it use our products?" | Yes. Each crop, animal product and recipe is one data entry (time, yield, price) plus a drawing. A brand's own product line can become the recipes and orders. |
| "Does it need an app?" | No. It runs in any modern browser on desktop or phone. No install, no login. |
| "Is it heavy?" | No dependencies, no build step, no image or sound files. The art is drawn in code and the sound is synthesised, so the whole game loads in a moment. |
| "Will players come back?" | Crops grow while they're away (up to 8 hours), there's a daily gift with a 7-day streak, 20 levels of unlocks, 12 achievements and orders that never run dry. |
| "Is the economy balanced?" | A bot plays the real rules in tests. It reaches level 8 in 3 hours of perfect play and can't reach level 10 in its first hour. Other tests check that no sequence of actions makes free money, and that every order can be filled. |
| "How do we know it works?" | 61 automated tests cover growth, animals, workshops, orders, the economy, offline time, saves and the UI. Every change is tested in CI before it's published. |
| "Can people play with a keyboard?" | Yes: 1–6 pick a tool, O B K open orders, shop and barn, T waters the whole field from level 10, G gathers the whole farm from level 10, the arrows pan, + − zoom and Esc closes. |

---

## Short versions

### 30-second pitch

> "*Đồng Vui* is a cosy farming game set in the Vietnamese countryside. Grow rice and dragon
> fruit, raise chickens and a buffalo, make bánh xèo and fill the village's orders. The farm
> lives through day and night, sun and rain, and every tap pops, sparkles and flies to your
> pocket. It's all drawn in code, runs on any phone with nothing to install, and can be built
> around your brand."

### Social post / message to a client

> 🌾 **Đồng Vui: Bé Cốm's farm**, a farming game you can play in your browser.
>
> Grow rice, water spinach and dragon fruit. Raise chickens, ducks, a buffalo and fish. Make
> bánh xèo and sugarcane juice, then deliver to everyone in the village.
>
> ✨ An isometric farm drawn entirely in code, with day, night and rain
> 🐔 Animals that peck, paddle and chew, and crops that sway in the wind
> 🎁 Daily gifts, 20 levels, and a farm that grows while you're away
> ✨ At level 10, one button gathers the whole farm and the workshop queues grow
> 📱 Works on phone and desktop, nothing to install
>
> Play it here: https://ngothanhnam96.github.io/portfolio-AI_NongTraiVuiVe/
> Want a game like this for your brand or campaign? Message me.

### Bài đăng tiếng Việt

> 🌾 **Đồng Vui: Nông trại của Bé Cốm**, chơi ngay trên trình duyệt.
>
> Trồng lúa, rau muống, thanh long; nuôi gà, vịt, trâu, cá; làm bánh xèo, nước mía rồi giao
> hàng cho bà con trong làng. Nông trại có ngày, đêm, có mưa rào, có đom đóm, và cây vẫn lớn
> khi bạn vắng nhà.
>
> Mọi hình ảnh đều vẽ bằng code, chạy mượt trên điện thoại, không cần cài đặt.
>
> Chơi ngay: https://ngothanhnam96.github.io/portfolio-AI_NongTraiVuiVe/
