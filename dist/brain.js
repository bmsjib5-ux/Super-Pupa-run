// ห้องปริศนาลับสมอง (Pupa's puzzle rooms): the screens. The rules live in
// brain-engine.js; game.js lends the save, sounds and coins through
// window.PupaGame and keeps its own keys quiet while this is open.
//
// save.brain = { lights: { level: best stars }, pipes, sudoku, math, slide }.
(() => {
  "use strict";
  const K = window.PupaBrainEngine;
  const screen = document.querySelector("#brainScreen");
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
  const img = (src, className, alt = "") => { const node = el("img", className); node.src = src; node.alt = alt; node.draggable = false; return node; };
  const starLine = (n) => "★".repeat(n) + "☆".repeat(3 - n);
  const sweetImg = (k, className = "brain-sweet") => img(`assets/bakery-${K.SWEETS[k].id}.webp`, className, K.SWEETS[k].name);
  const CONTINUE_GEMS = 15;
  const roomOf = (id) => K.ROOMS.find(r => r.id === id);
  // each room: its rule in a line, and what each grade brings (on its card
  // the first time)
  const RULES = {
    lights: "แตะโคม 1 ครั้ง โคมนั้นกับโคมที่ติดกัน (บน ล่าง ซ้าย ขวา) จะสลับติด/ดับ ทำให้โคมติดครบทุกดวง",
    pipes: "แตะท่อเพื่อหมุนทีละ 90° ต่อน้ำจากบ่อ 💧 ให้ไหลไปถึงกระถางดอกไม้ทุกใบ",
    sudoku: "เติมขนมให้ทุกแถว ทุกคอลัมน์ และทุกกรอบ มีขนมแต่ละอย่างไม่ซ้ำกัน ใส่ผิดเสีย ❤️",
    math: "ขนมแต่ละอย่างแทนตัวเลข ดูสมการทีละบรรทัดแล้วหาคำตอบข้อสุดท้าย ตอบผิดเสีย ❤️",
    slide: "แตะชิ้นภาพที่อยู่แนวเดียวกับช่องว่างเพื่อเลื่อน เรียงภาพกลับให้ครบ"
  };
  const TIER_NOTES = {
    lights: [null, null, "กระดาน 4×4 และ 5×5 โคมดับมากขึ้น เคล็ดลับ: แตะโคมเดิม 2 ครั้งเท่ากับไม่ได้แตะเลย",
      "กระดาน 5×5 และ 6×6 ต้องแตะ 8–10 ครั้ง เคล็ดลับ: ไล่ทีละแถวจากบนลงล่าง แตะโคมที่อยู่ใต้โคมที่ยังดับ",
      "กระดาน 6×6 และ 7×7 ต้องแตะถึง 13 ครั้ง จะได้ ★★★ ต้องแทบไม่แตะเกินเลย!"],
    pipes: [null, null, "กระดาน 4×4 และ 5×5 กระถางดอกไม้มากขึ้น ท่อสามทางก็มากขึ้น",
      "กระดาน 5×5 และ 6×6 ดอกไม้ 9–13 กระถาง ลองต่อจากบ่อน้ำออกไปทีละท่อ",
      "กระดาน 6×6 และ 7×7 ดอกไม้ถึง 16 กระถาง ท่อทุกชิ้นถูกหมุนสลับ!"],
    sudoku: [null, null, "ขนมให้มาน้อยลง และเริ่มกระดาน 6×6 (กรอบละ 2×3) ขนม 6 อย่าง",
      "กระดาน 6×6 ขนมที่ให้มาน้อยลงเรื่อย ๆ หาช่องที่ใส่ได้ทางเดียวก่อน",
      "กระดาน 6×6 ให้มาแค่ 10–14 ช่อง! ไม่ต้องเดา ทุกช่องหาเหตุผลได้เสมอ"],
    math: [null, null, "ขนม 3 อย่าง มีทั้งบวก ➕ และลบ ➖",
      "มีคูณ ✖️ แล้ว! จำไว้ว่าต้องคูณก่อน แล้วค่อยบวกลบ",
      "ขนม 4 อย่าง ครบทั้งบวก ลบ คูณ ไล่หาค่าทีละบรรทัดให้ดี"],
    slide: [null, null, "ภาพสลับมากขึ้น ต้องเลื่อนอย่างน้อย 11–15 ครั้ง",
      "ต้องเลื่อนอย่างน้อย 17–22 ครั้ง ตัวเลขบนชิ้นภาพปิดไว้ (กด 🔢 เปิดได้)",
      "ภาพ 4×4 มี 15 ชิ้น! ต้องเลื่อนอย่างน้อย 26 ครั้ง ค่อย ๆ เรียงทีละแถวจากบน"]
  };

  // ---- The save ----
  function progress() {
    const s = save();
    const raw = s.brain && typeof s.brain === "object" ? s.brain : {};
    const out = {};
    for (const R of K.ROOMS) {
      out[R.id] = {};
      for (let n = 1; n <= K.LEVELS; n++) { const v = Math.min(3, Math.floor(Number(raw[R.id]?.[n]) || 0)); if (v > 0) out[R.id][n] = v; }
    }
    s.brain = out;
    return out;
  }
  const rec = (room) => save().brain[room];
  const isOpenLevel = (room, n) => n === 1 || (rec(room)[n - 1] || 0) > 0;
  const nextLevel = (room) => { for (let n = 1; n <= K.LEVELS; n++) if (!rec(room)[n]) return n; return K.LEVELS; };
  const starsIn = (room) => Object.values(rec(room)).reduce((a, b) => a + b, 0);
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
  const frame = el("div", "shop-card brain-card");
  const head = el("header", "shop-head");
  const title = el("h2", null, "ห้องปริศนาลับสมอง");
  title.id = "brainTitle";
  const wallet = el("div", "shop-wallet");
  wallet.innerHTML = "<i>●</i> <b></b> <span class=\"gem\">💎</span> <b class=\"gems\"></b>";
  const homeButton = button("icon-button brain-home", "🏠", () => goHome(), "กลับหน้าเลือกโหมด");
  head.append(homeButton, title, wallet);
  const body = el("div", "brain-body");
  frame.append(head, body);
  screen.append(frame);
  function showCoins() {
    wallet.querySelector("b").textContent = fmt(save().coins);
    wallet.querySelector(".gems").textContent = fmt(save().gems || 0);
    wallet.setAttribute("aria-label", `เหรียญ ${fmt(save().coins)} เพชร ${fmt(save().gems || 0)}`);
  }

  let isShown = false;
  let play = null;   // the puzzle in play, if any
  let room = null;   // the room whose levels show
  let showNumbers = null;   // the slide's numbers, if the player chose

  function open(where) {
    if (!game()) return;
    progress();
    isShown = true;
    screen.hidden = false;
    game().setBrainOpen?.(true);
    if (where && roomOf(where)) showRoom(where); else showHall();
    tone(587, .07, "triangle", .04); tone(880, .08, "triangle", .04, .07);
    homeButton.focus();
  }
  function goHome() {
    if (guide) { guide.stop?.(); guide = null; guideLayer.hidden = true; guideLayer.replaceChildren(); }
    stopPlay();
    isShown = false;
    screen.hidden = true;
    game().setBrainOpen?.(false);
    game().showModes?.();
  }
  function key(event) {
    if (guide) {
      if (event.key === "Escape") { event.preventDefault(); closeGuide(); }
      else if (event.key === "ArrowRight") { event.preventDefault(); turnPage(1); }
      else if (event.key === "ArrowLeft") { event.preventDefault(); turnPage(-1); }
      return;
    }
    if (play && play.phase === "play") {
      if (play.state.room === "math" && mathKey(event)) return;
      if (play.state.room === "sudoku" && /^[1-6]$/.test(event.key)) { event.preventDefault(); pickSweet(Number(event.key) - 1); return; }
    }
    if (event.key !== "Escape") return;
    event.preventDefault();
    if (play) showRoom(play.state.room);
    else if (room) showHall();
    else goHome();
  }

  // ---- The hall: the five rooms ----
  function showHall() {
    stopPlay();
    room = null;
    showCoins();
    const intro = el("section", "brain-intro");
    const words = el("div", "brain-intro-words");
    const total = K.ROOMS.reduce((a, R) => a + starsIn(R.id), 0);
    words.append(el("b", null, "ศาสตราจารย์ Pupa ชวนมาลับสมอง!"),
      el("span", null, `5 ห้องปริศนา ห้องละ ${K.LEVELS} ด่าน รวม ${K.ROOMS.length * K.LEVELS} ด่าน แต่ละห้องมี 4 ระดับ: 🟢 ง่าย 🔵 ปกติ 🟠 ยาก 🔴 ยากมาก ทุกด่านแก้ได้แน่นอน ติดตรงไหนกด 💡 คำใบ้ได้ (ด่านละ ${K.HINTS} ครั้ง ใช้แล้วดาวลด 1 ดวง)`),
      el("small", "brain-total", `★ ${total}/${K.ROOMS.length * K.LEVELS * 3}`));
    const how = button("secondary-button brain-how", "📖 วิธีเล่น", () => showGuide(K.ROOMS[0].id), "วิธีเล่นทุกห้อง");
    words.append(how);
    intro.append(img("assets/brain-pupa.webp", "brain-intro-pic"), words);
    const list = el("div", "brain-rooms");
    for (const R of K.ROOMS) {
      const got = starsIn(R.id), cleared = Object.keys(rec(R.id)).length;
      const card = button(`brain-room is-${R.id}`, null, () => showRoom(R.id), `${R.name} ผ่านแล้ว ${cleared} จาก ${K.LEVELS} ด่าน ได้ ${got} ดาว`);
      const bar = el("span", "brain-room-bar");
      const fill = el("i");
      fill.style.width = `${(cleared / K.LEVELS) * 100}%`;
      bar.append(fill);
      const text = el("span", "brain-room-text");
      text.append(el("b", null, R.name), el("small", null, RULES[R.id]), bar, el("small", "brain-room-stars", `★ ${got}/${K.LEVELS * 3} · ผ่าน ${cleared}/${K.LEVELS} · ต่อไป ด่าน ${nextLevel(R.id)}`));
      card.append(img(`assets/brain-room-${R.id}.webp`, "brain-room-pic"), text);
      list.append(card);
    }
    body.replaceChildren(intro, list);
  }

  // ---- A room's levels ----
  function infoOf(level) {
    if (level.room === "lights") return `${level.size}×${level.size}`;
    if (level.room === "pipes") return `${level.size}×${level.size}`;
    if (level.room === "sudoku") return `${level.size}×${level.size}`;
    if (level.room === "math") return ["", "+", "+ −", "+ − ×", "4 ขนม"][level.tier];
    return `${level.size}×${level.size}`;
  }
  function showRoom(id) {
    stopPlay();
    room = id;
    showCoins();
    const R = roomOf(id), r = rec(id), next = nextLevel(id);
    const top = el("div", "brain-room-head");
    top.append(button("icon-button brain-back", "◀", () => showHall(), "กลับไปห้องโถง"), img(`assets/brain-room-${id}.webp`, "brain-room-head-pic"));
    const words = el("div", "brain-room-head-words");
    words.append(el("b", null, `${R.icon} ${R.name}`), el("span", null, RULES[id]));
    const how = button("secondary-button brain-how", "📖 วิธีเล่น", () => showGuide(id), `วิธีเล่น ${R.name}`);
    words.append(how);
    top.append(words);
    const go = button("primary-button brain-go", `▶ เล่นด่าน ${next}`, () => start(id, next));
    const grid = el("div", "brain-levels");
    for (const T of K.TIERS.slice(1)) {
      let have = 0;
      for (let n = T.from; n <= T.to; n++) have += r[n] || 0;
      const row = el("h3", `brain-tier is-${T.id}${isOpenLevel(id, T.from) ? "" : " is-locked"}`);
      row.append(el("span", null, T.icon), el("b", null, `ระดับ${T.name}`), el("small", null, `ด่าน ${T.from}–${T.to} · ★ ${have}/${(T.to - T.from + 1) * 3}`));
      grid.append(row);
      for (let n = T.from; n <= T.to; n++) {
        const openNow = isOpenLevel(id, n), got = r[n] || 0, lv = K.levelOf(id, n);
        const tile = button(`brain-level is-${T.id}${got ? " is-cleared" : openNow ? " is-next" : " is-locked"}`, null, () => start(id, n),
          `ด่าน ${n} ระดับ${T.name} ${openNow ? (got ? `ได้ ${got} ดาว` : "เล่นได้") : "ล็อกอยู่"} · ${infoOf(lv)}`);
        tile.disabled = !openNow;
        tile.append(el("b", null, openNow ? String(n) : "🔒"), el("small", "brain-level-stars", openNow ? starLine(got) : ""), el("small", "brain-level-info", infoOf(lv)));
        grid.append(tile);
      }
    }
    body.replaceChildren(top, go, grid);
    grid.querySelector(".is-next")?.scrollIntoView({ block: "nearest" });
  }

  // ---- Playing ----
  function stopPlay() {
    if (play) { clearTimeout(play.noteTimer); clearTimeout(play.peekTimer); play.cover?.remove(); }
    play = null;
  }
  function start(id, n) {
    if (!isOpenLevel(id, n)) return;
    stopPlay();
    room = id;
    // the slide's first board waits on a search of every 3 x 3 board
    const wait = el("p", "brain-wait", "กำลังเตรียมปริศนา…");
    body.replaceChildren(wait);
    const token = {};
    play = { token, phase: "loading", state: { room: id, level: n } };
    setTimeout(() => { if (play?.token === token) begin(id, n); }, 30);
  }
  function begin(id, n) {
    const level = K.levelOf(id, n), state = K.create(id, n), R = roomOf(id), T = K.TIERS[level.tier];
    const view = el("section", `brain-play is-${id}`);
    const bar = el("div", "brain-bar");
    const back = button("icon-button brain-back", "◀", () => showRoom(id), "กลับไปเลือกด่าน");
    const name = el("b", "brain-name", `${R.icon} ด่าน ${n}`);
    const grade = el("span", `brain-grade is-${T.id}`, T.icon);
    grade.append(el("small", null, ` ${T.name}`));
    grade.setAttribute("aria-label", `ระดับ${T.name}`);
    name.append(grade);
    const chips = el("div", "brain-chips");
    bar.append(back, name, chips);
    const board = el("div", `brain-board is-${id}`);
    const below = el("div", "brain-below");
    const note = el("p", "brain-note");
    note.setAttribute("aria-live", "polite");
    const tools = el("div", "brain-tools");
    const hintButton = button("brain-tool brain-hint", null, () => useHint(), `คำใบ้ เหลือ ${K.HINTS} ครั้ง ใช้แล้วดาวลด 1 ดวง`);
    hintButton.append(el("span", "brain-tool-icon", "💡"), el("small", null, "คำใบ้"), el("b", "brain-hint-left", String(K.HINTS)));
    const again = button("brain-tool", null, () => start(id, n), "เริ่มด่านนี้ใหม่");
    again.append(el("span", "brain-tool-icon", "↺"), el("small", null, "เริ่มใหม่"));
    const how = button("brain-tool", null, () => showGuide(id), "วิธีเล่น");
    how.append(el("span", "brain-tool-icon", "📖"), el("small", null, "วิธีเล่น"));
    tools.append(hintButton, again, how);
    view.append(bar, board, below, note, tools);
    body.replaceChildren(view);
    play = { level, state, view, chips, board, below, note, tools, hintButton, phase: "play", cover: null, noteTimer: 0, peekTimer: 0, continued: 0, cells: [], extra: {} };
    BUILD[id]();
    paint();
    tone(523, .08, "triangle", .05); tone(784, .1, "triangle", .05, .08);
    announce(`${R.name} ด่าน ${n} ระดับ${T.name}`);
    if (n === 1 && !rec(id)[1]) say(RULES[id], 5000);
    if (n === T.from && TIER_NOTES[id][level.tier] && !rec(id)[n]) gradeCard();
    if (!guideSeen().includes(id)) showGuide(id);
  }
  function gradeCard() {
    const p = play, T = K.TIERS[p.level.tier];
    p.phase = "intro";
    const box = el("div", `brain-box brain-grade-card is-${T.id}`);
    box.append(el("span", "brain-grade-big", T.icon), el("h3", null, `ระดับ${T.name}!`), el("p", null, TIER_NOTES[p.state.room][p.level.tier]));
    const actions = el("div", "title-actions");
    actions.append(button("primary-button", "พร้อมแล้ว ▶", () => { if (play !== p) return; p.cover?.remove(); p.cover = null; p.phase = "play"; paint(); }));
    box.append(actions);
    cover(box);
    [392, 523, 659].forEach((f, i) => tone(f, .1, "triangle", .045, i * .09));
  }
  function say(text, ms = 2600) {
    const p = play;
    if (!p?.note) return;
    clearTimeout(p.noteTimer);
    p.note.textContent = text;
    p.noteTimer = setTimeout(() => { if (play === p) p.note.textContent = ""; }, ms);
  }
  function chip(className, text, label) {
    const c = el("span", `brain-chip ${className}`, text);
    if (label) c.setAttribute("aria-label", label);
    return c;
  }
  // the bar's chips and the tools, from the state; then the room's own paint
  function paint() {
    const p = play, st = p.state, goals = K.goalsFor(st);
    const list = [];
    if (goals) {
      list.push(chip("brain-moves", `👆 ${st.moves}`, `${st.room === "slide" ? "เลื่อน" : "แตะ"}แล้ว ${st.moves} ครั้ง`));
      const goal = st.moves <= goals.three ? `★★★ ≤ ${goals.three}` : st.moves <= goals.two ? `★★ ≤ ${goals.two}` : "★";
      list.push(chip(`brain-goal${st.moves > goals.three ? " is-missed" : ""}`, goal, `ได้ 3 ดาวถ้าไม่เกิน ${goals.three} ครั้ง`));
    } else {
      list.push(chip("brain-hearts", "❤️".repeat(Math.max(0, st.hearts)) + "🤍".repeat(Math.max(0, K.HEARTS - st.hearts)), `หัวใจ ${st.hearts} ดวง`));
    }
    p.chips.replaceChildren(...list);
    const left = K.HINTS - st.hints;
    p.hintButton.querySelector(".brain-hint-left").textContent = String(left);
    p.hintButton.disabled = left <= 0 || st.over || p.phase !== "play";
    p.hintButton.setAttribute("aria-label", `คำใบ้ เหลือ ${left} ครั้ง ใช้แล้วดาวลด 1 ดวง`);
    PAINT[st.room]();
  }
  // each room's board: built once, then painted from the state
  const BUILD = {}, PAINT = {};

  // ---- lights ----
  BUILD.lights = () => {
    const p = play, n = p.state.n;
    p.board.style.setProperty("--n", n);
    p.cells = p.state.on.map((_, i) => {
      const b = el("button", "brain-lamp");
      b.type = "button";
      b.dataset.cell = i;
      b.append(img("assets/brain-lamp-off.webp", "brain-lamp-off"), img("assets/brain-lamp-on.webp", "brain-lamp-on"));
      b.addEventListener("pointerdown", (e) => { e.preventDefault(); tapLamp(i); });
      b.addEventListener("click", (e) => { if (e.detail === 0) tapLamp(i); });
      p.board.append(b);
      return b;
    });
  };
  PAINT.lights = () => {
    const p = play, st = p.state;
    p.cells.forEach((b, i) => {
      b.classList.toggle("is-on", Boolean(st.on[i]));
      b.setAttribute("aria-label", `โคมแถว ${Math.floor(i / st.n) + 1} ช่อง ${i % st.n + 1} ${st.on[i] ? "ติด" : "ดับ"}`);
      b.disabled = st.over;
    });
    const off = st.on.filter(v => !v).length;
    p.below.textContent = off ? `โคมดับอีก ${off} ดวง · แตะน้อยที่สุด ${st.par} ครั้ง` : "โคมติดครบแล้ว!";
  };
  function tapLamp(i) {
    const p = play;
    if (!p || p.phase !== "play") return;
    const events = K.press(p.state, i);
    if (!events.length) return;
    flash(events[0].cells, "is-flip");
    tone(p.state.on[i] ? 784 : 523, .06, "triangle", .04);
    after(events);
  }

  // ---- pipes ----
  const SVG = "http://www.w3.org/2000/svg";
  function pipeSvg(mask) {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("class", "brain-pipe-svg");
    const ends = [[50, 0], [100, 50], [50, 100], [0, 50]];
    for (const layer of ["out", "in"]) {
      for (let d = 0; d < 4; d++) {
        if (!(mask & (1 << d))) continue;
        const l = document.createElementNS(SVG, "line");
        l.setAttribute("x1", 50); l.setAttribute("y1", 50); l.setAttribute("x2", ends[d][0]); l.setAttribute("y2", ends[d][1]);
        l.setAttribute("class", `brain-pipe-${layer}`);
        svg.append(l);
      }
      const c = document.createElementNS(SVG, "circle");
      c.setAttribute("cx", 50); c.setAttribute("cy", 50); c.setAttribute("r", layer === "out" ? 16 : 10);
      c.setAttribute("class", `brain-joint-${layer}`);
      svg.append(c);
    }
    return svg;
  }
  BUILD.pipes = () => {
    const p = play, st = p.state;
    p.board.style.setProperty("--n", st.n);
    p.extra.spin = st.cur.map(() => 0);
    p.extra.was = st.cur.slice();
    p.cells = st.cur.map((m, i) => {
      const b = el("button", "brain-pipe");
      b.type = "button";
      b.dataset.cell = i;
      const turn = el("span", "brain-pipe-turn");
      turn.append(pipeSvg(m));
      b.append(turn);
      if (i === st.src) { b.classList.add("is-well"); b.append(img("assets/brain-well.webp", "brain-pipe-pic")); }
      else if (st.flowers.includes(i)) { b.classList.add("is-pot"); b.append(img("assets/brain-sprout.webp", "brain-pipe-pic brain-sprout"), img("assets/brain-flower.webp", "brain-pipe-pic brain-flower")); }
      b.addEventListener("pointerdown", (e) => { e.preventDefault(); tapPipe(i); });
      b.addEventListener("click", (e) => { if (e.detail === 0) tapPipe(i); });
      p.board.append(b);
      return b;
    });
  };
  PAINT.pipes = () => {
    const p = play, st = p.state;
    p.cells.forEach((b, i) => {
      // every change of a piece shows as quarter turns clockwise
      const t = K.turnsTo(p.extra.was[i], st.cur[i]);
      if (t > 0) { p.extra.spin[i] += t; p.extra.was[i] = st.cur[i]; }
      b.firstChild.style.transform = `rotate(${p.extra.spin[i] * 90}deg)`;
      b.classList.toggle("is-wet", Boolean(st.wet[i]));
      b.disabled = st.over || i === st.src;
      b.setAttribute("aria-label", i === st.src ? "บ่อน้ำ" : `${st.flowers.includes(i) ? "กระถางดอกไม้" : "ท่อ"} แถว ${Math.floor(i / st.n) + 1} ช่อง ${i % st.n + 1}${st.wet[i] ? " น้ำถึงแล้ว" : ""}`);
    });
    const dry = st.flowers.filter(f => !st.wet[f]).length;
    p.below.textContent = dry ? `ดอกไม้รอน้ำอีก ${dry}/${st.flowers.length} กระถาง · หมุนน้อยที่สุด ${st.par} ครั้ง` : "รดน้ำครบทุกกระถางแล้ว!";
  };
  function tapPipe(i) {
    const p = play;
    if (!p || p.phase !== "play") return;
    const events = K.turn(p.state, i);
    if (!events.length) return;
    tone(440 + (p.extra.spin[i] % 4) * 40, .04, "square", .02);
    after(events);
  }

  // ---- sudoku ----
  BUILD.sudoku = () => {
    const p = play, st = p.state, n = st.n;
    p.board.style.setProperty("--n", n);
    p.board.classList.add(n === 4 ? "is-four" : "is-six");
    p.extra.sel = -1;
    p.extra.brush = -1;
    p.cells = st.grid.map((_, i) => {
      const b = el("button", "brain-cell");
      b.type = "button";
      b.dataset.cell = i;
      const r = Math.floor(i / n), c = i % n, [br, bc] = n === 4 ? [2, 2] : [2, 3];
      if (c % bc === bc - 1 && c < n - 1) b.classList.add("is-box-right");
      if (r % br === br - 1 && r < n - 1) b.classList.add("is-box-bottom");
      b.addEventListener("pointerdown", (e) => { e.preventDefault(); tapCell(i); });
      b.addEventListener("click", (e) => { if (e.detail === 0) tapCell(i); });
      p.board.append(b);
      return b;
    });
    const palette = el("div", "brain-palette");
    p.extra.palette = st.sweets.map((k, v) => {
      const b = button("brain-pick", null, () => pickSweet(v), `${K.SWEETS[k].name} (ปุ่ม ${v + 1})`);
      b.append(sweetImg(k), el("small", "brain-pick-left"));
      palette.append(b);
      return b;
    });
    p.view.insertBefore(palette, p.below);
  };
  PAINT.sudoku = () => {
    const p = play, st = p.state, n = st.n, sel = p.extra.sel;
    const { peers } = K.unitsOf(n);
    const near = sel >= 0 ? new Set(peers[sel]) : new Set();
    const lit = p.extra.brush >= 0 ? p.extra.brush : p.extra.lit ?? -1;
    p.cells.forEach((b, i) => {
      const v = st.grid[i];
      b.classList.toggle("is-given", st.given[i]);
      b.classList.toggle("is-sel", i === sel);
      b.classList.toggle("is-near", near.has(i));
      b.classList.toggle("is-same", v >= 0 && v === lit);
      const have = b.querySelector("img");
      if (v >= 0 && !have) b.append(sweetImg(st.sweets[v]));
      if (v < 0 && have) have.remove();
      b.disabled = st.over;
      b.setAttribute("aria-label", `แถว ${Math.floor(i / n) + 1} ช่อง ${i % n + 1} ${v >= 0 ? K.SWEETS[st.sweets[v]].name : "ว่าง"}`);
    });
    p.extra.palette.forEach((b, v) => {
      const left = n - st.grid.filter(x => x === v).length;
      b.querySelector(".brain-pick-left").textContent = left ? `×${left}` : "✓";
      b.classList.toggle("is-done", !left);
      b.classList.toggle("is-brush", p.extra.brush === v);
      b.disabled = st.over || !left;
    });
    const empty = st.grid.filter(v => v < 0).length;
    p.below.textContent = empty ? (sel >= 0 ? "เลือกขนมด้านล่างเพื่อใส่ในช่องนี้" : p.extra.brush >= 0 ? "แตะช่องว่างเพื่อใส่ขนมที่เลือก" : `เหลือ ${empty} ช่อง · แตะช่องว่าง แล้วเลือกขนม`) : "ครบทุกช่องแล้ว!";
  };
  function tapCell(i) {
    const p = play;
    if (!p || p.phase !== "play" || p.state.over) return;
    const st = p.state;
    if (st.grid[i] < 0) {
      if (p.extra.brush >= 0) { putSweet(i, p.extra.brush); return; }
      p.extra.sel = p.extra.sel === i ? -1 : i;
      p.extra.lit = -1;
    } else {
      // a filled cell lights its sweet everywhere
      p.extra.sel = -1;
      p.extra.lit = p.extra.lit === st.grid[i] ? -1 : st.grid[i];
    }
    tone(660, .03, "sine", .03);
    paint();
  }
  function pickSweet(v) {
    const p = play;
    if (!p || p.phase !== "play" || p.state.over || v >= p.state.n) return;
    if (p.extra.sel >= 0) { putSweet(p.extra.sel, v); return; }
    p.extra.brush = p.extra.brush === v ? -1 : v;
    tone(740, .03, "sine", .03);
    paint();
  }
  function putSweet(i, v) {
    const p = play, st = p.state;
    const events = K.place(st, i, v);
    if (!events.length) return;
    if (events[0].type === "wrong") {
      flash([i], "is-wrong");
      say(`❌ ${K.SWEETS[st.sweets[v]].name} ใส่ช่องนี้ไม่ได้ · เหลือ ${"❤️".repeat(Math.max(0, st.hearts))}`);
      [330, 262].forEach((f, k) => tone(f, .09, "sawtooth", .03, k * .08));
      if (st.hearts > 0) { paint(); return; }
    } else {
      p.extra.sel = -1;
      tone(880, .05, "triangle", .04);
    }
    after(events);
  }

  // ---- math ----
  function tokensRow(tokens, question, shown) {
    const row = el("span", "brain-sum");
    for (const t of tokens) {
      if ("s" in t) {
        const box = el("span", "brain-term");
        box.append(sweetImg(question.sweets[t.s], "brain-term-sweet"));
        if (shown.includes(t.s)) box.append(el("small", "brain-term-value", String(question.values[t.s])));
        row.append(box);
      } else row.append(el("span", `brain-op${t.op === "×" ? " is-times" : ""}`, t.op));
    }
    return row;
  }
  BUILD.math = () => {
    const p = play;
    p.extra.typed = "";
    const pad = el("div", "brain-pad");
    for (const k of ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "✓"]) {
      const b = button(`brain-key${k === "✓" ? " is-ok" : k === "⌫" ? " is-del" : ""}`, k, () => typeKey(k), k === "✓" ? "ตอบ" : k === "⌫" ? "ลบ" : k);
      pad.append(b);
    }
    p.extra.pad = pad;
    p.view.insertBefore(pad, p.below);
  };
  PAINT.math = () => {
    const p = play, st = p.state, question = st.questions[st.q], shown = st.shown[st.q];
    const card = el("div", "brain-math-card");
    card.append(el("p", "brain-math-step", `ข้อ ${st.q + 1}/${st.questions.length}${st.tier >= 3 ? " · ✖️ คูณก่อน บวกลบทีหลัง" : ""}`));
    for (const l of question.lines) {
      const row = el("div", "brain-math-line");
      row.append(tokensRow(l.tokens, question, shown), el("span", "brain-eq", "="), el("b", "brain-result", String(l.result)));
      card.append(row);
    }
    const ask = el("div", "brain-math-line is-ask");
    const typed = el("b", `brain-result brain-typed${p.extra.typed ? "" : " is-empty"}`, p.extra.typed || "?");
    ask.append(tokensRow(question.ask, question, shown), el("span", "brain-eq", "="), typed);
    card.append(ask);
    if (shown.length) {
      const legend = el("p", "brain-legend");
      for (const s of shown) { const tag = el("span"); tag.append(sweetImg(question.sweets[s], "brain-legend-sweet"), document.createTextNode(` = ${question.values[s]}`)); legend.append(tag); }
      card.append(legend);
    }
    p.board.replaceChildren(card);
    for (const b of p.extra.pad.children) b.disabled = st.over || p.phase !== "play";
    p.below.textContent = "";
  };
  function typeKey(k) {
    const p = play;
    if (!p || p.phase !== "play" || p.state.over) return;
    if (k === "⌫") p.extra.typed = p.extra.typed.slice(0, -1);
    else if (k === "✓") { submit(); return; }
    else if (p.extra.typed.length < 3) p.extra.typed = (p.extra.typed === "0" ? "" : p.extra.typed) + k;
    tone(620, .025, "sine", .03);
    paint();
  }
  function mathKey(event) {
    if (/^[0-9]$/.test(event.key)) { event.preventDefault(); typeKey(event.key); return true; }
    if (event.key === "Backspace") { event.preventDefault(); typeKey("⌫"); return true; }
    if (event.key === "Enter") { event.preventDefault(); typeKey("✓"); return true; }
    return false;
  }
  function submit() {
    const p = play, st = p.state;
    if (!p.extra.typed) { say("พิมพ์คำตอบก่อนนะ"); return; }
    const events = K.answer(st, Number(p.extra.typed));
    p.extra.typed = "";
    if (events[0]?.type === "wrong") {
      p.board.querySelector(".brain-math-card")?.classList.add("is-wrong");
      say(`❌ ยังไม่ใช่ · เหลือ ${"❤️".repeat(Math.max(0, st.hearts))} ลองดูใหม่`);
      [330, 262].forEach((f, k) => tone(f, .09, "sawtooth", .03, k * .08));
      if (st.hearts > 0) { setTimeout(() => { if (play === p) paint(); }, 420); return; }
    } else if (events.some(e => e.type === "next")) {
      say(`✅ ถูกต้อง! ข้อต่อไป`);
      [659, 880].forEach((f, k) => tone(f, .07, "triangle", .045, k * .07));
    }
    after(events);
  }

  // ---- slide ----
  BUILD.slide = () => {
    const p = play, st = p.state, n = st.n;
    p.board.style.setProperty("--n", n);
    const pic = `assets/brain-pic-${st.picture}.webp`;
    p.extra.numbers = showNumbers ?? p.level.tier <= 2;
    p.cells = [];
    for (let piece = 0; piece < n * n - 1; piece++) {
      const t = el("button", "brain-tile");
      t.type = "button";
      t.dataset.piece = piece;
      t.style.backgroundImage = `url("${pic}")`;
      t.style.backgroundSize = `${n * 100}% ${n * 100}%`;
      t.style.backgroundPosition = `${(piece % n) / (n - 1) * 100}% ${Math.floor(piece / n) / (n - 1) * 100}%`;
      t.append(el("b", "brain-tile-num", String(piece + 1)));
      t.addEventListener("pointerdown", (e) => { e.preventDefault(); tapTile(piece); });
      t.addEventListener("click", (e) => { if (e.detail === 0) tapTile(piece); });
      p.board.append(t);
      p.cells[piece] = t;
    }
    const peek = el("img", "brain-peek");
    peek.src = pic;
    peek.alt = "";
    p.board.append(peek);
    p.extra.peek = peek;
    const look = button("brain-tool", null, () => peekPicture(), "ดูภาพเฉลย 2 วินาที");
    look.append(el("span", "brain-tool-icon", "👁"), el("small", null, "ดูภาพ"));
    const nums = button("brain-tool brain-nums", null, () => { p.extra.numbers = showNumbers = !p.extra.numbers; paint(); }, "เปิดปิดตัวเลขบนชิ้นภาพ");
    nums.append(el("span", "brain-tool-icon", "🔢"), el("small", null, "ตัวเลข"));
    p.tools.append(look, nums);
    p.extra.nums = nums;
  };
  PAINT.slide = () => {
    const p = play, st = p.state, n = st.n;
    st.board.forEach((piece, at) => {
      const t = p.cells[piece];
      if (!t) return;
      t.style.left = `${(at % n) * 100 / n}%`;
      t.style.top = `${Math.floor(at / n) * 100 / n}%`;
      t.classList.toggle("is-home", piece === at);
      t.disabled = st.over;
      t.setAttribute("aria-label", `ชิ้นที่ ${piece + 1}${piece === at ? " อยู่ที่แล้ว" : ""}`);
    });
    p.board.classList.toggle("is-numbered", p.extra.numbers);
    p.board.classList.toggle("is-done", st.won);
    p.extra.nums.classList.toggle("is-on", p.extra.numbers);
    const home = st.board.filter((v, i) => v === i && v !== n * n - 1).length;
    p.below.textContent = st.won ? "ภาพครบแล้ว!" : `${K.PICTURES.find(x => x.id === st.picture)?.name || ""} · เข้าที่แล้ว ${home}/${n * n - 1} ชิ้น · เลื่อนน้อยที่สุด ${st.par} ครั้ง`;
  };
  function tapTile(piece) {
    const p = play;
    if (!p || p.phase !== "play") return;
    const at = p.state.board.indexOf(piece);
    const events = K.slide(p.state, at);
    if (!events.length) { p.cells[piece]?.classList.add("is-stuck"); setTimeout(() => p.cells[piece]?.classList.remove("is-stuck"), 300); return; }
    tone(500 + events[0].moved.length * 30, .04, "triangle", .035);
    after(events);
  }
  function peekPicture() {
    const p = play;
    if (!p?.extra.peek) return;
    clearTimeout(p.peekTimer);
    p.board.classList.add("is-peek");
    p.peekTimer = setTimeout(() => { if (play === p) p.board.classList.remove("is-peek"); }, 2000);
  }

  // ---- after a move: paint, and the end ----
  function flash(cells, className) {
    const p = play;
    if (!className || calm()) return;
    for (const i of cells) {
      const b = p.cells[i];
      if (!b) continue;
      b.classList.remove(className);
      void b.offsetWidth;
      b.classList.add(className);
    }
  }
  function after(events) {
    const p = play;
    paint();
    for (const e of events) {
      if (e.type === "bloom") { flash(e.cells, "is-bloom"); [784, 988].forEach((f, k) => tone(f, .07, "triangle", .04, k * .07)); }
      if (e.type === "unit") { flash(e.cells, "is-unit"); [988, 1175].forEach((f, k) => tone(f, .06, "triangle", .035, k * .06)); }
    }
    if (events.some(e => e.type === "win")) { p.phase = "won"; paint(); setTimeout(() => { if (play === p) win(); }, p.state.room === "slide" ? 900 : 600); }
    else if (events.some(e => e.type === "lose")) { p.phase = "lost"; paint(); setTimeout(() => { if (play === p) lose(); }, 600); }
  }
  function useHint() {
    const p = play;
    if (!p || p.phase !== "play") return;
    const st = p.state;
    const events = K.hint(st);
    if (!events.length) { say("ข้อนี้ไม่มีคำใบ้เพิ่มแล้ว"); return; }
    const h = events[0];
    if (st.room === "sudoku") { p.extra.sel = -1; p.extra.brush = -1; }
    [659, 880, 1175].forEach((f, k) => tone(f, .07, "sine", .04, k * .05));
    const left = K.HINTS - st.hints;
    const tip = st.room === "lights" ? "💡 แตะโคมที่เรืองแสงให้แล้ว" : st.room === "pipes" ? "💡 หมุนท่อให้ถูกทาง 1 ชิ้น" : st.room === "sudoku" ? "💡 ใส่ขนมให้ 1 ช่อง" : st.room === "math" ? `💡 ขนมชิ้นนี้มีค่าเท่ากับ ${h.value}` : "💡 เลื่อนให้ 1 ครั้งตามทางที่สั้นที่สุด";
    say(`${tip} (ดาวลด 1 · เหลือคำใบ้ ${left} ครั้ง)`, 3200);
    after(events);
    const cell = st.room === "slide" ? null : h.cell;
    if (cell != null) flash([cell], "is-hinted");
    if (st.room === "lights") flash(h.cells, "is-flip");
  }

  // ---- How to play: four pages a room, each with a small board that
  // shows a move being made (a finger taps, the board answers), on a loop.
  const GUIDE_SEEN_KEY = "superPupaBrainGuide";
  const guideSeen = () => { try { return JSON.parse(localStorage.getItem(GUIDE_SEEN_KEY) || "[]"); } catch { return []; } };
  const markGuide = (id) => { try { const seen = guideSeen(); if (!seen.includes(id)) localStorage.setItem(GUIDE_SEEN_KEY, JSON.stringify([...seen, id])); } catch { /* private mode */ } };
  // steps: [[wait ms, do], ...], played in turn and again from the top
  function sequence(steps) {
    let timer = 0, k = 0, alive = true;
    const next = () => {
      if (!alive) return;
      const [ms, fn] = steps[k];
      timer = setTimeout(() => { if (!alive) return; fn(); k = (k + 1) % steps.length; next(); }, ms);
    };
    next();
    return () => { alive = false; clearTimeout(timer); };
  }
  function finger(stage) {
    const f = el("span", "brain-finger", "👆");
    stage.append(f);
    return {
      at(target) {
        const s = stage.getBoundingClientRect(), r = target.getBoundingClientRect();
        f.style.left = `${r.left - s.left + r.width / 2}px`;
        f.style.top = `${r.top - s.top + r.height / 2}px`;
        f.classList.add("is-on");
      },
      tap() { f.classList.remove("is-tap"); void f.offsetWidth; f.classList.add("is-tap"); },
      hide() { f.classList.remove("is-on"); }
    };
  }
  const restart = (node, className) => { node.classList.remove(className); void node.offsetWidth; node.classList.add(className); };
  function caption(stage, text = "") { const c = el("p", "brain-demo-cap", text); stage.append(c); return c; }
  // small boards, drawn with the play's own pieces
  function miniLamps(n, lit) {
    const board = el("div", "brain-board is-lights brain-mini");
    board.style.setProperty("--n", n);
    const cells = lit.map(v => {
      const c = el("span", `brain-lamp${v ? " is-on" : ""}`);
      c.append(img("assets/brain-lamp-off.webp", "brain-lamp-off"), img("assets/brain-lamp-on.webp", "brain-lamp-on"));
      board.append(c);
      return c;
    });
    const flipAt = (i) => { for (const j of K.neighbours(n, i)) { cells[j].classList.toggle("is-on"); restart(cells[j], "is-flip"); } };
    return { board, cells, flipAt };
  }
  function miniPipes(cols, rows, tiles) {
    const board = el("div", `brain-board is-pipes brain-mini is-${cols}x${rows}`);
    board.style.setProperty("--n", cols);
    board.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
    const spin = tiles.map(() => 0);
    const cells = tiles.map(t => {
      const c = el("span", `brain-pipe${t.kind === "well" ? " is-well" : t.kind === "pot" ? " is-pot" : ""}`);
      const turn = el("span", "brain-pipe-turn");
      turn.append(pipeSvg(t.mask));
      c.append(turn);
      if (t.kind === "well") c.append(img("assets/brain-well.webp", "brain-pipe-pic"));
      if (t.kind === "pot") c.append(img("assets/brain-sprout.webp", "brain-pipe-pic brain-sprout"), img("assets/brain-flower.webp", "brain-pipe-pic brain-flower"));
      board.append(c);
      return c;
    });
    return {
      board, cells,
      turnAt(i) { spin[i]++; cells[i].firstChild.style.transform = `rotate(${spin[i] * 90}deg)`; },
      wet(list) { cells.forEach((c, i) => { const was = c.classList.contains("is-wet"); c.classList.toggle("is-wet", list.includes(i)); if (!was && list.includes(i) && c.classList.contains("is-pot")) restart(c, "is-bloom"); }); },
      reset() { board.classList.add("is-still"); spin.fill(0); for (const c of cells) c.firstChild.style.transform = ""; void board.offsetWidth; board.classList.remove("is-still"); }
    };
  }
  // a 4 x 4 of sweets (-1 for a blank) with its boxes drawn
  const DEMO_SWEETS = [0, 1, 3, 2];   // cupcake, donut, cookie, macaron
  const DEMO_GRID = [0, 1, 2, 3, 2, 3, 0, 1, 1, 0, 3, 2, 3, 2, 1, 0];
  function miniSudoku(grid) {
    const board = el("div", "brain-board is-sudoku is-four brain-mini");
    board.style.setProperty("--n", 4);
    const cells = grid.map((v, i) => {
      const c = el("span", "brain-cell is-given");
      if (i % 4 === 1) c.classList.add("is-box-right");
      if (Math.floor(i / 4) === 1) c.classList.add("is-box-bottom");
      if (v >= 0) c.append(sweetImg(DEMO_SWEETS[v]));
      else c.classList.remove("is-given");
      board.append(c);
      return c;
    });
    const put = (i, v) => { cells[i].querySelector("img")?.remove(); if (v >= 0) cells[i].append(sweetImg(DEMO_SWEETS[v])); };
    const mark = (list) => cells.forEach((c, i) => c.classList.toggle("is-mark", list.includes(i)));
    return { board, cells, put, mark };
  }
  const rowOf = (r) => [0, 1, 2, 3].map(c => r * 4 + c), colOf = (c) => [0, 1, 2, 3].map(r => r * 4 + c), boxOf = (R, C) => [0, 1].flatMap(r => [0, 1].map(c => (R * 2 + r) * 4 + C * 2 + c));
  // a sum, as in the play (sweets 0 cupcake = 3, 1 donut = 5)
  const DEMO_Q = { sweets: [0, 1], values: [3, 5] };
  const sumLine = (tokens, result, shown) => {
    const row = el("div", "brain-math-line");
    row.append(tokensRow(tokens, DEMO_Q, shown), el("span", "brain-eq", "="), el("b", `brain-result${result === "?" ? " brain-typed is-empty" : ""}`, String(result)));
    return row;
  };
  const toks = (...p) => p.map(x => typeof x === "number" ? { s: x } : { op: x });
  function miniSlide(board) {
    const box = el("div", "brain-board is-slide brain-mini is-numbered");
    box.style.setProperty("--n", 3);
    const pic = "assets/brain-pic-study.webp";
    const tiles = [];
    for (let piece = 0; piece < 8; piece++) {
      const t = el("span", "brain-tile");
      t.style.backgroundImage = `url("${pic}")`;
      t.style.backgroundSize = "300% 300%";
      t.style.backgroundPosition = `${(piece % 3) * 50}% ${Math.floor(piece / 3) * 50}%`;
      t.append(el("b", "brain-tile-num", String(piece + 1)));
      box.append(t);
      tiles[piece] = t;
    }
    const peek = img(pic, "brain-peek");
    box.append(peek);
    const show = (b) => { b.forEach((piece, at) => { if (tiles[piece]) { tiles[piece].style.left = `${(at % 3) * 100 / 3}%`; tiles[piece].style.top = `${Math.floor(at / 3) * 100 / 3}%`; } }); box.classList.toggle("is-done", b.every((v, i) => v === i)); };
    show(board);
    return { box, tiles, show };
  }
  function mockChips(list) {
    const row = el("div", "brain-demo-chips");
    for (const [className, text] of list) row.append(el("span", `brain-chip ${className}`, text));
    return row;
  }
  function mockTool(icon, label, left) {
    const t = el("span", "brain-tool brain-demo-tool");
    t.append(el("span", "brain-tool-icon", icon), el("small", null, label));
    if (left != null) t.append(el("b", "brain-hint-left", String(left)));
    return t;
  }
  // the last page of every room: stars and hints
  const starsPage = (byMoves) => ({
    title: "⭐ ดาวและคำใบ้",
    text: byMoves
      ? `แถบบนบอกจำนวนครั้งที่ทำไปแล้ว 👆 และเป้าหมาย ทำไม่เกินเป้าได้ ★★★ เกินไม่มากได้ ★★ ทุกด่านรู้จำนวนครั้งที่น้อยที่สุด ติดตรงไหนกด 💡 คำใบ้ เกมจะทำให้ 1 ตา (ด่านละ ${K.HINTS} ครั้ง ใช้แล้วดาวลด 1 ดวง) และกด ↺ เริ่มใหม่ได้ตลอด`
      : `ไม่ผิดเลยได้ ★★★ ผิด 1 ครั้งได้ ★★ ผิด 2 ครั้งได้ ★ ผิดครบ ${K.HEARTS} ครั้ง (❤️ หมด) ถือว่าแพ้ แต่กดเล่นต่อด้วย 💎 ${CONTINUE_GEMS} ได้ ติดตรงไหนกด 💡 คำใบ้ (ด่านละ ${K.HINTS} ครั้ง ใช้แล้วดาวลด 1 ดวง)`,
    demo(stage) {
      stage.append(mockChips(byMoves ? [["brain-moves", "👆 6"], ["brain-goal", "★★★ ≤ 7"]] : [["brain-hearts", "❤️❤️🤍"]]));
      const tools = el("div", "brain-demo-tools");
      const hint = mockTool("💡", "คำใบ้", K.HINTS);
      tools.append(hint, mockTool("↺", "เริ่มใหม่"));
      stage.append(tools, el("p", "brain-demo-stars", "★★★"));
      return sequence([[900, () => restart(hint, "is-glow")], [1400, () => hint.classList.remove("is-glow")]]);
    }
  });
  const GUIDE = {
    lights: [
      { title: "แตะโคม 1 ครั้ง", text: "โคมที่แตะ และโคมที่ติดกันทั้ง 4 ทิศ (บน ล่าง ซ้าย ขวา) จะสลับกัน ดวงที่ดับจะติด ดวงที่ติดจะดับ",
        demo(stage) {
          const m = miniLamps(3, [1, 0, 1, 0, 0, 0, 1, 0, 1]);
          stage.append(m.board);
          const f = finger(stage), cap = caption(stage, "โคมดับเป็นรูปกากบาท…");
          return sequence([[900, () => f.at(m.cells[4])], [500, () => { f.tap(); m.flipAt(4); cap.textContent = "แตะตรงกลาง ติดครบทุกดวง! ✨"; }], [1700, () => f.hide()], [600, () => { m.flipAt(4); cap.textContent = "โคมดับเป็นรูปกากบาท…"; }]]);
        } },
      { title: "เป้าหมาย: โคมติดครบทุกดวง", text: "โคมที่ขอบมีเพื่อนน้อยกว่า: แตะมุมสลับ 3 ดวง แตะขอบสลับ 4 ดวง ตรงกลางสลับ 5 ดวง ทำให้ทุกดวงติดสว่างก็ผ่านด่าน",
        demo(stage) {
          const m = miniLamps(3, [0, 0, 1, 0, 1, 1, 1, 1, 1]);
          stage.append(m.board);
          const f = finger(stage), cap = caption(stage, "มุมซ้ายบนดับ 3 ดวง");
          return sequence([[900, () => f.at(m.cells[0])], [500, () => { f.tap(); m.flipAt(0); cap.textContent = "แตะมุม สลับแค่ 3 ดวง ✨"; }], [1700, () => f.hide()], [600, () => { m.flipAt(0); cap.textContent = "มุมซ้ายบนดับ 3 ดวง"; }]]);
        } },
      { title: "เคล็ดลับ", text: "แตะโคมเดิม 2 ครั้งเท่ากับไม่ได้แตะ และลำดับการแตะไม่สำคัญ วิธีไล่แถว: แตะโคมที่อยู่ใต้โคมที่ยังดับ แถวบนจะติดครบทีละแถว แล้วค่อยแก้แถวล่างสุด",
        demo(stage) {
          const m = miniLamps(3, [1, 1, 1, 1, 1, 1, 1, 1, 1]);
          stage.append(m.board);
          const f = finger(stage), cap = caption(stage, "แตะครั้งที่ 1…");
          return sequence([[800, () => f.at(m.cells[4])], [450, () => { f.tap(); m.flipAt(4); }], [900, () => { cap.textContent = "แตะซ้ำที่เดิม…"; }], [500, () => { f.tap(); m.flipAt(4); cap.textContent = "กลับเป็นเหมือนเดิม = ไม่ได้แตะ"; }], [1700, () => { f.hide(); cap.textContent = "แตะครั้งที่ 1…"; }]]);
        } },
      starsPage(true)
    ],
    pipes: [
      { title: "แตะเพื่อหมุนท่อ", text: "แตะท่อ 1 ครั้ง ท่อหมุนตามเข็มนาฬิกา 90° ปลายท่อต้องต่อกันพอดีทั้งสองฝั่ง น้ำจึงไหลผ่าน (ท่อเปลี่ยนเป็นสีฟ้า)",
        demo(stage) {
          const m = miniPipes(3, 1, [{ mask: 2, kind: "well" }, { mask: 5 }, { mask: 8, kind: "pot" }]);
          stage.append(m.board);
          m.wet([0]);
          const f = finger(stage), cap = caption(stage, "ท่อตรงกลางยังหันผิดทาง");
          return sequence([[900, () => f.at(m.cells[1])], [450, () => { f.tap(); m.turnAt(1); }], [300, () => { m.wet([0, 1, 2]); cap.textContent = "หมุนแล้วต่อกันพอดี น้ำไหลถึงดอกไม้ 🌸"; }], [1800, () => f.hide()], [500, () => { m.reset(); m.wet([0]); cap.textContent = "ท่อตรงกลางยังหันผิดทาง"; }]]);
        } },
      { title: "รดน้ำให้ครบทุกกระถาง", text: "น้ำเริ่มจากบ่อ 💧 แยกไปได้หลายทาง กระถางที่น้ำถึงจะบาน ต้องให้กระถางทุกใบบานจึงผ่านด่าน กระถางหมุนได้ บ่อน้ำหมุนไม่ได้",
        demo(stage) {
          const m = miniPipes(2, 2, [{ mask: 6, kind: "well" }, { mask: 4, kind: "pot" }, { mask: 9 }, { mask: 8, kind: "pot" }]);
          stage.append(m.board);
          m.wet([0, 2]);
          const f = finger(stage), cap = caption(stage, "กระถางยังไม่ได้น้ำ 2 ใบ");
          return sequence([[900, () => f.at(m.cells[1])], [450, () => { f.tap(); m.turnAt(1); }], [300, () => { m.wet([0, 1, 2]); cap.textContent = "บานแล้ว 1 ใบ เหลืออีก 1"; }], [900, () => f.at(m.cells[2])], [450, () => { f.tap(); m.turnAt(2); }], [300, () => { m.wet([0, 1, 2, 3]); cap.textContent = "รดน้ำครบทุกกระถาง! ✨"; }], [1700, () => f.hide()], [500, () => { m.reset(); m.wet([0, 2]); cap.textContent = "กระถางยังไม่ได้น้ำ 2 ใบ"; }]]);
        } },
      { title: "รู้จักท่อแต่ละแบบ", text: "ท่อตรงหมุน 2 ครั้งก็กลับที่เดิม ท่อโค้งและท่อสามทางหมุนได้ 4 แบบ เคล็ดลับ: ท่อไม่เคยหันออกนอกกระดาน ดูท่อที่ขอบและมุมก่อน แล้วต่อจากบ่อน้ำออกไป",
        demo(stage) {
          const row = el("div", "brain-demo-pieces");
          for (const [mask, kind, name] of [[5, null, "ท่อตรง"], [3, null, "ท่อโค้ง"], [7, null, "ท่อสามทาง"], [4, "pot", "กระถาง"], [2, "well", "บ่อน้ำ"]]) {
            const m = miniPipes(1, 1, [{ mask, kind }]);
            const cell = el("span", "brain-demo-piece");
            cell.append(m.board, el("small", null, name));
            row.append(cell);
            cell.m = m;
          }
          stage.append(row);
          const bends = [...row.children].slice(0, 3);
          return sequence([[1100, () => bends.forEach(c => c.m.turnAt(0))]]);
        } },
      starsPage(true)
    ],
    sudoku: [
      { title: "กติกา: ห้ามซ้ำ", text: "ทุกแถว ทุกคอลัมน์ และทุกกรอบ (เส้นหนา) ต้องมีขนมครบทุกอย่าง อย่างละ 1 ชิ้น ห้ามซ้ำกัน กระดาน 4×4 มีขนม 4 อย่าง กระดาน 6×6 มี 6 อย่าง",
        demo(stage) {
          const m = miniSudoku(DEMO_GRID);
          stage.append(m.board);
          const cap = caption(stage);
          return sequence([[300, () => { m.mark(rowOf(0)); cap.textContent = "แถว: ขนมครบ 4 อย่าง ไม่ซ้ำ"; }], [1600, () => { m.mark(colOf(1)); cap.textContent = "คอลัมน์: ขนมครบ ไม่ซ้ำ"; }], [1600, () => { m.mark(boxOf(1, 1)); cap.textContent = "กรอบ: ขนมครบ ไม่ซ้ำ"; }], [1600, () => { m.mark([]); cap.textContent = ""; }]]);
        } },
      { title: "วิธีใส่ขนม", text: "แตะช่องว่าง 1 ครั้ง (ช่องจะเป็นสีชมพู) แล้วแตะขนมที่แถบด้านล่าง หรือแตะขนมก่อน แล้วแตะช่องว่างได้หลายช่องติดกัน ตัวเลข ×2 บอกว่าขนมนั้นเหลือต้องใส่อีกกี่ชิ้น",
        demo(stage) {
          const grid = DEMO_GRID.slice();
          grid[6] = -1; grid[9] = -1; grid[15] = -1;
          const m = miniSudoku(grid);
          const palette = el("div", "brain-palette brain-demo-palette");
          const picks = DEMO_SWEETS.map(k => { const b = el("span", "brain-pick"); b.append(sweetImg(k)); palette.append(b); return b; });
          stage.append(m.board, palette);
          const f = finger(stage);
          return sequence([[900, () => f.at(m.cells[6])], [450, () => { f.tap(); m.cells[6].classList.add("is-sel"); }], [800, () => f.at(picks[0])], [450, () => { f.tap(); m.cells[6].classList.remove("is-sel"); m.put(6, 0); }], [1700, () => f.hide()], [500, () => m.put(6, -1)]]);
        } },
      { title: "เคล็ดลับ: หาช่องที่มีทางเดียว", text: "มองหาแถว คอลัมน์ หรือกรอบที่ขาดขนมอยู่ชิ้นเดียว หรือขนมที่วางได้ที่เดียว ไม่ต้องเดา ทุกช่องหาเหตุผลได้เสมอ ใส่ผิดจะเสีย ❤️ และขนมไม่ถูกวาง",
        demo(stage) {
          const grid = DEMO_GRID.slice();
          for (const i of [1, 4, 6, 13]) grid[i] = -1;
          const m = miniSudoku(grid);
          stage.append(m.board);
          const cap = caption(stage, "");
          return sequence([[800, () => { m.mark(rowOf(3)); cap.textContent = "แถวล่างขาดแค่มาการอง…"; }], [1300, () => { m.put(13, 2); restart(m.cells[13], "is-unit"); cap.textContent = "ใส่ได้ทางเดียว ✨"; }], [1600, () => { m.mark([]); m.put(13, -1); cap.textContent = ""; }]]);
        } },
      starsPage(false)
    ],
    math: [
      { title: "ขนมแทนตัวเลข", text: "ขนมอย่างเดียวกันมีค่าเท่ากันทุกบรรทัด เริ่มจากบรรทัดแรก: คัพเค้ก 2 ชิ้นรวมกันได้ 6 แสดงว่าคัพเค้ก 1 ชิ้น = 3",
        demo(stage) {
          const card = el("div", "brain-math-card brain-demo-card");
          stage.append(card);
          const cap = caption(stage);
          const draw = (shown) => card.replaceChildren(sumLine(toks(0, "+", 0), 6, shown));
          return sequence([[200, () => { draw([]); cap.textContent = "🧁 + 🧁 = 6 …"; }], [1500, () => { draw([0]); cap.textContent = "ดังนั้น 🧁 = 3 ✨"; }], [2000, () => {}]]);
        } },
      { title: "ไล่หาทีละบรรทัด", text: "แต่ละบรรทัดมีขนมใหม่แค่ 1 อย่าง ใช้ค่าที่รู้แล้วหาค่าที่เหลือ: 3 + โดนัท = 8 ดังนั้นโดนัท = 5",
        demo(stage) {
          const card = el("div", "brain-math-card brain-demo-card");
          stage.append(card);
          const cap = caption(stage);
          const draw = (shown) => card.replaceChildren(sumLine(toks(0, "+", 0), 6, [0]), sumLine(toks(0, "+", 1), 8, shown));
          return sequence([[200, () => { draw([0]); cap.textContent = "รู้แล้วว่า 🧁 = 3 · 3 + 🍩 = 8 …"; }], [1600, () => { draw([0, 1]); cap.textContent = "ดังนั้น 🍩 = 5 ✨"; }], [2000, () => {}]]);
        } },
      { title: "คูณก่อน แล้วค่อยบวกลบ", text: "เครื่องหมาย × ต้องคิดก่อนเสมอ แล้วจึงบวกลบจากซ้ายไปขวา พิมพ์คำตอบด้วยปุ่มตัวเลข แล้วกด ✓ ด่านละ 3 ข้อ ตอบผิดเสีย ❤️",
        demo(stage) {
          const card = el("div", "brain-math-card brain-demo-card");
          stage.append(card);
          const cap = caption(stage);
          const draw = (answer) => card.replaceChildren(sumLine(toks(1, "+", 0, "×", 1), answer, [0, 1]));
          return sequence([[200, () => { draw("?"); cap.textContent = "🍩 + 🧁 × 🍩 = ?"; }], [1400, () => { cap.textContent = "คูณก่อน: 3 × 5 = 15"; }], [1500, () => { cap.textContent = "แล้วบวก: 5 + 15 = 20"; }], [1300, () => { draw(20); cap.textContent = "พิมพ์ 20 แล้วกด ✓ ถูกต้อง! ✨"; }], [1900, () => {}]]);
        } },
      starsPage(false)
    ],
    slide: [
      { title: "แตะชิ้นข้างช่องว่าง", text: "แตะชิ้นภาพที่อยู่ติดกับช่องว่าง ชิ้นนั้นจะเลื่อนเข้าไปแทน เรียงทุกชิ้นกลับที่เดิมจนภาพครบก็ผ่านด่าน",
        demo(stage) {
          const m = miniSlide([0, 1, 2, 3, 4, 5, 6, 8, 7]);
          stage.append(m.box);
          const f = finger(stage), cap = caption(stage, "ชิ้นที่ 8 อยู่ผิดที่");
          return sequence([[900, () => f.at(m.tiles[7])], [450, () => { f.tap(); m.show([0, 1, 2, 3, 4, 5, 6, 7, 8]); cap.textContent = "เลื่อนเข้าที่ ภาพครบ! ✨"; }], [1900, () => f.hide()], [500, () => { m.show([0, 1, 2, 3, 4, 5, 6, 8, 7]); cap.textContent = "ชิ้นที่ 8 อยู่ผิดที่"; }]]);
        } },
      { title: "เลื่อนทีละหลายชิ้น", text: "แตะชิ้นที่อยู่แถวหรือคอลัมน์เดียวกับช่องว่าง แม้อยู่ไกล ชิ้นที่อยู่ระหว่างทางจะเลื่อนไปพร้อมกัน (นับตามจำนวนชิ้นที่เลื่อน)",
        demo(stage) {
          const m = miniSlide([0, 1, 2, 3, 4, 5, 8, 6, 7]);
          stage.append(m.box);
          const f = finger(stage), cap = caption(stage, "ช่องว่างอยู่ซ้ายล่าง");
          return sequence([[900, () => f.at(m.tiles[7])], [450, () => { f.tap(); m.show([0, 1, 2, 3, 4, 5, 6, 7, 8]); cap.textContent = "แตะชิ้นไกล เลื่อนไปพร้อมกัน 2 ชิ้น ✨"; }], [1900, () => f.hide()], [500, () => { m.show([0, 1, 2, 3, 4, 5, 8, 6, 7]); cap.textContent = "ช่องว่างอยู่ซ้ายล่าง"; }]]);
        } },
      { title: "ตัวช่วยดูภาพ", text: "กด 👁 ดูภาพเฉลย 2 วินาที กด 🔢 เปิดตัวเลขบนชิ้น (1 ถึง 8 นับจากซ้ายบน) เคล็ดลับ: เรียงแถวบนให้เสร็จก่อน แล้วค่อยทำแถวถัดไป ระดับยากมากเป็นภาพ 4×4",
        demo(stage) {
          const m = miniSlide([4, 0, 2, 3, 8, 1, 6, 7, 5]);
          m.box.classList.remove("is-numbered");
          const tools = el("div", "brain-demo-tools");
          const eye = mockTool("👁", "ดูภาพ"), nums = mockTool("🔢", "ตัวเลข");
          tools.append(eye, nums);
          stage.append(m.box, tools);
          const f = finger(stage);
          return sequence([[900, () => f.at(eye)], [450, () => { f.tap(); m.box.classList.add("is-peek"); }], [1600, () => m.box.classList.remove("is-peek")], [700, () => f.at(nums)], [450, () => { f.tap(); m.box.classList.add("is-numbered"); nums.classList.add("is-on"); }], [1800, () => { f.hide(); m.box.classList.remove("is-numbered"); nums.classList.remove("is-on"); }]]);
        } },
      starsPage(true)
    ]
  };
  const guideLayer = el("div", "brain-guide");
  guideLayer.hidden = true;
  frame.append(guideLayer);
  let guide = null;   // { id, page, stop, done }
  function showGuide(id, done) {
    if (!GUIDE[id]) return;
    guide?.stop?.();
    guide = { id, page: 0, stop: null, done };
    markGuide(id);
    guideLayer.hidden = false;
    drawGuide();
    tone(659, .06, "triangle", .04); tone(880, .07, "triangle", .04, .06);
  }
  function closeGuide() {
    if (!guide) return;
    guide.stop?.();
    const done = guide.done;
    guide = null;
    guideLayer.hidden = true;
    guideLayer.replaceChildren();
    done?.();
    (play?.hintButton || body.querySelector("button"))?.focus?.();
  }
  function turnPage(step) {
    if (!guide) return;
    const pages = GUIDE[guide.id];
    const to = guide.page + step;
    if (to >= pages.length) { closeGuide(); return; }
    if (to < 0) return;
    guide.page = to;
    drawGuide();
    tone(step > 0 ? 784 : 587, .04, "sine", .03);
  }
  function drawGuide() {
    const g = guide, R = roomOf(g.id), pages = GUIDE[g.id], page = pages[g.page];
    g.stop?.();
    const box = el("div", "brain-box brain-guide-box");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", `วิธีเล่น ${R.name}`);
    const top = el("div", "brain-guide-top");
    const tabs = el("div", "brain-guide-tabs");
    for (const Q of K.ROOMS) {
      const t = button(`brain-guide-tab${Q.id === g.id ? " is-on" : ""}`, null, () => { if (guide && Q.id !== guide.id) { guide.stop?.(); guide.id = Q.id; guide.page = 0; markGuide(Q.id); drawGuide(); } }, `วิธีเล่น ${Q.name}`);
      t.append(img(`assets/brain-room-${Q.id}.webp`, "brain-guide-tab-pic"));
      tabs.append(t);
    }
    top.append(tabs, button("icon-button brain-guide-close", "✕", () => closeGuide(), "ปิดวิธีเล่น"));
    const stage = el("div", "brain-demo");
    const dots = el("div", "brain-guide-dots");
    pages.forEach((_, k) => dots.append(el("i", k === g.page ? "is-on" : "")));
    const nav = el("div", "title-actions brain-guide-nav");
    const prev = button("secondary-button", "◀ ก่อนหน้า", () => turnPage(-1));
    prev.disabled = g.page === 0;
    const last = g.page === pages.length - 1;
    nav.append(prev, button("primary-button", last ? (play?.level ? "เริ่มเล่น ▶" : "เข้าใจแล้ว ✓") : "ถัดไป ▶", () => turnPage(1)));
    box.append(top, el("p", "brain-guide-room", `📖 วิธีเล่น · ${R.icon} ${R.name} · ${g.page + 1}/${pages.length}`), stage, el("h3", null, page.title), el("p", "brain-guide-text", page.text), dots, nav);
    guideLayer.replaceChildren(box);
    g.stop = page.demo(stage);
    nav.lastChild.focus();
  }

  // ---- Covers ----
  function cover(box) {
    const p = play;
    p.cover?.remove();
    const wrap = el("div", "brain-cover");
    wrap.append(box);
    p.view.append(wrap);
    p.cover = wrap;
    box.querySelector("button")?.focus();
  }
  function detailOf(st) {
    if (st.room === "lights") return `แตะ ${st.moves} ครั้ง (น้อยที่สุด ${st.par})`;
    if (st.room === "pipes") return `หมุน ${st.moves} ครั้ง (น้อยที่สุด ${st.par})`;
    if (st.room === "slide") return `เลื่อน ${st.moves} ครั้ง (น้อยที่สุด ${st.par})`;
    return st.mistakes ? `ผิด ${st.mistakes} ครั้ง` : "ไม่ผิดเลยสักครั้ง!";
  }
  function win() {
    const p = play;
    if (!p || p.phase === "over") return;
    p.phase = "over";
    const st = p.state, id = st.room, n = p.level.num, r = rec(id), before = r[n] || 0;
    const got = K.starsFor(st);
    const reward = K.rewardFor(p.level, !before, got, before);
    r[n] = Math.max(before, got);
    const toCards = pay(reward);
    store();
    showCoins();
    paint();
    const parts = [`● ${fmt(reward.coins)}`];
    if (reward.gems) parts.push(`💎 ${reward.gems}`);
    if (toCards && reward.dust) parts.push(`✧ ${reward.dust}`);
    if (toCards && reward.ore) parts.push(`⛏ ${reward.ore}`);
    const box = el("div", "brain-box brain-win");
    if (id === "slide") box.append(img(`assets/brain-pic-${st.picture}.webp`, "brain-win-pic"));
    else box.append(img("assets/brain-pupa.webp", "brain-result-pupa"));
    box.append(el("h3", null, `ไขปริศนาด่าน ${n} สำเร็จ!`), el("p", "brain-result-stars", starLine(got)),
      el("p", null, `${detailOf(st)}${st.hints ? ` · ใช้คำใบ้ ${st.hints} ครั้ง` : ""}`), el("p", "brain-reward", `ได้รับ ${parts.join(" · ")}`));
    const goals = K.goalsFor(st);
    if (got < 3) box.append(el("p", "brain-tip", st.hints ? "ไม่ใช้คำใบ้เพื่อลุ้น ★★★" : goals ? `ไม่เกิน ${goals.three} ครั้งเพื่อได้ ★★★` : "ไม่ผิดเลยเพื่อได้ ★★★"));
    const actions = el("div", "title-actions");
    if (n < K.LEVELS) actions.append(button("primary-button", `ด่าน ${n + 1} ▶`, () => start(id, n + 1)));
    actions.append(button(n < K.LEVELS ? "secondary-button" : "primary-button", "เล่นอีกครั้ง", () => start(id, n)), button("secondary-button", "เลือกด่าน", () => showRoom(id)));
    box.append(actions);
    cover(box);
    [523, 659, 784, 1047].forEach((f, i) => tone(f, .14, "triangle", .05, i * .1));
    announce(`ผ่านด่าน ${n} ได้ ${got} ดาว`);
  }
  function lose() {
    const p = play;
    if (!p || p.phase === "over") return;
    p.phase = "over";
    const st = p.state, id = st.room, n = p.level.num;
    [330, 262, 196].forEach((f, i) => tone(f, .12, "sawtooth", .035, i * .1));
    announce("หัวใจหมดแล้ว");
    const box = el("div", "brain-box brain-lose");
    box.append(img("assets/brain-pupa.webp", "brain-result-pupa is-sad"), el("h3", null, "โอ๊ะ หัวใจหมดแล้ว!"), el("p", null, id === "math" ? `ทำได้ถึงข้อ ${st.q + 1}/${st.questions.length}` : `เหลือ ${st.grid.filter(v => v < 0).length} ช่อง`));
    const actions = el("div", "title-actions");
    if (p.continued < 2) {
      const cont = button("primary-button", `เล่นต่อ 💎 ${CONTINUE_GEMS}`, () => carryOn(), `เล่นต่อ ใช้เพชร ${CONTINUE_GEMS} ได้หัวใจคืน 1 ดวง`);
      cont.disabled = (save().gems || 0) < CONTINUE_GEMS;
      actions.append(cont);
      box.append(el("p", "brain-tip", "เล่นต่อ: ได้หัวใจคืน 1 ดวง ทำต่อจากเดิม"));
    }
    actions.append(button(p.continued >= 2 ? "primary-button" : "secondary-button", "เริ่มใหม่", () => start(id, n)), button("secondary-button", "เลือกด่าน", () => showRoom(id)));
    box.append(actions);
    cover(box);
  }
  function carryOn() {
    const p = play;
    if (!p || (save().gems || 0) < CONTINUE_GEMS) return;
    save().gems -= CONTINUE_GEMS;
    store();
    showCoins();
    p.continued++;
    p.state.hearts = 1;
    p.state.over = p.state.lost = false;
    p.phase = "play";
    p.cover?.remove();
    p.cover = null;
    paint();
    say("❤️ ได้หัวใจคืนแล้ว สู้ต่อ!");
    tone(784, .08, "triangle", .05); tone(1047, .1, "triangle", .05, .08);
  }

  // `run` is read by the browser tests to play
  window.PupaBrain = {
    open, close: goHome, key, start, showRoom, showHall, guide: showGuide, closeGuide, get isOpen() { return isShown; },
    get guideOpen() { return guide ? { room: guide.id, page: guide.page, pages: GUIDE[guide.id].length } : null; },
    get run() { return play && play.level ? { room: play.state.room, phase: play.phase, level: play.level.num, state: play.state, cover: Boolean(play.cover) } : null; }
  };
  // Test link: ?brain opens the hall (?brain=slide a room).
  const asked = new URLSearchParams(location.search);
  if (asked.has("brain")) setTimeout(() => open(asked.get("brain")), 400);
})();
