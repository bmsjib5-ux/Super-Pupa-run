// ร้านขนมของ Pupa (the sweet shop sort): the rules, with no page in them,
// so Node can test them too. Sweets sit in crates on the shelves, three to
// a layer, layers stacked one under another; only a crate's top layer can
// be picked, and the layer under it shows once it is empty. Customers come
// with orders, each for three of one sweet. A sweet picked goes to an open
// order that wants it, or else waits on the tray; when an order opens, the
// tray's sweets that it wants go to it. A sweet with nowhere to go (the
// tray full) ends the game. Some crates are chained until enough orders
// are served. Each customer waits only so long: one who runs out of
// patience walks out (a heart lost, three and the shop closes) and comes
// back later, their order joining the end of the line. Every level is dealt from its own seed, and its orders come
// from a way of playing it that never needs more tray than it has, so each
// can be done.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PupaBakeryEngine = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const LEVELS = 60;
  const SLOTS = 3;      // a layer holds three
  const NEED = 3;       // an order wants three
  const TRAY = 5;       // the waiting tray
  const HEARTS = 3;     // customers who may walk out before the shop closes
  const SWEETS = [
    { id: "cupcake", name: "คัพเค้ก", emoji: "🧁" },
    { id: "donut", name: "โดนัท", emoji: "🍩" },
    { id: "macaron", name: "มาการอง", emoji: "🟣" },
    { id: "cookie", name: "คุกกี้", emoji: "🍪" },
    { id: "croissant", name: "ครัวซองต์", emoji: "🥐" },
    { id: "pudding", name: "พุดดิ้ง", emoji: "🍮" },
    { id: "lollipop", name: "อมยิ้ม", emoji: "🍭" },
    { id: "candy", name: "ลูกอม", emoji: "🍬" },
    { id: "cake", name: "เค้กสตรอว์เบอร์รี", emoji: "🍰" },
    { id: "icecream", name: "ไอศกรีม", emoji: "🍦" },
    { id: "waffle", name: "วาฟเฟิล", emoji: "🧇" },
    { id: "dango", name: "ดังโงะ", emoji: "🍡" },
    { id: "chocolate", name: "ช็อกโกแลต", emoji: "🍫" },
    { id: "tart", name: "ทาร์ตเชอร์รี", emoji: "🥧" }
  ];
  const CUSTOMERS = ["bunny", "bear", "kitten", "duck"];

  // A small seeded random source.
  function random(seed) {
    let s = seed >>> 0 || 1;
    return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const shuffled = (list, rnd) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };

  // ---- A level ----
  // Four grades: easy (1–10), normal (11–25), hard (26–40) and very hard
  // (41–60). Up the grades come more sweets, crates and layers, more
  // chains, fewer orders open at once, less time; very hard hides the layer
  // under each top one, and its board is the one, of several dealt, that a
  // player who only looks at what shows loses most often.
  const TIERS = [null,
    { id: "easy", name: "ง่าย", icon: "🟢", from: 1, to: 10, time: 1, pace: 2.2 },
    { id: "normal", name: "ปกติ", icon: "🔵", from: 11, to: 25, time: .9, pace: 1.8 },
    { id: "hard", name: "ยาก", icon: "🟠", from: 26, to: 40, time: .8, pace: 1.5 },
    { id: "veryhard", name: "ยากมาก", icon: "🔴", from: 41, to: 60, time: .68, pace: 1.25 }];
  const tierOf = (n) => TIERS.findIndex(t => t && n >= t.from && n <= t.to);
  function levelOf(n) {
    const num = Math.max(1, Math.min(LEVELS, Math.floor(n) || 1));
    const tier = tierOf(num), T = TIERS[tier], f = (num - T.from) / (T.to - T.from);
    const lerp = (a, b) => Math.round(a + (b - a) * f);
    const kinds = [0, lerp(4, 6), lerp(6, 9), lerp(10, 12), lerp(12, 14)][tier];
    const crates = [0, lerp(5, 6), lerp(7, 9), lerp(10, 11), 12][tier];
    const depth = [0, lerp(1, 2), lerp(2, 3), lerp(3, 4), 4][tier];
    const open = tier >= 3 || (tier === 2 && num % 5 === 0) ? 2 : 3;
    const locks = [0, 0, 1, 2, 3][tier];
    // how much tray the way it is dealt from may use (less than the
    // player has early on, for room to spare)
    const room = [0, 3, 4, 5, 5][tier];
    // how many deals to choose the hardest from
    const pickHard = [0, 1, 1, 1, 10][tier];
    return { num, tier, kinds, crates, depth, open, locks, room, pickHard, hidePeek: tier === 4 };
  }
  // seconds for a level: a little for each sweet, more the deeper they lie,
  // less up the grades
  const timeFor = (level, items) => Math.round((20 + items * (1.7 + level.depth * .3)) * TIERS[level.tier].time);

  // ---- A board ----
  // crates: [{ layers: [[sweet or null] x3, ...] top first, lock: orders
  // served to unchain it (0 for none) }]
  const topOf = (crate) => crate.layers.findIndex(layer => layer.some(x => x != null));
  const isOpenCrate = (state, c) => state.crates[c].lock <= state.served;
  function clone(state) {
    return { ...state, crates: state.crates.map(c => ({ layers: c.layers.map(l => l.slice()), lock: c.lock })), orders: state.orders.map(o => o && { ...o }), queue: state.queue.slice(), tray: state.tray.slice() };
  }
  // what can be picked now: [crate, slot]
  function picks(state) {
    const out = [];
    state.crates.forEach((crate, c) => {
      if (!isOpenCrate(state, c)) return;
      const t = topOf(crate);
      if (t < 0) return;
      crate.layers[t].forEach((x, s) => { if (x != null) out.push([c, s]); });
    });
    return out;
  }
  const left = (state) => state.crates.reduce((a, c) => a + c.layers.reduce((b, l) => b + l.filter(x => x != null).length, 0), 0);

  // ---- Playing ----
  function create(level, dealt = deal(level)) {
    const state = {
      level: level.num, crates: dealt.crates.map(c => ({ layers: c.layers.map(l => l.slice()), lock: c.lock })),
      orders: [], queue: dealt.queue.slice(), total: dealt.queue.length, served: 0,
      tray: [], trayCap: TRAY, over: false, won: false, lost: false, time: dealt.time,
      patience: dealt.patience || 0, hearts: HEARTS, taps: 0
    };
    for (let i = 0; i < level.open; i++) state.orders.push(state.queue.length ? arrive(state, state.queue.shift(), i % CUSTOMERS.length) : null);
    return state;
  }
  // a customer comes in: a new order, or one who walked out coming back
  // with what they had already been given (`born`: picks made by then)
  const arrive = (state, next, who) => (typeof next === "object" ? { ...next, born: state.taps } : { kind: next, have: 0, who, born: state.taps });
  // after anything lands: full orders are served and the next customer
  // comes; the tray's sweets go to the orders that want them; chains fall
  function settle(state, events) {
    for (let again = true; again;) {
      again = false;
      state.orders.forEach((o, i) => {
        if (!o || o.have < NEED) return;
        state.served++;
        events.push({ type: "served", order: i, kind: o.kind, waited: state.taps - o.born });
        const who = (o.who + state.orders.length) % CUSTOMERS.length;
        state.orders[i] = state.queue.length ? arrive(state, state.queue.shift(), who) : null;
        if (state.orders[i]) events.push({ type: "customer", order: i, kind: state.orders[i].kind });
        again = true;
      });
      for (let t = 0; t < state.tray.length; t++) {
        const k = state.tray[t], i = state.orders.findIndex(o => o && o.kind === k && o.have < NEED);
        if (i < 0) continue;
        state.tray.splice(t, 1);
        state.orders[i].have++;
        events.push({ type: "fromTray", tray: t, order: i, kind: k });
        t--;
        again = true;
      }
    }
    state.crates.forEach((crate, c) => {
      if (crate.lock && crate.lock <= state.served) { events.push({ type: "unlock", crate: c }); crate.lock = 0; }
    });
    if (!state.orders.some(Boolean) && !state.queue.length && !state.tray.length && !left(state)) {
      state.over = state.won = true;
      events.push({ type: "win" });
    } else if (!picks(state).length) {
      // nothing left to pick (the rest chained up): stuck
      state.over = state.lost = true;
      events.push({ type: "stuck" });
    }
  }
  // Pick the sweet at a crate's slot. Returns what happened, for the screen.
  function tap(state, c, s) {
    const events = [];
    const crate = state.crates[c];
    if (state.over || !crate || !isOpenCrate(state, c)) return events;
    const t = topOf(crate);
    if (t < 0 || crate.layers[t][s] == null) return events;
    const k = crate.layers[t][s];
    const i = state.orders.findIndex(o => o && o.kind === k && o.have < NEED);
    if (i < 0 && state.tray.length >= state.trayCap) {
      // nowhere to go: the game is over (the sweet stays where it was)
      state.over = state.lost = true;
      events.push({ type: "lose", crate: c, slot: s, kind: k });
      return events;
    }
    crate.layers[t][s] = null;
    state.taps++;
    if (i >= 0) { state.orders[i].have++; events.push({ type: "order", crate: c, slot: s, order: i, kind: k }); }
    else { state.tray.push(k); events.push({ type: "tray", crate: c, slot: s, tray: state.tray.length - 1, kind: k }); }
    if (topOf(crate) !== t && topOf(crate) >= 0) events.push({ type: "reveal", crate: c });
    settle(state, events);
    return events;
  }

  // A customer out of patience walks out: a heart lost, and their order
  // (with what it has) goes to the end of the line; the next comes in.
  function leave(state, i) {
    const events = [];
    const o = state.orders[i];
    if (state.over || !o) return events;
    state.hearts--;
    state.queue.push({ kind: o.kind, have: o.have, who: o.who });
    state.orders[i] = arrive(state, state.queue.shift(), o.who);
    events.push({ type: "leave", order: i, kind: o.kind, hearts: state.hearts });
    events.push({ type: "customer", order: i, kind: state.orders[i].kind });
    if (state.hearts <= 0) {
      state.over = state.lost = true;
      events.push({ type: "lose", hearts: true });
      return events;
    }
    settle(state, events);
    return events;
  }

  // ---- Helpers the player can use ----
  // one more place on the tray
  function addSlot(state) {
    if (state.over || state.trayCap >= TRAY + 2) return false;
    state.trayCap++;
    return true;
  }
  // the sweets on show change places among the open crates
  function shuffle(state, rnd = Math.random) {
    if (state.over) return false;
    const spots = picks(state).map(([c, s]) => [c, topOf(state.crates[c]), s]);
    const kinds = shuffled(spots.map(([c, t, s]) => state.crates[c].layers[t][s]), rnd);
    spots.forEach(([c, t, s], i) => { state.crates[c].layers[t][s] = kinds[i]; });
    return spots.length > 1;
  }
  // a wand: the first open order is filled at once, from the tray, then
  // the sweets on show, then any crate at all
  function magic(state) {
    const events = [];
    if (state.over) return events;
    const i = state.orders.findIndex(Boolean);
    if (i < 0) return events;
    const o = state.orders[i];
    while (o.have < NEED) {
      const t = state.tray.indexOf(o.kind);
      if (t >= 0) { state.tray.splice(t, 1); o.have++; events.push({ type: "fromTray", tray: t, order: i, kind: o.kind }); continue; }
      const spot = picks(state).find(([c, s]) => state.crates[c].layers[topOf(state.crates[c])][s] === o.kind)
        || state.crates.flatMap((crate, c) => crate.layers.flatMap((l, li) => l.map((x, s) => (x === o.kind ? [c, s, li] : null)))).find(Boolean);
      if (!spot) break;
      const [c, s] = spot, crate = state.crates[c], li = spot[2] ?? topOf(crate), before = topOf(crate);
      crate.layers[li][s] = null;
      o.have++;
      events.push({ type: "order", crate: c, slot: s, order: i, kind: o.kind, magic: true });
      if (topOf(crate) !== before && topOf(crate) >= 0) events.push({ type: "reveal", crate: c });
    }
    settle(state, events);
    return events;
  }

  // ---- Dealing a level ----
  // A board at random: each crate's layers part-filled (the top one more),
  // a whole number of threes of each sweet, then chains. Its orders come
  // from playing it a way that keeps the sweets waiting for a three of
  // their kind within `room`; that way is kept too (`plan`), proof that it
  // can be done.
  function board(level, rnd) {
    const crates = [];
    for (let c = 0; c < level.crates; c++) {
      const layers = [];
      for (let d = 0; d < level.depth; d++) {
        const n = d === 0 ? (rnd() < .75 ? 3 : 2) : 1 + Math.floor(rnd() * 3);
        const layer = [null, null, null], at = shuffled([0, 1, 2], rnd).slice(0, n);
        for (const s of at) layer[s] = 0;
        layers.push(layer);
      }
      crates.push({ layers, lock: 0 });
    }
    // trim to a whole number of threes, from the bottom layers up
    let cells = crates.flatMap((cr, c) => cr.layers.flatMap((l, d) => l.map((x, s) => (x === 0 ? [c, d, s] : null)))).filter(Boolean);
    while (cells.length % NEED) {
      const deep = cells.filter(([, d]) => d > 0);
      const [c, d, s] = (deep.length ? deep : cells)[Math.floor(rnd() * (deep.length || cells.length))];
      crates[c].layers[d][s] = null;
      cells = cells.filter(([a, b, e]) => !(a === c && b === d && e === s));
    }
    const threes = cells.length / NEED, kinds = Math.min(level.kinds, threes);
    const pick = shuffled(SWEETS.map((_, i) => i), rnd).slice(0, kinds);
    const sweets = [];
    for (let t = 0; t < threes; t++) { const k = t < kinds ? pick[t] : pick[Math.floor(rnd() * kinds)]; sweets.push(k, k, k); }
    shuffled(sweets, rnd);
    cells.forEach(([c, d, s], i) => { crates[c].layers[d][s] = sweets[i]; });
    for (const cr of crates) cr.layers = cr.layers.filter(l => l.some(x => x != null));
    // chains: on crates past the first row, after a few orders
    const chained = shuffled(crates.map((_, c) => c).filter(c => c >= 3), rnd).slice(0, level.locks);
    chained.forEach((c, i) => { crates[c].lock = [2, 5, 9][i] + Math.floor(rnd() * [3, 4, 4][i]); });
    return crates;
  }
  // Play a board without its orders known: finish the threes begun, else
  // begin one (a sweet with more of its kind on show first) while fewer
  // than `room` wait. Returns the threes in the order made (the orders)
  // and the picks, or null at a dead end.
  function plan(crates, level, rnd, room = level.room) {
    const st = { crates: crates.map(c => ({ layers: c.layers.map(l => l.slice()), lock: c.lock })), served: 0 };
    const pending = {}, queue = [], taps = [];
    let waiting = 0;
    for (;;) {
      const can = picks(st);
      if (!can.length) return left(st) ? null : { queue, taps };
      const kindAt = ([c, s]) => st.crates[c].layers[topOf(st.crates[c])][s];
      const shown = {};
      for (const p of can) shown[kindAt(p)] = (shown[kindAt(p)] || 0) + 1;
      const score = (p) => { const k = kindAt(p), n = pending[k] || 0; return n === 2 ? 9 : n === 1 ? 8 : waiting < room ? 1 + Math.min(3, shown[k]) + rnd() : 0; };
      const scores = can.map(score), best = Math.max(...scores);
      if (best === 0) return null;
      const choices = can.filter((p, i) => scores[i] >= best - (best < 8 ? .6 : 0));
      const p = choices[Math.floor(rnd() * choices.length)], k = kindAt(p);
      st.crates[p[0]].layers[topOf(st.crates[p[0]])][p[1]] = null;
      taps.push(p);
      pending[k] = (pending[k] || 0) + 1;
      waiting++;
      if (pending[k] === NEED) { pending[k] = 0; waiting -= NEED; queue.push(k); st.served = queue.length; }
    }
  }
  function deal(level) {
    const found = [];
    for (let attempt = 0; attempt < 300 && found.length < (level.pickHard || 1); attempt++) {
      const rnd = random(level.num * 7919 + attempt * 104729 + 11);
      const crates = board(level, rnd);
      for (let tries = 0; tries < 40; tries++) {
        // a looser way, then played for real: it must never need more
        // than `room` places on the tray
        const way = plan(crates, level, rnd, level.room + (tries % 3));
        if (!way) continue;
        const items = way.taps.length, dealt = { crates, queue: way.queue, plan: way.taps, time: timeFor(level, items), items, attempt };
        if (replay(level, dealt) <= level.room) { found.push(dealt); break; }
      }
    }
    if (!found.length) throw new Error(`level ${level.num}: no deal`);
    let pick = found[0];
    if (found.length > 1) {
      // the hardest of them: the one a plain player wins least
      let best = null;
      for (const d of found) { const w = plainWins(level, d); if (!best || w < best.w) best = { d, w }; }
      pick = best.d;
    }
    pick.patience = patienceFor(level, pick);
    return pick;
  }
  // How long a customer waits (seconds): long enough that, going the way
  // through at the grade's pace (seconds a pick), none ever walks out.
  function patienceFor(level, dealt) {
    const st = create(level, dealt);
    st.trayCap = TRAY + 2;
    let most = 0;
    for (const [c, s] of dealt.plan) for (const e of tap(st, c, s)) if (e.type === "served") most = Math.max(most, e.waited);
    return Math.max(20, Math.round(most * TIERS[level.tier].pace + 6));
  }
  // A plain player, who goes by what shows: a sweet an order wants if there
  // is one, else the sweet with the most of its kind on the tray and on
  // show. How many of `runs` games (each shaken differently) it wins.
  function plainWins(level, dealt, runs = 12) {
    let wins = 0;
    for (let r = 0; r < runs; r++) {
      const rnd = random(level.num * 31 + r * 7 + 3), st = create(level, dealt);
      while (!st.over) {
        const can = picks(st);
        const kindAt = ([c, s]) => st.crates[c].layers[topOf(st.crates[c])][s];
        const want = can.filter(p => st.orders.some(o => o && o.kind === kindAt(p) && o.have < NEED));
        let p = want[Math.floor(rnd() * want.length)];
        if (!p) {
          const seen = {};
          for (const q of can) seen[kindAt(q)] = (seen[kindAt(q)] || 0) + 1;
          for (const k of st.tray) seen[k] = (seen[k] || 0) + 2;
          let best = -1;
          for (const q of can) { const v = seen[kindAt(q)] + rnd(); if (v > best) { best = v; p = q; } }
        }
        tap(st, p[0], p[1]);
      }
      if (st.won) wins++;
    }
    return wins / runs;
  }

  // Play a dealt level's way for real: the most the tray ever held, or
  // Infinity if it was lost.
  function replay(level, dealt) {
    const st = create(level, dealt);
    st.trayCap = TRAY + 2;
    let peak = 0;
    for (const [c, s] of dealt.plan) {
      tap(st, c, s);
      peak = Math.max(peak, st.tray.length);
      if (st.lost) return Infinity;
    }
    return st.won ? peak : Infinity;
  }

  // ---- Stars and rewards ----
  // by the time left: half or more three stars, a fifth or more two
  function starsFor(timeLeft, time) {
    const share = time > 0 ? timeLeft / time : 0;
    return share >= .45 ? 3 : share >= .2 ? 2 : 1;
  }
  // coins each clear (half on a replay); the first clear gems, star dust
  // and ore for the card battles; three stars the first time more gems
  function rewardFor(level, first, stars, before = 0) {
    const coins = Math.round((20 + 5 * level.num) * (first ? 1 : .5));
    const gems = (first ? 10 : 0) + (stars >= 3 && before < 3 ? 10 : 0);
    return { coins, gems, dust: first ? 3 : 0, ore: first ? 5 : 0 };
  }

  return {
    LEVELS, SLOTS, NEED, TRAY, HEARTS, SWEETS, CUSTOMERS, TIERS,
    random, levelOf, tierOf, plainWins, leave, patienceFor, timeFor, topOf, picks, left, clone, create, tap, addSlot, shuffle, magic, deal, plan, replay, starsFor, rewardFor
  };
});
