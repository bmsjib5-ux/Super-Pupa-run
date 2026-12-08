// งูน้อยตะลุยสวน (the snake): the screens. The rules live in snake-engine.js;
// game.js lends the save, sounds and coins through window.PupaGame and keeps
// its own keys quiet while this is open.
//
// save.snake = { best: { board: score }, stars: { board: stars },
// eaten: all fruit eaten, skin: the look picked (this device's) }.
(() => {
  "use strict";
  const S = window.PupaSnakeEngine;
  const screen = document.querySelector("#snakeScreen");
  if (!S || !screen) return;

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
  const KEYS = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right", W: "up", S: "down", A: "left", D: "right" };
  const FRUIT_COLOUR = { cherry: "#ff3b5c", strawberry: "#ff5f7a", grape: "#a35cff", bonus: "#ffd23a" };

  // ---- The art (painted with Higgsfield): the snake's head and its
  // portrait, the fruit, the helpers, each board's walls and scene ----
  const ART = {};
  const ART_NAMES = ["head", "cherry", "strawberry", "grape", "star", "shield", "ghost", "slow", "scissors", ...S.MAPS.map(m => `wall-${m.id}`)];
  const ready = (img) => Boolean(img && img.complete && img.naturalWidth > 0);
  function loadArt() {
    for (const name of ART_NAMES) {
      if (ART[name]) continue;
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        if (name === "head") tintHeads();
        if (play && name === `wall-${play.id}`) fit();
      };
      img.src = `assets/snake-${name}.webp`;
      ART[name] = img;
    }
  }
  // the head in each look: pink as painted, the others re-hued, twelve hues
  // for the rainbow, grey once it crashes
  const HEADS = {};
  function tinted(img, colour, mode) {
    const c = document.createElement("canvas");
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = mode;
    g.fillStyle = colour;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = "destination-in";
    g.drawImage(img, 0, 0);
    return c;
  }
  function tintHeads() {
    const img = ART.head;
    HEADS.pink = img;
    HEADS.mint = tinted(img, "#1fd69c", "hue");
    HEADS.gold = tinted(img, "#ffb31f", "hue");
    HEADS.grey = tinted(img, "#808080", "saturation");
    HEADS.rainbow = Array.from({ length: 12 }, (_, i) => tinted(img, `hsl(${i * 30}, 90%, 60%)`, "hue"));
  }
  function headFor(skin, time, dead) {
    if (!HEADS.pink) return null;
    if (dead) return HEADS.grey;
    if (skin.rainbow) return HEADS.rainbow[Math.floor(time * 4) % 12];
    return HEADS[skin.id] || HEADS.pink;
  }
  const ITEM_ART = { cherry: "cherry", strawberry: "strawberry", grape: "grape", bonus: "star", shield: "shield", ghost: "ghost", slow: "slow", scissors: "scissors" };
  const sceneOf = (id) => `url("assets/snake-bg-${id}.webp")`;

  // ---- The save ----
  function progress() {
    const s = save();
    const raw = s.snake && typeof s.snake === "object" ? s.snake : {};
    const best = {}, stars = {};
    for (const m of S.MAPS) {
      const b = Math.max(0, Math.floor(Number(raw.best?.[m.id]) || 0)), st = Math.min(3, Math.max(0, Math.floor(Number(raw.stars?.[m.id]) || 0)));
      if (b) best[m.id] = b;
      if (st) stars[m.id] = st;
    }
    const skin = S.SKINS.some(k => k.id === raw.skin) ? raw.skin : "pink";
    s.snake = { best, stars, eaten: Math.max(0, Math.floor(Number(raw.eaten) || 0)), skin };
    return s.snake;
  }
  const rec = () => save().snake;
  const totalStars = () => Object.values(rec().stars).reduce((a, b) => a + b, 0);
  const skinOf = () => { const open = S.skinsFor(totalStars()); return S.SKINS.find(k => k.id === rec().skin && open.includes(k.id)) || S.SKINS[0]; };
  // coins and gems; star dust and ore go to the card battles once their save exists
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
  const frame = el("div", "shop-card snake-card");
  const head = el("header", "shop-head");
  const title = el("h2", null, "งูน้อยตะลุยสวน");
  title.id = "snakeTitle";
  const wallet = el("div", "shop-wallet");
  wallet.innerHTML = "<i>●</i> <b></b> <span class=\"gem\">💎</span> <b class=\"gems\"></b>";
  const homeButton = button("icon-button snake-home", "🏠", () => goHome(), "กลับหน้าเลือกโหมด");
  head.append(homeButton, title, wallet);
  const body = el("div", "snake-body");
  frame.append(head, body);
  screen.append(frame);
  function showCoins() {
    wallet.querySelector("b").textContent = fmt(save().coins);
    wallet.querySelector(".gems").textContent = fmt(save().gems || 0);
    wallet.setAttribute("aria-label", `เหรียญ ${fmt(save().coins)} เพชร ${fmt(save().gems || 0)}`);
  }

  let isShown = false;
  let play = null;   // the game on the board, if any
  let raf = 0;

  function open() {
    if (!game()) return;
    progress();
    loadArt();
    isShown = true;
    screen.hidden = false;
    game().setSnakeOpen?.(true);
    showLobby();
    tone(587, .07, "triangle", .04); tone(880, .08, "triangle", .04, .07);
    homeButton.focus();
  }
  function goHome() {
    stopPlay();
    isShown = false;
    screen.hidden = true;
    game().setSnakeOpen?.(false);
    game().showModes?.();
  }
  function key(event) {
    const k = event.key;
    if (play && KEYS[k]) { event.preventDefault(); steer(KEYS[k]); return; }
    if (k === "Escape") {
      event.preventDefault();
      if (!play) goHome();
      else if (play.phase === "run" || play.phase === "ready") pause(true);
      else showLobby();
      return;
    }
    if (!play || document.activeElement?.tagName === "BUTTON") return;
    if (k === " " || k === "Enter" || k === "p" || k === "P") {
      event.preventDefault();
      if (play.phase === "ready") begin();
      else if (play.phase === "run") pause(true);
      else if (play.phase === "paused") pause(false);
    }
  }

  // ---- Choosing a board ----
  // a little picture of a board's layout
  function preview(map, size) {
    const B = S.board(map.id), T = map.theme, c = document.createElement("canvas");
    const cell = Math.max(2, Math.floor(size / B.w)), dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = B.w * cell * dpr; c.height = B.h * cell * dpr;
    c.style.width = `${B.w * cell}px`; c.style.height = `${B.h * cell}px`;
    const g = c.getContext("2d");
    g.scale(dpr, dpr);
    for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) {
      const i = y * B.w + x;
      g.fillStyle = B.water[i] ? T.water : B.block[i] ? T.wall : (x + y) % 2 ? T.b : T.a;
      g.fillRect(x * cell, y * cell, cell, cell);
      if (B.portal[i] >= 0) { g.fillStyle = B.pairs.find(p => p.cells.includes(i)).label === "A" ? "#ff7ab8" : "#29b6f6"; g.beginPath(); g.arc((x + .5) * cell, (y + .5) * cell, cell * .45, 0, Math.PI * 2); g.fill(); }
    }
    const [sx, sy] = B.start;
    g.fillStyle = "#ff4f9a";
    g.fillRect((sx - 2) * cell, sy * cell + cell * .2, cell * 3, cell * .6);
    return c;
  }
  function showLobby() {
    stopPlay();
    showCoins();
    screen.style.setProperty("--snake-scene", sceneOf("garden"));
    const r = rec(), all = totalStars(), open = S.skinsFor(all);
    const intro = el("section", "snake-intro");
    const pic = el("img", "snake-intro-pic");
    pic.src = "assets/snake-hero.webp";
    pic.alt = "";
    const words = el("div", "snake-intro-words");
    words.append(el("b", null, "พาน้องงูเก็บผลไม้ให้ตัวยาวที่สุด"),
      el("span", null, "ปัดนิ้วบนกระดาน แตะปุ่มลูกศร หรือกดลูกศร/WASD เพื่อเลี้ยว ห้ามชนกำแพง น้ำ หรือหางตัวเอง ยิ่งกินยิ่งเร็ว · 🍒 1 แต้ม 🍓 2 🍇 3 🌟 5 (อยู่ไม่นาน) · ของช่วย: 🛡️ หลบให้ 1 ครั้ง 👻 ทะลุตัวเอง 🐢 ช้าลง ✂️ ตัดหาง"));
    intro.append(pic, words);
    const sum = el("p", "snake-sum", `★ ${all}/${S.MAPS.length * 3} · ผลไม้ที่กินทั้งหมด ${fmt(r.eaten)}`);
    const maps = el("div", "snake-maps");
    for (const m of S.MAPS) {
      const isOpen = S.isOpen(m.id, r.stars), got = r.stars[m.id] || 0;
      const card = button(`snake-map${isOpen ? "" : " is-locked"}${got ? " is-done" : ""}`, null, () => start(m.id),
        `${m.name} ${isOpen ? `ได้ ${got} ดาว สูงสุด ${r.best[m.id] || 0} แต้ม` : "ล็อกอยู่ ต้องได้ดาวด่านก่อนหน้าก่อน"}${m.wrap ? " ทะลุขอบได้" : ""}`);
      card.disabled = !isOpen;
      card.style.setProperty("--bg", sceneOf(m.id));
      const shot = el("span", "snake-map-pic");
      shot.append(preview(m, 120));
      if (!isOpen) shot.append(el("i", "snake-map-lock", "🔒"));
      const info = el("span", "snake-map-info");
      info.append(el("b", null, `${m.icon} ${m.name}`), el("small", "snake-map-stars", starLine(got)),
        el("small", null, isOpen ? `สูงสุด ${fmt(r.best[m.id] || 0)} แต้ม${m.wrap ? " · ทะลุขอบได้" : ""}` : "ได้ ★ ด่านก่อนหน้าเพื่อปลดล็อก"),
        el("small", "snake-map-goal", `★ ${m.stars[0]} · ★★ ${m.stars[1]} · ★★★ ${m.stars[2]}`));
      card.append(shot, info);
      maps.append(card);
    }
    // the looks
    const skins = el("section", "snake-skins");
    skins.append(el("h3", null, "ลายน้องงู"));
    const row = el("div", "snake-skin-row");
    for (const k of S.SKINS) {
      const have = open.includes(k.id), picked = skinOf().id === k.id;
      const b = button(`snake-skin${picked ? " is-picked" : ""}${have ? "" : " is-locked"}`, null, () => { rec().skin = k.id; store(); showLobby(); tone(784, .06, "triangle", .04); },
        `${k.name}${have ? (picked ? " ใช้อยู่" : "") : ` ปลดล็อกเมื่อได้ ${k.need} ดาว`}`);
      b.disabled = !have;
      const dot = el("span", "snake-skin-dot");
      dot.style.background = k.rainbow ? "conic-gradient(#ff7ab8, #ffd23a, #7dffb0, #7fd8ff, #c98bff, #ff7ab8)" : `linear-gradient(135deg, ${k.colors[0]}, ${k.colors[1]})`;
      b.append(dot, el("b", null, k.name), el("small", null, have ? (picked ? "ใช้อยู่" : "เลือก") : `🔒 ★ ${k.need}`));
      row.append(b);
    }
    skins.append(row);
    body.replaceChildren(intro, sum, maps, skins);
  }

  // ---- Playing ----
  let W = 1, H = 1, dpr = 1, cs = 10, ox = 0, oy = 0;
  const boardCanvas = document.createElement("canvas");
  function start(mapId) {
    if (!S.isOpen(mapId, rec().stars)) return;
    stopPlay();
    const map = S.MAP_BY_ID[mapId];
    screen.style.setProperty("--snake-scene", sceneOf(mapId));
    const view = el("section", "snake-play");
    const bar = el("div", "snake-bar");
    const back = button("icon-button snake-back", "◀", () => showLobby(), "กลับไปเลือกด่าน");
    const name = el("b", "snake-name", `${map.icon} ${map.name}`);
    const score = el("span", "snake-chip snake-score");
    const best = el("span", "snake-chip snake-best");
    const length = el("span", "snake-chip snake-length");
    const powers = el("span", "snake-powers");
    const pauseButton = button("icon-button snake-pause", "⏸", () => pause(play?.phase !== "paused"), "หยุดชั่วคราว");
    bar.append(back, name, score, best, length, powers, pauseButton);
    const stage = el("div", "snake-stage");
    const canvas = el("canvas", "snake-canvas");
    canvas.setAttribute("aria-label", `กระดาน${map.name} ปัดนิ้วหรือกดลูกศรเพื่อเลี้ยว`);
    canvas.tabIndex = 0;
    const hint = el("p", "snake-hint");
    hint.setAttribute("aria-live", "polite");
    stage.append(canvas, hint);
    const pad = el("div", "snake-pad");
    for (const [dir, glyph, label] of [["up", "▲", "ขึ้น"], ["left", "◀", "ซ้าย"], ["right", "▶", "ขวา"], ["down", "▼", "ลง"]]) {
      const b = el("button", `snake-pad-key is-${dir}`, glyph);
      b.type = "button";
      b.setAttribute("aria-label", label);
      b.addEventListener("pointerdown", (e) => { e.preventDefault(); steer(dir); });
      b.addEventListener("click", (e) => { if (e.detail === 0) steer(dir); });
      pad.append(b);
    }
    view.append(bar, stage, pad);
    body.replaceChildren(view);
    const st = S.create(mapId, (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
    play = { id: mapId, st, prev: st.snake.map(c => c.slice()), acc: 0, last: 0, phase: "ready", view, stage, canvas, ctx: canvas.getContext("2d"),
      score, best, length, powers, hint, bits: [], words: [], shake: 0, deadAt: 0, cover: null, hintTimer: 0, swipe: null };
    setHint("แตะกระดาน ปัดนิ้ว หรือกดลูกศรเพื่อออกตัว");
    hint.classList.add("is-ready");
    paintBar();
    hookSwipe(canvas);
    fit();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
    tone(523, .08, "triangle", .05); tone(784, .1, "triangle", .05, .08);
    announce(`${map.name} · ได้ ${map.stars[0]} แต้มเพื่อรับ 1 ดาว`);
  }
  function stopPlay() {
    cancelAnimationFrame(raf);
    if (play) { clearTimeout(play.hintTimer); play.cover?.remove(); }
    play = null;
  }
  function begin() {
    const p = play;
    if (!p || p.phase !== "ready") return;
    p.phase = "run";
    p.acc = 0;
    p.hint.classList.remove("is-ready");
    setHint("");
  }
  function steer(dir) {
    const p = play;
    if (!p) return;
    if (p.phase === "ready") { begin(); S.turn(p.st, dir); return; }
    if (p.phase === "run") S.turn(p.st, dir);
  }
  function hookSwipe(canvas) {
    canvas.addEventListener("pointerdown", (e) => {
      if (!play) return;
      canvas.setPointerCapture?.(e.pointerId);
      play.swipe = { x: e.clientX, y: e.clientY, moved: false };
    });
    canvas.addEventListener("pointermove", (e) => {
      const sw = play?.swipe;
      if (!sw) return;
      const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
      if (Math.hypot(dx, dy) < 22) return;
      steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
      sw.x = e.clientX; sw.y = e.clientY; sw.moved = true;
    });
    const up = () => { if (play?.swipe && !play.swipe.moved && play.phase === "ready") begin(); if (play) play.swipe = null; };
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", () => { if (play) play.swipe = null; });
  }
  function setHint(text, ms = 0) {
    const p = play;
    if (!p) return;
    clearTimeout(p.hintTimer);
    p.hint.textContent = text;
    p.hint.hidden = !text;
    if (ms) p.hintTimer = setTimeout(() => { if (play === p && p.phase === "run") { p.hint.textContent = ""; p.hint.hidden = true; } }, ms);
  }
  function paintBar() {
    const p = play, st = p.st;
    p.score.textContent = `แต้ม ${fmt(st.score)}`;
    p.best.textContent = `สูงสุด ${fmt(Math.max(st.score, rec().best[p.id] || 0))}`;
    p.length.textContent = `🐍 ${st.snake.length}`;
    const secs = (t) => Math.max(1, Math.ceil(t * S.interval(st) / 1000));
    const chips = [];
    if (st.shield) chips.push("🛡️");
    if (st.ghost > 0) chips.push(`👻${secs(st.ghost)}`);
    if (st.slow > 0) chips.push(`🐢${secs(st.slow)}`);
    p.powers.textContent = chips.join(" ");
  }
  function pause(on) {
    const p = play;
    if (!p || p.phase === "dead" || p.phase === "over") return;
    if (on && (p.phase === "run" || p.phase === "ready")) {
      p.resumeTo = p.phase;
      p.phase = "paused";
      const box = el("div", "snake-cover");
      const card = el("div", "snake-box");
      card.append(el("h3", null, "⏸ หยุดชั่วคราว"), el("p", null, `${S.MAP_BY_ID[p.id].name} · แต้ม ${fmt(p.st.score)} · ยาว ${p.st.snake.length}`));
      const actions = el("div", "title-actions");
      actions.append(button("primary-button", "▶ เล่นต่อ", () => pause(false)), button("secondary-button", "เริ่มใหม่", () => start(p.id)), button("secondary-button", "เลือกด่าน", () => showLobby()));
      card.append(actions);
      box.append(card);
      p.view.append(box);
      p.cover = box;
      actions.querySelector("button").focus();
    } else if (!on && p.phase === "paused") {
      p.cover?.remove();
      p.cover = null;
      p.phase = p.resumeTo || "run";
      p.last = 0;
      p.canvas.focus();
    }
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden && play?.phase === "run") pause(true); });
  new ResizeObserver(() => { if (play) fit(); }).observe(screen);

  // ---- The ticks ----
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const p = play;
    if (!p) return;
    const dt = p.last ? Math.min(250, now - p.last) : 0;
    p.last = now;
    if (p.phase === "run") {
      p.acc += dt;
      let guard = 0;
      while (p.phase === "run" && p.acc >= S.interval(p.st) && guard++ < 5) {
        p.acc -= S.interval(p.st);
        p.prev = p.st.snake.map(c => c.slice());
        happen(S.step(p.st), now);
      }
    }
    if (p.phase === "dead" && now - p.deadAt > 900) results();
    if (play === p) draw(now);
  }
  function happen(events, now) {
    const p = play, st = p.st;
    for (const e of events) {
      if (e.type === "eat") {
        burst(e.x, e.y, FRUIT_COLOUR[e.fruit], 9);
        p.words.push({ x: e.x, y: e.y, text: `+${e.points}`, t: now });
        tone(620 + e.points * 90, .06, "triangle", .045); tone(930 + e.points * 90, .07, "triangle", .035, .05);
      } else if (e.type === "bonus") {
        burst(e.x, e.y, FRUIT_COLOUR.bonus, 16);
        p.words.push({ x: e.x, y: e.y, text: `+${e.points}`, t: now, gold: true });
        [784, 988, 1175, 1568].forEach((n, i) => tone(n, .07, "triangle", .04, i * .05));
      } else if (e.type === "power") {
        const pw = S.POWER_BY_ID[e.kind];
        burst(e.x, e.y, "#7fd8ff", 12);
        setHint(`${pw.emoji} ${pw.name}: ${pw.text}`, 2200);
        announce(`${pw.name} ${pw.text}`);
        [523, 784, 1047].forEach((n, i) => tone(n, .08, "sine", .04, i * .06));
      } else if (e.type === "shield") {
        setHint("🛡️ โล่ช่วยหลบไว้!", 1600);
        tone(330, .08, "square", .03); tone(660, .1, "triangle", .04, .07);
      } else if (e.type === "portal") {
        tone(1320, .05, "sine", .03); tone(880, .06, "sine", .03, .04);
      } else if (e.type === "die") {
        p.phase = "dead";
        p.deadAt = now;
        p.shake = now;
        p.prev = st.snake.map(c => c.slice());
        [392, 330, 262, 196].forEach((n, i) => tone(n, .12, "sawtooth", .035, i * .09));
        announce(`ชน${e.cause === "self" ? "หางตัวเอง" : e.cause === "water" ? "น้ำ" : "กำแพง"} ได้ ${st.score} แต้ม`);
      } else if (e.type === "full") {
        p.phase = "dead";
        p.deadAt = now;
        [523, 659, 784, 1047, 1319].forEach((n, i) => tone(n, .12, "triangle", .05, i * .08));
      }
    }
    paintBar();
  }
  function burst(x, y, colour, n) {
    if (calm()) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = .6 + Math.random() * 1.6;
      play.bits.push({ x: x + .5, y: y + .5, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .6, t: performance.now(), colour });
    }
  }

  // ---- The end ----
  function results() {
    const p = play, st = p.st, id = p.id, map = S.MAP_BY_ID[id], r = rec();
    p.phase = "over";
    const before = r.stars[id] || 0, got = S.starsFor(id, st.score), oldBest = r.best[id] || 0;
    const starsBefore = totalStars(), skinsBefore = S.skinsFor(starsBefore);
    const nextMap = S.MAPS[S.MAPS.findIndex(m => m.id === id) + 1], nextWasOpen = nextMap ? S.isOpen(nextMap.id, r.stars) : true;
    r.best[id] = Math.max(oldBest, st.score);
    r.stars[id] = Math.max(before, got);
    r.eaten += st.eaten;
    const reward = S.rewardFor(id, st.score, got, before);
    const toCards = pay(reward);
    store();
    showCoins();
    const newSkins = S.skinsFor(totalStars()).filter(k => !skinsBefore.includes(k));
    const parts = [`● ${fmt(reward.coins)}`];
    if (reward.gems) parts.push(`💎 ${reward.gems}`);
    if (toCards && reward.dust) parts.push(`✧ ${reward.dust}`);
    if (toCards && reward.ore) parts.push(`⛏ ${reward.ore}`);
    const box = el("div", "snake-cover");
    const card = el("div", "snake-box snake-result");
    const portrait = el("img", `snake-result-pic${got ? " is-happy" : ""}`);
    portrait.src = "assets/snake-hero.webp";
    portrait.alt = "";
    card.append(st.won ? el("span", "snake-medal", "🏆") : portrait, el("h3", null, st.won ? "เต็มกระดาน! สุดยอด!" : "จบเกม"),
      el("p", "snake-result-stars", starLine(got)), el("p", "snake-result-score", `${fmt(st.score)} แต้ม`),
      el("p", null, `ผลไม้ ${st.eaten} ลูก · ยาว ${st.snake.length} ช่อง · ${map.icon} ${map.name}`));
    const tags = el("div", "snake-tags");
    if (st.score > oldBest && oldBest > 0) tags.append(el("span", "snake-tag is-record", "สถิติใหม่!"));
    if (got > before) tags.append(el("span", "snake-tag is-star", `ดาวใหม่ ${starLine(got)}`));
    if (tags.childElementCount) card.append(tags);
    card.append(el("p", "snake-reward", `ได้รับ ${parts.join(" · ")}`));
    if (got < 3) card.append(el("p", "snake-tip", `ทำให้ได้ ${map.stars[got]} แต้มเพื่อรับ ${starLine(got + 1)}`));
    if (nextMap && !nextWasOpen && S.isOpen(nextMap.id, r.stars)) card.append(el("p", "snake-unlock", `🔓 ปลดล็อกด่าน ${nextMap.icon} ${nextMap.name} แล้ว!`));
    for (const k of newSkins) card.append(el("p", "snake-unlock", `🎨 ได้ลายใหม่: ${S.SKINS.find(s => s.id === k).name}`));
    const actions = el("div", "title-actions");
    actions.append(button("primary-button", "เล่นอีกครั้ง", () => start(id)));
    if (nextMap && S.isOpen(nextMap.id, r.stars)) actions.append(button("secondary-button", `${nextMap.icon} ด่านถัดไป ▶`, () => start(nextMap.id)));
    actions.append(button("secondary-button", "เลือกด่าน", () => showLobby()));
    card.append(actions);
    box.append(card);
    p.view.append(box);
    p.cover = box;
    if (got > before || st.won) [523, 659, 784, 1047].forEach((n, i) => tone(n, .14, "triangle", .05, i * .1));
    announce(`จบเกม ได้ ${st.score} แต้ม ${got} ดาว`);
    actions.querySelector("button").focus();
  }

  // ---- Drawing ----
  function fit() {
    const p = play;
    if (!p) return;
    const b = p.stage.getBoundingClientRect();
    W = Math.max(1, b.width); H = Math.max(1, b.height);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    p.canvas.width = Math.round(W * dpr); p.canvas.height = Math.round(H * dpr);
    const B = S.board(p.id);
    cs = Math.max(6, Math.floor(Math.min(W / B.w, H / B.h)));
    ox = Math.floor((W - cs * B.w) / 2); oy = Math.floor((H - cs * B.h) / 2);
    paintBoard();
  }
  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  // the board itself, drawn once a size: grass, walls, water
  function paintBoard() {
    const p = play, B = S.board(p.id), T = S.MAP_BY_ID[p.id].theme;
    boardCanvas.width = Math.round(cs * B.w * dpr); boardCanvas.height = Math.round(cs * B.h * dpr);
    const g = boardCanvas.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const hash = (i) => ((i * 2654435761) >>> 0) / 4294967296;
    for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) {
      const i = y * B.w + x, px = x * cs, py = y * cs;
      if (B.water[i]) {
        g.fillStyle = T.water; g.fillRect(px, py, cs, cs);
        g.strokeStyle = "rgba(255,255,255,.28)"; g.lineWidth = Math.max(1, cs * .06);
        g.beginPath(); g.arc(px + cs * .35, py + cs * (.35 + hash(i) * .3), cs * .16, .2 * Math.PI, .8 * Math.PI); g.stroke();
        continue;
      }
      g.fillStyle = (x + y) % 2 ? T.b : T.a;
      g.fillRect(px, py, cs, cs);
      if (!B.block[i] && hash(i) < .07) {
        // a little flower (or a star at night)
        const fx = px + cs * (.25 + hash(i + 7) * .5), fy = py + cs * (.25 + hash(i + 3) * .5);
        if (T.night) { g.fillStyle = "rgba(255,255,255,.55)"; g.beginPath(); g.arc(fx, fy, Math.max(1, cs * .05), 0, Math.PI * 2); g.fill(); }
        else {
          g.fillStyle = ["#ffffff", "#ffd1e8", "#fff3a6"][Math.floor(hash(i + 11) * 3)];
          for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5; g.beginPath(); g.arc(fx + Math.cos(a) * cs * .07, fy + Math.sin(a) * cs * .07, cs * .05, 0, Math.PI * 2); g.fill(); }
          g.fillStyle = "#ffb020"; g.beginPath(); g.arc(fx, fy, cs * .04, 0, Math.PI * 2); g.fill();
        }
      }
    }
    const wall = ART[`wall-${p.id}`];
    for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) {
      const i = y * B.w + x;
      if (!B.block[i] || B.water[i]) continue;
      const px = x * cs, py = y * cs, pad = Math.max(1, cs * .05);
      if (ready(wall)) { g.drawImage(wall, px - cs * .04, py - cs * .1, cs * 1.08, cs * 1.08); continue; }
      const grad = g.createLinearGradient(0, py, 0, py + cs);
      grad.addColorStop(0, T.top); grad.addColorStop(.45, T.wall); grad.addColorStop(1, T.edge);
      g.fillStyle = grad;
      roundRect(g, px + pad, py + pad, cs - pad * 2, cs - pad * 2, cs * .22);
      g.fill();
      g.fillStyle = "rgba(255,255,255,.22)";
      roundRect(g, px + cs * .16, py + cs * .12, cs * .68, cs * .16, cs * .08);
      g.fill();
      if (T.dots) { g.fillStyle = "rgba(255,255,255,.9)"; for (const [a, b, r] of [[.3, .42, .09], [.66, .36, .07], [.52, .66, .08]]) { g.beginPath(); g.arc(px + a * cs, py + b * cs, r * cs, 0, Math.PI * 2); g.fill(); } }
    }
  }
  // a thing on the board: its painting, or the emoji until that has loaded
  function item(g, kind, ch, x, y, size) {
    const img = ART[ITEM_ART[kind]];
    if (ready(img)) g.drawImage(img, x - size / 2, y - size / 2, size, size);
    else emoji(g, ch, x, y, size * .9);
  }
  function emoji(g, ch, x, y, size) {
    g.font = `${Math.round(size)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", system-ui, sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = "#000";
    g.fillText(ch, x, y + size * .06);
  }
  function heart(g, x, y, r, colour) {
    g.fillStyle = colour;
    g.beginPath();
    g.moveTo(x, y + r * .9);
    g.bezierCurveTo(x - r * 1.3, y + r * .1, x - r * .7, y - r * .9, x, y - r * .25);
    g.bezierCurveTo(x + r * .7, y - r * .9, x + r * 1.3, y + r * .1, x, y + r * .9);
    g.fill();
  }
  const mix = (a, b, t) => {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const c = (s) => Math.round(((pa >> s) & 255) + (((pb >> s) & 255) - ((pa >> s) & 255)) * t);
    return `rgb(${c(16)},${c(8)},${c(0)})`;
  };
  function draw(now) {
    const p = play, st = p.st, g = p.ctx, B = S.board(p.id);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const since = now - p.shake;
    if (p.shake && since < 320 && !calm()) { const a = cs * .18 * (1 - since / 320); g.translate((Math.random() - .5) * a, (Math.random() - .5) * a); }
    // the board, lifted off the scene in a rounded frame
    const bw = cs * B.w, bh = cs * B.h, rad = Math.min(cs * .6, 18);
    g.save();
    roundRect(g, ox, oy, bw, bh, rad);
    g.shadowColor = "rgba(0,0,0,.45)"; g.shadowBlur = 22; g.shadowOffsetY = 8;
    g.fillStyle = "#000"; g.fill();
    g.shadowColor = "transparent";
    g.clip();
    g.drawImage(boardCanvas, ox, oy, bw, bh);
    g.restore();
    g.lineWidth = Math.max(2, cs * .08); g.strokeStyle = "rgba(255,255,255,.55)";
    roundRect(g, ox, oy, bw, bh, rad); g.stroke();
    const cx = (x) => ox + (x + .5) * cs, cy = (y) => oy + (y + .5) * cs;
    const time = now / 1000;
    // portals
    for (const pair of B.pairs) {
      const colour = pair.label === "A" ? "255,122,184" : "41,182,246";
      for (const i of pair.cells) {
        const x = cx(i % B.w), y = cy(Math.floor(i / B.w));
        g.fillStyle = `rgba(${colour},.25)`; g.beginPath(); g.arc(x, y, cs * .48, 0, Math.PI * 2); g.fill();
        g.lineWidth = Math.max(1.5, cs * .08);
        for (let k = 0; k < 3; k++) {
          g.strokeStyle = `rgba(${colour},${.95 - k * .25})`;
          const a = time * (2.4 + k) * (k % 2 ? -1 : 1);
          g.beginPath(); g.arc(x, y, cs * (.4 - k * .11), a, a + Math.PI * 1.3); g.stroke();
        }
      }
    }
    // things to pick up
    const bob = calm() ? 1 : 1 + .07 * Math.sin(time * 5);
    if (st.food) item(g, st.food.kind, S.FRUITS.find(f => f.id === st.food.kind).emoji, cx(st.food.x), cy(st.food.y), cs * .9 * bob);
    for (const [thing, ch, life, glow] of [[st.bonus, S.BONUS.emoji, S.BONUS.life, "255,210,58"], [st.power, st.power && S.POWER_BY_ID[st.power.kind].emoji, 55, "127,216,255"]]) {
      if (!thing) continue;
      const x = cx(thing.x), y = cy(thing.y), left = Math.max(0, (thing.until - st.tick) / life);
      g.fillStyle = `rgba(${glow},.3)`; g.beginPath(); g.arc(x, y, cs * .5, 0, Math.PI * 2); g.fill();
      g.strokeStyle = `rgba(${glow},.95)`; g.lineWidth = Math.max(1.5, cs * .08);
      g.beginPath(); g.arc(x, y, cs * .46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); g.stroke();
      if (left > .25 || Math.floor(time * 6) % 2) item(g, thing === st.bonus ? "bonus" : thing.kind, ch, x, y, cs * .8 * bob);
    }
    drawSnake(g, now, cx, cy);
    // sparkles and points
    for (const b of p.bits) {
      const t = (now - b.t) / 600;
      if (t >= 1) continue;
      g.globalAlpha = 1 - t;
      g.fillStyle = b.colour;
      g.beginPath(); g.arc(ox + (b.x + b.vx * t) * cs, oy + (b.y + b.vy * t + t * t * .8) * cs, cs * .1 * (1 - t * .5), 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    p.bits = p.bits.filter(b => now - b.t < 600);
    for (const w of p.words) {
      const t = (now - w.t) / 900;
      if (t >= 1) continue;
      g.globalAlpha = 1 - t;
      g.font = `900 ${Math.round(cs * .62)}px system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
      g.lineWidth = Math.max(2, cs * .1); g.strokeStyle = "rgba(60,20,60,.8)"; g.fillStyle = w.gold ? "#ffd23a" : "#fff";
      const x = cx(w.x), y = cy(w.y) - t * cs * 1.2;
      g.strokeText(w.text, x, y); g.fillText(w.text, x, y);
    }
    g.globalAlpha = 1;
    p.words = p.words.filter(w => now - w.t < 900);
  }
  function drawSnake(g, now, cx, cy) {
    const p = play, st = p.st, skin = skinOf(), dead = !st.alive && !st.won;
    // between ticks each part slides from where it was (not across an edge or a portal)
    const t = p.phase === "run" ? Math.min(1, p.acc / S.interval(st)) : 1;
    const pts = st.snake.map((c, i) => {
      const was = p.prev[i] || c;
      if (Math.abs(was[0] - c[0]) + Math.abs(was[1] - c[1]) !== 1) return c;
      return [was[0] + (c[0] - was[0]) * t, was[1] + (c[1] - was[1]) * t];
    });
    const n = pts.length, time = now / 1000;
    const colour = (i) => {
      if (dead) return mix("#b8b0c8", "#7a7090", i / Math.max(1, n - 1));
      if (skin.rainbow) return `hsl(${(i * 24 + time * 90) % 360} 85% 66%)`;
      return mix(skin.colors[0], skin.colors[1], i / Math.max(1, n - 1));
    };
    const near = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) <= 1.01;
    g.save();
    if (st.ghost > 0 && !dead) g.globalAlpha = st.ghost < 12 && Math.floor(time * 8) % 2 ? .3 : .55;
    g.lineCap = "round"; g.lineJoin = "round";
    // the outline, then the body, tail first so the head sits on top
    for (const [width, outline] of [[cs * .86, true], [cs * .7, false]]) {
      g.lineWidth = width;
      for (let i = n - 1; i > 0; i--) {
        if (!near(pts[i], pts[i - 1])) continue;
        g.strokeStyle = outline ? "rgba(70,20,60,.35)" : colour(i);
        g.beginPath(); g.moveTo(cx(pts[i][0]), cy(pts[i][1])); g.lineTo(cx(pts[i - 1][0]), cy(pts[i - 1][1])); g.stroke();
      }
    }
    for (let i = n - 1; i > 0; i--) {
      g.fillStyle = colour(i);
      g.beginPath(); g.arc(cx(pts[i][0]), cy(pts[i][1]), cs * .35 * (i === n - 1 ? .8 : 1), 0, Math.PI * 2); g.fill();
      if (i % 2 === 0) { g.fillStyle = "rgba(255,255,255,.3)"; g.beginPath(); g.arc(cx(pts[i][0]) - cs * .1, cy(pts[i][1]) - cs * .1, cs * .1, 0, Math.PI * 2); g.fill(); }
      // little hearts down its back, like its portrait
      if (i % 3 === 1 && !dead) heart(g, cx(pts[i][0]) + cs * .06, cy(pts[i][1]) + cs * .05, cs * .13, skin.rainbow ? "rgba(255,255,255,.6)" : skin.id === "pink" ? "rgba(255,70,140,.75)" : "rgba(255,255,255,.55)");
    }
    // the head: eyes looking the way it goes, pink cheeks, a bow
    const [fx, fy] = S.DIRS[st.dir], sx = -fy, sy = fx;
    const hx = cx(pts[0][0]), hy = cy(pts[0][1]);
    const face = headFor(skin, time, dead);
    if (face) {
      // the painted head, a little forward, the tongue flicking out ahead
      if (!dead && st.alive && Math.floor(now / 1600) % 2 === 0 && now % 1600 < 220) {
        g.strokeStyle = "#ff3b5c"; g.lineWidth = Math.max(1.5, cs * .07);
        const tx = hx + fx * cs * .78, ty = hy + fy * cs * .78;
        g.beginPath(); g.moveTo(hx + fx * cs * .5, hy + fy * cs * .5); g.lineTo(tx, ty);
        g.lineTo(tx + (fx + sx) * cs * .1, ty + (fy + sy) * cs * .1); g.moveTo(tx, ty); g.lineTo(tx + (fx - sx) * cs * .1, ty + (fy - sy) * cs * .1); g.stroke();
      }
      const size = cs * 1.3, fxo = hx + fx * cs * .08, fyo = hy + fy * cs * .08;
      g.drawImage(face, fxo - size / 2, fyo - size / 2 - cs * .06, size, size);
      if (dead) emoji(g, "💫", fxo, fyo - cs * .55, cs * .5);
      if (st.shield && !dead) {
        g.strokeStyle = "rgba(127,216,255,.9)"; g.lineWidth = Math.max(1.5, cs * .07);
        g.beginPath(); g.arc(fxo, fyo, cs * (.72 + .04 * Math.sin(time * 6)), 0, Math.PI * 2); g.stroke();
      }
      g.restore();
      return;
    }
    g.fillStyle = "rgba(70,20,60,.35)"; g.beginPath(); g.arc(hx, hy, cs * .5, 0, Math.PI * 2); g.fill();
    g.fillStyle = colour(0); g.beginPath(); g.arc(hx, hy, cs * .45, 0, Math.PI * 2); g.fill();
    if (!dead && st.alive && Math.floor(now / 1600) % 2 === 0 && now % 1600 < 220) {
      g.strokeStyle = "#ff3b5c"; g.lineWidth = Math.max(1.5, cs * .07);
      const tx = hx + fx * cs * .55, ty = hy + fy * cs * .55;
      g.beginPath(); g.moveTo(hx + fx * cs * .4, hy + fy * cs * .4); g.lineTo(tx, ty);
      g.lineTo(tx + (fx + sx) * cs * .1, ty + (fy + sy) * cs * .1); g.moveTo(tx, ty); g.lineTo(tx + (fx - sx) * cs * .1, ty + (fy - sy) * cs * .1); g.stroke();
    }
    for (const side of [1, -1]) {
      const ex = hx + fx * cs * .12 + sx * side * cs * .18, ey = hy + fy * cs * .12 + sy * side * cs * .18;
      if (dead) {
        g.strokeStyle = "#3a2040"; g.lineWidth = Math.max(1.5, cs * .06);
        const r = cs * .08;
        g.beginPath(); g.moveTo(ex - r, ey - r); g.lineTo(ex + r, ey + r); g.moveTo(ex + r, ey - r); g.lineTo(ex - r, ey + r); g.stroke();
        continue;
      }
      g.fillStyle = "#fff"; g.beginPath(); g.arc(ex, ey, cs * .13, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#2a1636"; g.beginPath(); g.arc(ex + fx * cs * .04, ey + fy * cs * .04, cs * .075, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#fff"; g.beginPath(); g.arc(ex + fx * cs * .06 - sx * cs * .02, ey + fy * cs * .06 - sy * cs * .02, cs * .025, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(255,110,160,.55)"; g.beginPath(); g.arc(hx - fx * cs * .08 + sx * side * cs * .3, hy - fy * cs * .08 + sy * side * cs * .3, cs * .07, 0, Math.PI * 2); g.fill();
    }
    emoji(g, "🎀", hx - fx * cs * .3 + sx * cs * .28, hy - fy * cs * .3 + sy * cs * .28, cs * .42);
    // the shield's bubble
    if (st.shield && !dead) {
      g.strokeStyle = "rgba(127,216,255,.9)"; g.lineWidth = Math.max(1.5, cs * .07);
      g.beginPath(); g.arc(hx, hy, cs * (.62 + .04 * Math.sin(time * 6)), 0, Math.PI * 2); g.stroke();
    }
    g.restore();
  }

  // `run` is read by the browser tests to play
  window.PupaSnake = {
    open, close: goHome, key, start, steer, get isOpen() { return isShown; },
    get run() { return play ? { phase: play.phase, map: play.id, state: play.st, cover: Boolean(play.cover) } : null; }
  };
  // Test link: ?snake opens straight into the garden.
  if (new URLSearchParams(location.search).has("snake")) setTimeout(() => open(), 400);
})();
