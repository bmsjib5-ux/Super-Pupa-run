// ร้านขนมของ Pupa (the sweet shop sort): the screens. The rules live in
// bakery-engine.js; game.js lends the save, sounds and coins through
// window.PupaGame and keeps its own keys quiet while this is open.
//
// save.bakery = { stars: { level: best stars } }.
(() => {
  "use strict";
  const K = window.PupaBakeryEngine;
  const screen = document.querySelector("#bakeryScreen");
  if (!K || !screen) return;

  const game = () => window.PupaGame;
  const save = () => game().save;
  const tone = (...args) => game()?.tone(...args);
  const announce = (text) => game()?.announce(text);
  const store = () => game().writeSave();
  const fmt = (n) => Math.round(n).toLocaleString("en-US");
  const calm = () => Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  };
  const button = (className, text, handler, label) => {
    const node = el("button", className, text);
    node.type = "button";
    if (label) node.setAttribute("aria-label", label);
    if (handler) game().onTap(node, (event) => { if (!node.disabled) handler(event); });
    return node;
  };
  const starLine = (n) => "★".repeat(n) + "☆".repeat(3 - n);
  const sweet = (k) => K.SWEETS[k];
  // a sweet's painting (the emoji under it until it has loaded)
  function sweetImg(k, className = "bakery-sweet") {
    const img = el("img", className);
    img.src = `assets/bakery-${sweet(k).id}.webp`;
    img.alt = sweet(k).name;
    img.draggable = false;
    return img;
  }
  const clock = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const HELPERS = [
    { id: "slot", icon: "➕", name: "ถาดเพิ่ม", text: "เพิ่มช่องถาดพัก 1 ช่อง" },
    { id: "wand", icon: "🪄", name: "ไม้กายสิทธิ์", text: "เสิร์ฟออเดอร์แรกให้ทันที" },
    { id: "shuffle", icon: "🔀", name: "สลับขนม", text: "สลับที่ขนมที่หยิบได้" },
    { id: "freeze", icon: "❄️", name: "หยุดเวลา", text: "หยุดนาฬิกา 20 วินาที" }
  ];
  const CONTINUE_GEMS = 20;
  // what each grade brings, for its card the first time
  const TIER_NOTES = [null, null,
    "ขนมหลายอย่างขึ้น กล่องซ้อนลึกขึ้น และมีกล่องติดโซ่ 🔗 บางด่านเปิดออเดอร์ทีละ 2 ใบ ลูกค้ารอได้สั้นลง ⏳",
    "ออเดอร์เปิดทีละ 2 ใบ ขนม 10–12 อย่าง กล่องลึก 3–4 ชั้น โซ่ 2 กล่อง เวลาน้อยลง และลูกค้าใจร้อนขึ้น ⏳ คิดก่อนหยิบทุกครั้ง!",
    "ชั้นล่างถูกปิดไว้ ❔ มองไม่เห็นจนกว่าจะหยิบชั้นบนหมด ขนม 12–14 อย่าง โซ่ 3 กล่อง เวลาน้อยลงอีก ลูกค้าใจร้อนที่สุด ⏳ และทุกด่านคัดกระดานที่ยากที่สุดมาให้ ใช้ตัวช่วยให้คุ้ม (❄️ หยุดเวลาช่วยให้ลูกค้ารอด้วย)!"];
  const tierOf = (n) => K.TIERS[K.levelOf(n).tier];

  // ---- The save ----
  function progress() {
    const s = save();
    const raw = s.bakery && typeof s.bakery === "object" ? s.bakery : {};
    const stars = {};
    for (let n = 1; n <= K.LEVELS; n++) { const v = Math.min(3, Math.floor(Number(raw.stars?.[n]) || 0)); if (v > 0) stars[n] = v; }
    s.bakery = { stars };
    return s.bakery;
  }
  const rec = () => save().bakery;
  const isOpenLevel = (n) => n === 1 || (rec().stars[n - 1] || 0) > 0;
  const nextLevel = () => { for (let n = 1; n <= K.LEVELS; n++) if (!rec().stars[n]) return n; return K.LEVELS; };
  function pay(r) {
    const s = save();
    s.coins += r.coins || 0;
    s.gems = (s.gems || 0) + (r.gems || 0);
    const cards = s.cards;
    const toCards = cards && typeof cards === "object" && typeof cards.dust === "number" && typeof cards.ore === "number";
    if (toCards) { cards.dust += r.dust || 0; cards.ore += r.ore || 0; }
    return toCards;
  }

  // ---- The frame ----
  const frame = el("div", "shop-card bakery-card");
  const head = el("header", "shop-head");
  const title = el("h2", null, "ร้านขนมของ Pupa");
  title.id = "bakeryTitle";
  const wallet = el("div", "shop-wallet");
  wallet.innerHTML = "<i>●</i> <b></b> <span class=\"gem\">💎</span> <b class=\"gems\"></b>";
  const homeButton = button("icon-button bakery-home", "🏠", () => goHome(), "กลับหน้าเลือกโหมด");
  head.append(homeButton, title, wallet);
  const body = el("div", "bakery-body");
  frame.append(head, body);
  screen.append(frame);
  function showCoins() {
    wallet.querySelector("b").textContent = fmt(save().coins);
    wallet.querySelector(".gems").textContent = fmt(save().gems || 0);
    wallet.setAttribute("aria-label", `เหรียญ ${fmt(save().coins)} เพชร ${fmt(save().gems || 0)}`);
  }

  let isShown = false;
  let play = null;   // the level in play, if any
  let timer = 0;

  function open() {
    if (!game()) return;
    progress();
    isShown = true;
    screen.hidden = false;
    game().setBakeryOpen?.(true);
    showLevels();
    tone(659, .07, "triangle", .04); tone(988, .08, "triangle", .04, .07);
    homeButton.focus();
  }
  function goHome() {
    stopPlay();
    isShown = false;
    screen.hidden = true;
    game().setBakeryOpen?.(false);
    game().showModes?.();
  }
  function key(event) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    if (!play) goHome();
    else if (play.phase === "play") pause(true);
    else showLevels();
  }

  // ---- Choosing a level ----
  function showLevels() {
    stopPlay();
    showCoins();
    const r = rec(), next = nextLevel();
    const got = Object.values(r.stars).reduce((a, b) => a + b, 0);
    const intro = el("section", "bakery-intro");
    const pic = el("img", "bakery-intro-pic");
    pic.src = "assets/mode-bakery.webp";
    pic.alt = "";
    const words = el("div", "bakery-intro-words");
    words.append(el("b", null, "ส่งขนมให้ลูกค้าครบทุกออเดอร์"),
      el("span", null, `แตะขนมบนชั้นบนสุดของกล่อง ขนมที่ลูกค้ารออยู่จะไปที่ออเดอร์ทันที ออเดอร์ละ ${K.NEED} ชิ้น ขนมอื่นไปรอบนถาดพัก (${K.TRAY} ช่อง) ถ้าถาดเต็มแล้วไม่มีที่วางถือว่าแพ้ หยิบชั้นบนหมดแล้วชั้นล่างจะโผล่ขึ้นมา 🔗 กล่องติดโซ่จะเปิดเมื่อส่งออเดอร์ครบตามจำนวน ยิ่งเหลือเวลามากยิ่งได้ดาวมาก ⏳ ลูกค้าแต่ละคนรอได้จำกัด (ดูแถบใต้บัตร) ถ้าหมดจะเดินออกจากร้าน เสีย ❤️ 1 ดวง ครบ ${K.HEARTS} คนแพ้ · 4 ระดับ: 🟢 ง่าย 🔵 ปกติ 🟠 ยาก 🔴 ยากมาก (ชั้นล่างถูกปิด ❔)`));
    intro.append(pic, words);
    const go = button("primary-button bakery-go", `▶ เล่นด่าน ${next}`, () => start(next));
    const sum = el("p", "bakery-sum", `★ ${got}/${K.LEVELS * 3} · ผ่านแล้ว ${Object.keys(r.stars).length}/${K.LEVELS} ด่าน`);
    const grid = el("div", "bakery-levels");
    for (const T of K.TIERS.slice(1)) {
      let have = 0;
      for (let n = T.from; n <= T.to; n++) have += r.stars[n] || 0;
      const headRow = el("h3", `bakery-tier is-${T.id}${isOpenLevel(T.from) ? "" : " is-locked"}`);
      headRow.append(el("span", null, T.icon), el("b", null, `ระดับ${T.name}`), el("small", null, `ด่าน ${T.from}–${T.to} · ★ ${have}/${(T.to - T.from + 1) * 3}`));
      grid.append(headRow);
      for (let n = T.from; n <= T.to; n++) {
        const open = isOpenLevel(n), got = r.stars[n] || 0, lv = K.levelOf(n);
        const tile = button(`bakery-level is-${T.id}${got ? " is-cleared" : open ? " is-next" : " is-locked"}`, null, () => start(n),
          `ด่าน ${n} ระดับ${T.name} ${open ? (got ? `ได้ ${got} ดาว` : "เล่นได้") : "ล็อกอยู่"} · ขนม ${lv.kinds} อย่าง กล่องลึก ${lv.depth} ชั้น`);
        tile.disabled = !open;
        tile.append(el("b", null, open ? String(n) : "🔒"), el("small", "bakery-level-stars", open ? starLine(got) : ""), el("small", "bakery-level-info", `${lv.kinds} อย่าง${lv.locks ? ` 🔗${lv.locks}` : ""}${lv.hidePeek ? " ❔" : ""}`));
        grid.append(tile);
      }
    }
    body.replaceChildren(intro, go, sum, grid);
    grid.querySelector(".is-next")?.scrollIntoView({ block: "nearest" });
  }

  // ---- Playing ----
  function start(n) {
    if (!isOpenLevel(n)) return;
    stopPlay();
    const level = K.levelOf(n), dealt = K.deal(level), state = K.create(level, dealt);
    const view = el("section", "bakery-play");
    const bar = el("div", "bakery-bar");
    const back = button("icon-button bakery-back", "◀", () => showLevels(), "กลับไปเลือกด่าน");
    const T = K.TIERS[level.tier];
    const name = el("b", "bakery-name", `ด่าน ${n}`);
    const grade = el("span", `bakery-grade is-${T.id}`, T.icon);
    grade.append(el("small", null, ` ${T.name}`));
    grade.setAttribute("aria-label", `ระดับ${T.name}`);
    name.append(grade);
    const time = el("span", "bakery-chip bakery-time");
    const served = el("span", "bakery-chip bakery-served");
    const pauseButton = button("icon-button bakery-pause", "⏸", () => pause(true), "หยุดชั่วคราว");
    const hearts = el("span", "bakery-chip bakery-hearts");
    bar.append(back, name, hearts, time, served, pauseButton);
    const orders = el("div", "bakery-orders");
    const tray = el("div", "bakery-tray");
    tray.setAttribute("aria-label", "ถาดพัก");
    const board = el("div", "bakery-board");
    const helpers = el("div", "bakery-helpers");
    const note = el("p", "bakery-note");
    note.setAttribute("aria-live", "polite");
    view.append(bar, orders, tray, board, note, helpers);
    body.replaceChildren(view);
    play = { level, dealt, state, view, bar, time, served, hearts, orders, tray, board, helpers, note,
      phase: "play", left: dealt.time, clock: 0, last: performance.now(), frozenUntil: 0, used: {}, continued: 0, cover: null, noteTimer: 0, busy: 0 };
    for (const h of HELPERS) {
      const b = button("bakery-helper", null, () => useHelper(h.id), `${h.name}: ${h.text}`);
      b.dataset.helper = h.id;
      b.append(el("span", "bakery-helper-icon", h.icon), el("small", null, h.name));
      helpers.append(b);
    }
    render();
    clearInterval(timer);
    timer = setInterval(tick, 250);
    tone(523, .08, "triangle", .05); tone(784, .1, "triangle", .05, .08);
    announce(`ด่าน ${n} · ${state.total} ออเดอร์ · เวลา ${clock(dealt.time)}`);
    if (n === 1 && !rec().stars[1]) say("แตะขนมที่ลูกค้าต้องการ ขนมจะลอยไปที่ออเดอร์", 4000);
    if (n === T.from && TIER_NOTES[level.tier] && !rec().stars[n]) gradeCard(level.tier);
  }
  function gradeCard(tier) {
    const p = play, T = K.TIERS[tier];
    p.phase = "intro";
    const box = el("div", `bakery-box bakery-grade-card is-${T.id}`);
    box.append(el("span", "bakery-grade-big", T.icon), el("h3", null, `ระดับ${T.name}!`), el("p", null, TIER_NOTES[tier]));
    const actions = el("div", "title-actions");
    actions.append(button("primary-button", "พร้อมแล้ว ▶", () => { if (play !== p) return; p.cover?.remove(); p.cover = null; p.phase = "play"; p.last = performance.now(); render(); }));
    box.append(actions);
    cover(box);
    [392, 523, 659].forEach((n, i) => tone(n, .1, "triangle", .045, i * .09));
  }
  function stopPlay() {
    clearInterval(timer);
    if (play) { clearTimeout(play.noteTimer); play.cover?.remove(); }
    play = null;
  }
  function tick() {
    const p = play;
    if (!p) return;
    const now = performance.now(), dt = (now - p.last) / 1000;
    p.last = now;
    if (p.phase !== "play") return;
    if (now < p.frozenUntil) { p.time.classList.add("is-frozen"); p.orders.classList.add("is-frozen"); return; }
    p.time.classList.remove("is-frozen");
    p.orders.classList.remove("is-frozen");
    p.left -= dt;
    p.clock += dt;
    paintTime();
    if (p.left <= 0) { p.left = 0; lose("time"); return; }
    // a customer out of patience walks out
    const st = p.state;
    stamp();
    const i = st.orders.findIndex(o => o && p.clock - o.since >= st.patience);
    if (i >= 0) walkOut(i);
    paintPatience();
  }
  // when each customer came in (by the play clock, which stops for pauses
  // and the freeze)
  function stamp() {
    const p = play;
    for (const o of p.state.orders) if (o && o.since == null) o.since = p.clock;
  }
  function paintPatience() {
    const p = play, st = p.state;
    st.orders.forEach((o, i) => {
      const card = p.orders.querySelector(`[data-order="${i}"]`);
      if (!o || !card) return;
      const share = Math.max(0, 1 - (p.clock - o.since) / st.patience);
      const bar = card.querySelector(".bakery-patience i");
      if (bar) { bar.style.width = `${share * 100}%`; bar.style.background = share > .5 ? "#3fcf7a" : share > .25 ? "#ffb52e" : "#ff4f6a"; }
      card.classList.toggle("is-impatient", share <= .25);
    });
  }
  function walkOut(i) {
    const p = play, st = p.state;
    const card = p.orders.querySelector(`[data-order="${i}"]`);
    const gone = card?.cloneNode(true);
    const events = K.leave(st, i);
    if (!events.length) return;
    if (gone && card && !calm()) {
      const r = card.getBoundingClientRect();
      gone.classList.add("bakery-gone");
      Object.assign(gone.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      gone.append(el("span", "bakery-huff", "💢"));
      document.body.append(gone);
      setTimeout(() => gone.remove(), 900);
    }
    render();
    [440, 349, 262].forEach((n, k) => tone(n, .1, "triangle", .04, k * .08));
    if (st.lost) { lose("hearts"); return; }
    say(`😤 ลูกค้าเดินออกจากร้าน! เหลือ ${"❤️".repeat(st.hearts)} · ลูกค้าคนนั้นจะกลับมาต่อคิวท้าย`, 3000);
    announce(`ลูกค้าเดินออก เหลือหัวใจ ${st.hearts} ดวง`);
    if (events.some(e => e.type === "served")) for (const e of events) if (e.type === "served") served(e);
    if (events.some(e => e.type === "win")) setTimeout(() => { if (play === p) win(); }, 450);
  }
  function paintTime() {
    const p = play;
    p.time.textContent = `⏱ ${clock(p.left)}`;
    p.time.classList.toggle("is-low", p.left < 20);
  }
  function say(text, ms = 2400) {
    const p = play;
    if (!p) return;
    clearTimeout(p.noteTimer);
    p.note.textContent = text;
    p.noteTimer = setTimeout(() => { if (play === p) p.note.textContent = ""; }, ms);
  }

  // Everything on the play view, drawn from the state.
  function render() {
    const p = play, st = p.state;
    paintTime();
    p.served.textContent = `🧾 ${st.served}/${st.total}`;
    p.hearts.textContent = "❤️".repeat(Math.max(0, st.hearts)) + "🤍".repeat(Math.max(0, K.HEARTS - st.hearts));
    p.hearts.setAttribute("aria-label", `หัวใจ ${st.hearts} ดวง`);
    stamp();
    // the orders
    p.orders.replaceChildren(...st.orders.map((o, i) => {
      const card = el("div", `bakery-order${o ? "" : " is-empty"}`);
      card.dataset.order = i;
      if (!o) { card.append(el("span", "bakery-order-done", "✓")); return card; }
      const face = el("img", "bakery-face");
      face.src = `assets/bakery-${K.CUSTOMERS[o.who]}.webp`;
      face.alt = "";
      const want = sweetImg(o.kind, "bakery-order-sweet");
      const dots = el("span", "bakery-dots");
      for (let k = 0; k < K.NEED; k++) dots.append(el("i", k < o.have ? "is-on" : ""));
      const wait = el("span", "bakery-patience");
      wait.append(el("i"));
      card.append(face, want, dots, wait);
      card.setAttribute("aria-label", `ลูกค้าอยากได้${sweet(o.kind).name} ${K.NEED} ชิ้น ได้แล้ว ${o.have}`);
      return card;
    }));
    paintPatience();
    // the tray
    const slots = [];
    for (let t = 0; t < st.trayCap; t++) {
      const slot = el("span", "bakery-tray-slot");
      slot.dataset.tray = t;
      if (st.tray[t] != null) slot.append(sweetImg(st.tray[t]));
      slots.push(slot);
    }
    p.tray.replaceChildren(...slots);
    p.tray.classList.toggle("is-tight", st.tray.length >= st.trayCap - 1);
    // the crates
    p.board.replaceChildren(...st.crates.map((crate, c) => {
      const box = el("div", "bakery-crate");
      const t = K.topOf(crate), chained = crate.lock > st.served;
      box.classList.toggle("is-empty", t < 0);
      box.classList.toggle("is-chained", chained);
      const shelf = el("div", "bakery-shelf");
      for (let s = 0; s < K.SLOTS; s++) {
        const k = t >= 0 ? crate.layers[t][s] : null;
        if (k == null) { shelf.append(el("span", "bakery-slot is-blank")); continue; }
        const b = el("button", "bakery-slot");
        b.type = "button";
        b.dataset.crate = c; b.dataset.slot = s;
        b.disabled = chained || st.over;
        b.setAttribute("aria-label", `${sweet(k).name}${chained ? " (ติดโซ่)" : ""}`);
        b.append(sweetImg(k));
        b.addEventListener("pointerdown", (e) => { e.preventDefault(); pick(c, s, b); });
        b.addEventListener("click", (e) => { if (e.detail === 0) pick(c, s, b); });
        shelf.append(b);
      }
      box.append(el("span", "bakery-awning"), shelf);
      // the layer under, peeking, and how many more
      const under = t >= 0 ? crate.layers.slice(t + 1).find(l => l.some(x => x != null)) : null;
      const peek = el("div", "bakery-peek");
      if (under) for (const k of under) peek.append(k == null ? el("span", "bakery-peek-blank") : p.level.hidePeek ? el("span", "bakery-peek-hidden", "?") : sweetImg(k, "bakery-peek-sweet"));
      const more = t >= 0 ? crate.layers.slice(t + 1).filter(l => l.some(x => x != null)).length : 0;
      if (more > 1) peek.append(el("b", "bakery-more", `+${more - 1}`));
      box.append(peek);
      if (chained) {
        const chain = el("div", "bakery-chain");
        chain.append(el("span", null, "🔒"), el("b", null, `${crate.lock - st.served}`), el("small", null, "ออเดอร์"));
        box.append(chain);
      }
      return box;
    }));
    // the helpers
    for (const b of p.helpers.children) {
      const used = p.used[b.dataset.helper];
      b.disabled = used || st.over || p.phase !== "play" || (b.dataset.helper === "slot" && st.trayCap >= K.TRAY + 2);
      b.classList.toggle("is-used", Boolean(used));
    }
  }
  // a sweet flying from where it was to where it went
  function fly(k, from, to) {
    if (calm() || !from || !to) return;
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    if (!a.width || !b.width) return;
    const img = sweetImg(k, "bakery-fly");
    const size = Math.min(a.width, a.height);
    Object.assign(img.style, { left: `${a.left + (a.width - size) / 2}px`, top: `${a.top + (a.height - size) / 2}px`, width: `${size}px`, height: `${size}px` });
    document.body.append(img);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const scale = Math.min(1.2, Math.min(b.width, b.height) / size);
    img.animate([{ transform: "translate(0,0) scale(1)" }, { transform: `translate(${dx / 2}px, ${dy / 2 - 40}px) scale(1.15)`, offset: .5 }, { transform: `translate(${dx}px, ${dy}px) scale(${scale})` }], { duration: 320, easing: "ease-in-out" });
    setTimeout(() => img.remove(), 310);
  }
  function pick(c, s, node) {
    const p = play;
    if (!p || p.phase !== "play" || p.state.over) return;
    const st = p.state, crate = st.crates[c], t = K.topOf(crate);
    if (t < 0) return;
    const k = crate.layers[t][s];
    const from = node.getBoundingClientRect();
    const events = K.tap(st, c, s);
    if (!events.length) return;
    // a stand-in at the sweet's old place, for the flight
    const ghost = el("span", "bakery-ghost");
    Object.assign(ghost.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
    document.body.append(ghost);
    render();
    for (const e of events) {
      if (e.type === "order") { fly(k, ghost, p.orders.querySelector(`[data-order="${e.order}"]`)); tone(660 + e.order * 60, .06, "triangle", .045); }
      else if (e.type === "tray") { fly(k, ghost, p.tray.querySelector(`[data-tray="${e.tray}"]`)); tone(392, .07, "sine", .04); }
      else if (e.type === "served") served(e);
      else if (e.type === "fromTray") tone(880, .05, "triangle", .03);
      else if (e.type === "reveal") tone(523, .05, "sine", .03, .05);
      else if (e.type === "unlock") { say("🔓 กล่องติดโซ่เปิดแล้ว!"); [523, 784].forEach((n, i) => tone(n, .08, "triangle", .04, i * .07)); }
      else if (e.type === "win") setTimeout(() => { if (play === p) win(); }, 450);
      else if (e.type === "lose") lose("tray", c, s);
      else if (e.type === "stuck") lose("stuck");
    }
    setTimeout(() => ghost.remove(), 340);
    if (st.tray.length === st.trayCap - 1 && !st.over) say("⚠️ ถาดพักใกล้เต็มแล้ว ระวังนะ!");
  }
  function served(e) {
    const p = play;
    const card = p.orders.querySelector(`[data-order="${e.order}"]`);
    card?.classList.add("is-served");
    [784, 988, 1175].forEach((n, i) => tone(n, .08, "triangle", .045, .12 + i * .06));
  }

  // ---- Helpers ----
  function useHelper(id) {
    const p = play;
    if (!p || p.phase !== "play" || p.state.over || p.used[id]) return;
    const st = p.state, h = HELPERS.find(x => x.id === id);
    if (id === "slot") { if (!K.addSlot(st)) return; }
    else if (id === "shuffle") { if (!K.shuffle(st)) return; }
    else if (id === "freeze") p.frozenUntil = performance.now() + 20000;
    else if (id === "wand") {
      const events = K.magic(st);
      if (!events.length) return;
      if (events.some(e => e.type === "win")) setTimeout(() => { if (play === p) win(); }, 450);
      if (events.some(e => e.type === "stuck")) lose("stuck");
    }
    p.used[id] = true;
    render();
    say(`${h.icon} ${h.name}: ${h.text}`);
    [659, 880, 1175].forEach((n, i) => tone(n, .07, "sine", .04, i * .05));
  }

  // ---- Pause and the end ----
  function cover(box) {
    const p = play;
    p.cover?.remove();
    const wrap = el("div", "bakery-cover");
    wrap.append(box);
    p.view.append(wrap);
    p.cover = wrap;
    box.querySelector("button")?.focus();
  }
  function pause(on) {
    const p = play;
    if (!p || p.state.over) return;
    if (on && p.phase === "play") {
      p.phase = "paused";
      const box = el("div", "bakery-box");
      box.append(el("h3", null, "⏸ พักก่อน"), el("p", null, `ด่าน ${p.level.num} · ส่งแล้ว ${p.state.served}/${p.state.total} ออเดอร์ · เหลือเวลา ${clock(p.left)}`));
      const actions = el("div", "title-actions");
      actions.append(button("primary-button", "▶ เล่นต่อ", () => pause(false)), button("secondary-button", "เริ่มใหม่", () => start(p.level.num)), button("secondary-button", "เลือกด่าน", () => showLevels()));
      box.append(actions);
      cover(box);
    } else if (!on && p.phase === "paused") {
      p.cover?.remove();
      p.cover = null;
      p.phase = "play";
      p.last = performance.now();
      render();
    }
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden && play?.phase === "play") pause(true); });
  function lose(why, c, s) {
    const p = play;
    if (!p || p.phase === "over") return;
    p.phase = "over";
    p.state.over = true;
    render();
    if (why === "tray" && c != null) p.board.querySelector(`[data-crate="${c}"][data-slot="${s}"]`)?.classList.add("is-nope");
    [330, 262, 196].forEach((n, i) => tone(n, .12, "sawtooth", .035, i * .1));
    const reason = why === "time" ? "หมดเวลาแล้ว" : why === "stuck" ? "ไม่มีขนมให้หยิบต่อแล้ว" : why === "hearts" ? `ลูกค้าเดินออกจากร้านครบ ${K.HEARTS} คน` : "ถาดพักเต็ม ไม่มีที่วางขนม";
    announce(`แพ้ ${reason}`);
    setTimeout(() => {
      if (play !== p) return;
      const box = el("div", "bakery-box bakery-lose");
      const face = el("img", "bakery-result-face");
      face.src = `assets/bakery-${K.CUSTOMERS[(p.level.num + 1) % K.CUSTOMERS.length]}.webp`;
      face.alt = "";
      box.append(face, el("h3", null, "โอ๊ะ ไม่ทันแล้ว!"), el("p", null, reason), el("p", null, `ส่งแล้ว ${p.state.served}/${p.state.total} ออเดอร์`));
      const actions = el("div", "title-actions");
      // carry on for gems: a tray place and some time (not when stuck)
      if (why !== "stuck" && p.continued < 2) {
        const cont = button("primary-button", `เล่นต่อ 💎 ${CONTINUE_GEMS}`, () => carryOn(), `เล่นต่อ ใช้เพชร ${CONTINUE_GEMS} เพิ่มช่องถาด 1 ช่องและเวลา 30 วินาที`);
        cont.disabled = (save().gems || 0) < CONTINUE_GEMS;
        actions.append(cont);
      }
      actions.append(button(why === "stuck" || p.continued >= 2 ? "primary-button" : "secondary-button", "เริ่มใหม่", () => start(p.level.num)), button("secondary-button", "เลือกด่าน", () => showLevels()));
      if (why !== "stuck" && p.continued < 2) box.append(el("p", "bakery-tip", `เล่นต่อ: เพิ่มช่องถาด 1 ช่อง เวลา 30 วินาที${why === "hearts" ? " และหัวใจคืน 1 ดวง ลูกค้าทุกคนเริ่มรอใหม่" : ""}`));
      box.append(actions);
      cover(box);
    }, 650);
  }
  function carryOn() {
    const p = play;
    if (!p || (save().gems || 0) < CONTINUE_GEMS) return;
    save().gems -= CONTINUE_GEMS;
    store();
    showCoins();
    p.continued++;
    p.state.trayCap++;
    p.state.hearts = Math.max(1, p.state.hearts);
    for (const o of p.state.orders) if (o) o.since = p.clock;
    p.state.over = p.state.lost = false;
    p.left += 30;
    p.phase = "play";
    p.last = performance.now();
    p.cover?.remove();
    p.cover = null;
    render();
    say("➕ เพิ่มช่องถาดและเวลาแล้ว สู้ต่อ!");
    tone(784, .08, "triangle", .05); tone(1047, .1, "triangle", .05, .08);
  }
  function win() {
    const p = play;
    if (!p || p.phase === "over") return;
    p.phase = "over";
    const n = p.level.num, r = rec(), before = r.stars[n] || 0;
    const got = K.starsFor(p.left, p.dealt.time);
    const reward = K.rewardFor(p.level, !before, got, before);
    r.stars[n] = Math.max(before, got);
    const toCards = pay(reward);
    store();
    showCoins();
    render();
    const parts = [`● ${fmt(reward.coins)}`];
    if (reward.gems) parts.push(`💎 ${reward.gems}`);
    if (toCards && reward.dust) parts.push(`✧ ${reward.dust}`);
    if (toCards && reward.ore) parts.push(`⛏ ${reward.ore}`);
    const box = el("div", "bakery-box bakery-win");
    const faces = el("div", "bakery-result-faces");
    for (const who of K.CUSTOMERS) { const f = el("img", "bakery-result-face"); f.src = `assets/bakery-${who}.webp`; f.alt = ""; faces.append(f); }
    box.append(faces, el("h3", null, `ร้านปิดด่าน ${n} แล้ว!`), el("p", "bakery-result-stars", starLine(got)),
      el("p", null, `ส่งครบ ${p.state.total} ออเดอร์ · เหลือเวลา ${clock(p.left)}`), el("p", "bakery-reward", `ได้รับ ${parts.join(" · ")}`));
    if (got < 3) box.append(el("p", "bakery-tip", "เหลือเวลาเกินครึ่งเพื่อได้ ★★★"));
    const actions = el("div", "title-actions");
    if (n < K.LEVELS) actions.append(button("primary-button", `ด่าน ${n + 1} ▶`, () => start(n + 1)));
    actions.append(button(n < K.LEVELS ? "secondary-button" : "primary-button", "เล่นอีกครั้ง", () => start(n)), button("secondary-button", "เลือกด่าน", () => showLevels()));
    box.append(actions);
    cover(box);
    [523, 659, 784, 1047].forEach((note, i) => tone(note, .14, "triangle", .05, i * .1));
    announce(`ผ่านด่าน ${n} ได้ ${got} ดาว`);
  }

  // `run` is read by the browser tests to play
  window.PupaBakery = {
    open, close: goHome, key, start, get isOpen() { return isShown; },
    get run() { return play ? { phase: play.phase, level: play.level.num, state: play.state, plan: play.dealt.plan, left: play.left, cover: Boolean(play.cover) } : null; }
  };
  // Test link: ?bakery opens straight into the shop.
  if (new URLSearchParams(location.search).has("bakery")) setTimeout(() => open(), 400);
})();
