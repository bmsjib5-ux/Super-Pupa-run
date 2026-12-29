// ห้องปริศนาลับสมอง (Pupa's puzzle rooms): the rules, with no page in them,
// so Node can test them too. Five rooms of twenty puzzles each, in four
// grades, every puzzle dealt from its own seed and every one solvable:
//
//  lights  โคมไฟวิเศษ    a lantern tapped flips itself and the four beside it;
//                        light them all. Dealt by tapping from all-lit, so it
//                        can be undone; the fewest taps come from solving it
//                        over GF(2).
//  pipes   ต่อท่อรดน้ำ   turn the pipes so water from the well reaches every
//                        flower. The pipes are a tree grown over the whole
//                        grid, then each piece is turned at random.
//  sudoku  ซูโดกุขนม     every row, column and box holds each sweet once
//                        (4 x 4 and 6 x 6). Clues are taken away only while
//                        the rest can still be found by singles alone, so
//                        there is one answer and no guessing.
//  math    สมการขนม      each sweet stands for a number; each line brings in
//                        one new sweet, so they can be worked out in turn;
//                        three questions a puzzle.
//  slide   ภาพเลื่อน     slide the picture back together: 3 x 3 drawn from a
//                        full search (so the fewest moves are known), 4 x 4
//                        at the top grade.
//
// Stars: in lights, pipes and slide, by moves against the fewest; in sudoku
// and math, by mistakes (three and the puzzle is lost). Each hint costs a
// star (never below one).
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PupaBrainEngine = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const LEVELS = 20;     // in each room
  const HEARTS = 3;      // mistakes allowed in sudoku and math
  const HINTS = 3;       // hints a puzzle
  const ROOMS = [
    { id: "lights", name: "โคมไฟวิเศษ", icon: "💡", seed: 1103 },
    { id: "pipes", name: "ต่อท่อรดน้ำ", icon: "🌸", seed: 2207 },
    { id: "sudoku", name: "ซูโดกุขนม", icon: "🧁", seed: 3301 },
    { id: "math", name: "สมการขนม", icon: "🍩", seed: 4409 },
    { id: "slide", name: "ภาพเลื่อนปริศนา", icon: "🧩", seed: 5503 }
  ];
  const TIERS = [null,
    { id: "easy", name: "ง่าย", icon: "🟢", from: 1, to: 5 },
    { id: "normal", name: "ปกติ", icon: "🔵", from: 6, to: 10 },
    { id: "hard", name: "ยาก", icon: "🟠", from: 11, to: 15 },
    { id: "veryhard", name: "ยากมาก", icon: "🔴", from: 16, to: 20 }];
  const tierOf = (n) => n <= 5 ? 1 : n <= 10 ? 2 : n <= 15 ? 3 : 4;
  // the sweet shop's sweets (their paintings are assets/bakery-<id>.webp)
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
  // the slide room's pictures (assets/brain-pic-<id>.webp, square)
  const PICTURES = [
    { id: "study", name: "ห้องสมุดปริศนา" },
    { id: "garden", name: "สวนเชอร์รี่" },
    { id: "picnic", name: "ปิกนิกกับเพื่อน" },
    { id: "lake", name: "ทะเลสาบจันทร์" },
    { id: "castle", name: "ปราสาทขนมหวาน" },
    { id: "moon", name: "Pupa บนดวงจันทร์" },
    { id: "mushroom", name: "ป่าเห็ด" },
    { id: "potion", name: "ห้องยาวิเศษ" },
    { id: "bakery", name: "ร้านขนม" },
    { id: "winter", name: "คืนหิมะตก" }
  ];

  // A small seeded random source.
  function random(seed) {
    let s = seed >>> 0 || 1;
    return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const shuffled = (list, rnd) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };
  const between = (rnd, lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  const roomOf = (id) => ROOMS.find(r => r.id === id);
  const sum = (list) => list.reduce((a, b) => a + b, 0);

  // ---- A level ----
  const PLAN = {
    lights: { size: [3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 7, 7, 7], presses: [2, 3, 3, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 13] },
    pipes: { size: [3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 7, 7, 7, 7] },
    sudoku: { size: [4, 4, 4, 4, 4, 4, 4, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6], givens: [11, 10, 9, 8, 7, 6, 6, 22, 21, 20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10] },
    math: {},
    slide: { size: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4], depth: [3, 5, 6, 8, 10, 11, 12, 13, 14, 15, 17, 18, 20, 21, 22, 26, 30, 34, 38, 42] }
  };
  function levelOf(room, n) {
    const R = roomOf(room);
    if (!R || !(n >= 1 && n <= LEVELS)) return null;
    const P = PLAN[room], i = n - 1, tier = tierOf(n);
    const level = { room, num: n, tier, seed: R.seed * 1000 + n * 7919 };
    if (room === "lights") Object.assign(level, { size: P.size[i], presses: P.presses[i] });
    else if (room === "pipes") level.size = P.size[i];
    else if (room === "sudoku") Object.assign(level, { size: P.size[i], givens: P.givens[i] });
    else if (room === "math") level.questions = 3;
    else if (room === "slide") Object.assign(level, { size: P.size[i], depth: P.depth[i], picture: PICTURES[i % PICTURES.length].id });
    return level;
  }

  // ================= lights =================
  function neighbours(n, i) {
    const r = Math.floor(i / n), c = i % n, out = [i];
    if (r > 0) out.push(i - n);
    if (r < n - 1) out.push(i + n);
    if (c > 0) out.push(i - 1);
    if (c < n - 1) out.push(i + 1);
    return out;
  }
  const flip = (on, n, i) => { for (const j of neighbours(n, i)) on[j] ^= 1; };
  // The fewest taps that light every lantern: a 0/1 list of cells to tap,
  // or null if none can (never, for a dealt board).
  function lightsSolve(n, on) {
    const N = n * n;
    const rows = [];
    for (let i = 0; i < N; i++) {
      const row = new Uint8Array(N + 1);
      for (const j of neighbours(n, i)) row[j] = 1;   // tapping j flips i: symmetric
      row[N] = on[i] ? 0 : 1;
      rows.push(row);
    }
    const pivotOf = [];
    let r = 0;
    for (let c = 0; c < N && r < N; c++) {
      let p = r;
      while (p < N && !rows[p][c]) p++;
      if (p === N) continue;
      [rows[r], rows[p]] = [rows[p], rows[r]];
      for (let q = 0; q < N; q++) if (q !== r && rows[q][c]) for (let k = c; k <= N; k++) rows[q][k] ^= rows[r][k];
      pivotOf.push(c);
      r++;
    }
    for (let q = r; q < N; q++) if (rows[q][N]) return null;
    const pivots = new Set(pivotOf);
    const free = [];
    for (let c = 0; c < N; c++) if (!pivots.has(c)) free.push(c);
    let best = null, bestCount = Infinity;
    for (let mask = 0; mask < (1 << free.length); mask++) {
      const x = new Uint8Array(N);
      free.forEach((f, k) => { x[f] = (mask >> k) & 1; });
      for (let q = 0; q < r; q++) {
        const c = pivotOf[q];
        let v = rows[q][N];
        for (const f of free) if (rows[q][f] && x[f]) v ^= 1;
        x[c] = v;
      }
      const count = sum(x);
      if (count < bestCount) { bestCount = count; best = Array.from(x); }
    }
    return best;
  }
  function makeLights(level, rnd) {
    const n = level.size, N = n * n;
    let pick = null;
    for (let tries = 0; tries < 120; tries++) {
      const cells = shuffled([...Array(N).keys()], rnd).slice(0, level.presses);
      const on = Array(N).fill(1);
      for (const i of cells) flip(on, n, i);
      const par = sum(lightsSolve(n, on));
      if (par < 1) continue;
      if (!pick || par > pick.par) pick = { on, par };
      if (par >= level.presses - (tries < 60 ? 0 : 1)) break;
    }
    return { room: "lights", level: level.num, tier: level.tier, n, on: pick.on, par: pick.par, moves: 0, hints: 0, won: false, lost: false, over: false };
  }
  function press(st, i) {
    if (st.over || !(i >= 0 && i < st.on.length)) return [];
    flip(st.on, st.n, i);
    st.moves++;
    return settleLights(st, [{ type: "press", cell: i, cells: neighbours(st.n, i) }]);
  }
  function settleLights(st, events) {
    if (st.on.every(v => v)) { st.won = st.over = true; events.push({ type: "win" }); }
    return events;
  }

  // ================= pipes =================
  // A piece's openings: 1 up, 2 right, 4 down, 8 left.
  const DIRS = [[-1, 0, 1, 4], [0, 1, 2, 8], [1, 0, 4, 1], [0, -1, 8, 2]];
  const turnCW = (m) => ((m << 1) | (m >> 3)) & 15;
  const bits = (m) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1);
  // CW turns from `m` to `want` (0..3), or -1
  function turnsTo(m, want) { for (let t = 0; t < 4; t++) { if (m === want) return t; m = turnCW(m); } return -1; }
  function stepOf(n, i, d) {
    const r = Math.floor(i / n) + DIRS[d][0], c = i % n + DIRS[d][1];
    return r >= 0 && r < n && c >= 0 && c < n ? r * n + c : -1;
  }
  function makePipes(level, rnd) {
    const n = level.size, N = n * n;
    for (let tries = 0; ; tries++) {
      const sol = Array(N).fill(0), seen = Array(N).fill(false);
      const src = between(rnd, 1, n - 2) * n + between(rnd, 1, n - 2);
      seen[src] = true;
      const edges = [];
      const grow = (a) => { for (let d = 0; d < 4; d++) { const b = stepOf(n, a, d); if (b >= 0 && !seen[b]) edges.push([a, b, d]); } };
      grow(src);
      while (edges.length) {
        const k = Math.floor(rnd() * edges.length);
        const [a, b, d] = edges[k];
        edges[k] = edges[edges.length - 1];
        edges.pop();
        if (seen[b] || bits(sol[a]) >= 3) continue;
        sol[a] |= DIRS[d][2];
        sol[b] |= DIRS[d][3];
        seen[b] = true;
        grow(b);
      }
      if (!seen.every(Boolean)) continue;
      const flowers = [];
      for (let i = 0; i < N; i++) if (i !== src && bits(sol[i]) === 1) flowers.push(i);
      if (flowers.length < Math.max(2, n - 1)) continue;
      const cur = sol.map((m, i) => {
        if (i === src) return m;
        let t = rnd() < .88 ? between(rnd, 1, 3) : 0;
        while (t-- > 0) m = turnCW(m);
        return m;
      });
      const st = { room: "pipes", level: level.num, tier: level.tier, n, src, sol, cur, flowers, par: 0, moves: 0, hints: 0, won: false, lost: false, over: false, wet: [] };
      st.par = sum(cur.map((m, i) => turnsTo(m, sol[i])));
      st.wet = wetOf(st);
      if (st.par < Math.ceil(N * .55) && tries < 200) continue;
      if (flowers.every(f => st.wet[f])) continue;
      return st;
    }
  }
  // which cells the water reaches from the well
  function wetOf(st) {
    const { n, cur, src } = st, wet = Array(n * n).fill(0), queue = [src];
    wet[src] = 1;
    while (queue.length) {
      const a = queue.shift();
      for (let d = 0; d < 4; d++) {
        if (!(cur[a] & DIRS[d][2])) continue;
        const b = stepOf(n, a, d);
        if (b < 0 || wet[b] || !(cur[b] & DIRS[d][3])) continue;
        wet[b] = 1;
        queue.push(b);
      }
    }
    return wet;
  }
  function turn(st, i) {
    if (st.over || i === st.src || !(i >= 0 && i < st.cur.length)) return [];
    st.cur[i] = turnCW(st.cur[i]);
    st.moves++;
    return settlePipes(st, [{ type: "turn", cell: i }]);
  }
  function settlePipes(st, events) {
    const before = st.wet;
    st.wet = wetOf(st);
    const bloomed = st.flowers.filter(f => st.wet[f] && !before[f]);
    if (bloomed.length) events.push({ type: "bloom", cells: bloomed });
    if (st.flowers.every(f => st.wet[f])) { st.won = st.over = true; events.push({ type: "win" }); }
    return events;
  }
  // the pipes in order out from the well, along the answer
  function pipeOrder(st) {
    const { n, sol, src } = st, seen = Array(n * n).fill(false), out = [], queue = [src];
    seen[src] = true;
    while (queue.length) {
      const a = queue.shift();
      out.push(a);
      for (let d = 0; d < 4; d++) {
        if (!(sol[a] & DIRS[d][2])) continue;
        const b = stepOf(n, a, d);
        if (b >= 0 && !seen[b]) { seen[b] = true; queue.push(b); }
      }
    }
    return out;
  }

  // ================= sudoku =================
  function boxShape(n) { return n === 4 ? [2, 2] : [2, 3]; }   // rows x cols in a box
  const unitCache = {};
  function unitsOf(n) {
    if (unitCache[n]) return unitCache[n];
    const [br, bc] = boxShape(n), units = [];
    for (let r = 0; r < n; r++) units.push([...Array(n).keys()].map(c => r * n + c));
    for (let c = 0; c < n; c++) units.push([...Array(n).keys()].map(r => r * n + c));
    for (let R = 0; R < n; R += br) for (let C = 0; C < n; C += bc) {
      const box = [];
      for (let r = R; r < R + br; r++) for (let c = C; c < C + bc; c++) box.push(r * n + c);
      units.push(box);
    }
    const peers = [...Array(n * n)].map((_, i) => [...new Set(units.filter(u => u.includes(i)).flat())].filter(j => j !== i));
    return (unitCache[n] = { units, peers });
  }
  const candidates = (n, g, i, peers) => { let m = (1 << n) - 1; for (const j of peers[i]) if (g[j] >= 0) m &= ~(1 << g[j]); return m; };
  const onlyBit = (m) => (m & (m - 1)) === 0 && m ? 31 - Math.clz32(m) : -1;
  // One cell that singles alone settle: { cell, value } or null.
  function single(n, g) {
    const { units, peers } = unitsOf(n);
    for (let i = 0; i < n * n; i++) {
      if (g[i] >= 0) continue;
      const v = onlyBit(candidates(n, g, i, peers));
      if (v >= 0) return { cell: i, value: v };
    }
    for (const u of units) for (let v = 0; v < n; v++) {
      if (u.some(i => g[i] === v)) continue;
      const places = u.filter(i => g[i] < 0 && (candidates(n, g, i, peers) >> v) & 1);
      if (places.length === 1) return { cell: places[0], value: v };
    }
    return null;
  }
  // Filled in by singles alone, or null if they stall or something breaks.
  function sudokuLogic(n, grid) {
    const g = grid.slice(), { peers } = unitsOf(n);
    for (;;) {
      if (g.every(v => v >= 0)) return g;
      for (let i = 0; i < n * n; i++) if (g[i] < 0 && !candidates(n, g, i, peers)) return null;
      const s = single(n, g);
      if (!s) return null;
      g[s.cell] = s.value;
    }
  }
  function sudokuAnswer(n, rnd) {
    const [br, bc] = boxShape(n);
    const digits = shuffled([...Array(n).keys()], rnd);
    const bands = shuffled([...Array(n / br).keys()], rnd), stacks = shuffled([...Array(n / bc).keys()], rnd);
    const rows = bands.flatMap(b => shuffled([...Array(br).keys()], rnd).map(r => b * br + r));
    const cols = stacks.flatMap(s => shuffled([...Array(bc).keys()], rnd).map(c => s * bc + c));
    const out = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const R = rows[r], C = cols[c];
      out.push(digits[(bc * (R % br) + Math.floor(R / br) + C) % n]);
    }
    return out;
  }
  function makeSudoku(level, rnd) {
    const n = level.size, N = n * n;
    const sol = sudokuAnswer(n, rnd);
    let best = null;
    for (let attempt = 0; attempt < 60; attempt++) {
      const grid = sol.slice();
      let count = N;
      for (const i of shuffled([...Array(N).keys()], rnd)) {
        if (count <= level.givens) break;
        const v = grid[i];
        grid[i] = -1;
        if (sudokuLogic(n, grid)) count--;
        else grid[i] = v;
      }
      if (!best || count < best.count) best = { grid, count };
      if (count <= level.givens) break;
    }
    const sweets = shuffled([...Array(SWEETS.length).keys()], rnd).slice(0, n);
    return { room: "sudoku", level: level.num, tier: level.tier, n, sol, grid: best.grid, given: best.grid.map(v => v >= 0), sweets,
      mistakes: 0, hearts: HEARTS, hints: 0, won: false, lost: false, over: false };
  }
  function place(st, i, v) {
    if (st.over || !(i >= 0 && i < st.grid.length) || st.grid[i] >= 0 || !(v >= 0 && v < st.n)) return [];
    if (st.sol[i] !== v) {
      st.mistakes++;
      st.hearts--;
      const events = [{ type: "wrong", cell: i, value: v }];
      if (st.hearts <= 0) { st.lost = st.over = true; events.push({ type: "lose" }); }
      return events;
    }
    return fillSudoku(st, i, v, [{ type: "place", cell: i, value: v }]);
  }
  function fillSudoku(st, i, v, events) {
    st.grid[i] = v;
    const done = unitsOf(st.n).units.filter(u => u.includes(i) && u.every(j => st.grid[j] >= 0));
    if (done.length) events.push({ type: "unit", cells: [...new Set(done.flat())] });
    if (st.grid.every(x => x >= 0)) { st.won = st.over = true; events.push({ type: "win" }); }
    return events;
  }

  // ================= math =================
  // tokens: [{ s: sweet slot }, { op: "+" }, { s }, ...]
  const S = (s) => ({ s }), O = (op) => ({ op });
  function evaluate(tokens, values) {
    // × first, then + and − left to right
    const terms = [], ops = [];
    let acc = values[tokens[0].s];
    for (let k = 1; k < tokens.length; k += 2) {
      const op = tokens[k].op, v = values[tokens[k + 1].s];
      if (op === "×") acc *= v;
      else { terms.push(acc); ops.push(op); acc = v; }
    }
    terms.push(acc);
    let out = terms[0];
    ops.forEach((op, k) => { out = op === "+" ? out + terms[k + 1] : out - terms[k + 1]; });
    return out;
  }
  const line = (...parts) => parts.map(p => typeof p === "number" ? S(p) : O(p));
  // A question for a grade: its sweets' values, the lines (each bringing in
  // one new sweet), and what to work out.
  const MATH_FORMS = [null,
    // easy: two sweets, adding
    [() => ({ vals: [[1, 5], [1, 6]], lines: [line(0, "+", 0), line(0, "+", 1)], asks: [line(1, "+", 1), line(1, "+", 0, "+", 1)] }),
     () => ({ vals: [[1, 5], [1, 6]], lines: [line(0, "+", 0, "+", 0), line(0, "+", 1, "+", 1)], asks: [line(1, "+", 1, "+", 1), line(0, "+", 0, "+", 1)] }),
     () => ({ vals: [[1, 5], [1, 6], [1, 6]], lines: [line(0, "+", 0), line(0, "+", 1), line(1, "+", 2)], asks: [line(0, "+", 1, "+", 2), line(2, "+", 2)] })],
    // normal: three sweets, adding and taking away
    [() => ({ vals: [[2, 9], [2, 9], [1, 8]], lines: [line(0, "+", 0, "+", 0), line(0, "+", 1), line(1, "−", 2)], asks: [line(0, "+", 1, "+", 2), line(2, "+", 2, "−", 0)] }),
     () => ({ vals: [[2, 9], [2, 9], [1, 9]], lines: [line(0, "+", 0), line(1, "+", 1, "−", 0), line(2, "+", 2, "+", 1)], asks: [line(1, "+", 2, "−", 0), line(0, "+", 0, "−", 2, "+", 1)] }),
     () => ({ vals: [[2, 9], [2, 9], [1, 9]], lines: [line(0, "+", 0, "+", 0), line(0, "+", 1, "+", 1), line(2, "−", 1)], asks: [line(2, "+", 1, "−", 0), line(0, "+", 1, "+", 2, "+", 2)] })],
    // hard: times comes in (and goes first)
    [() => ({ vals: [[2, 6], [2, 6], [1, 9]], lines: [line(0, "+", 0), line(0, "×", 1), line(1, "+", 2, "+", 2)], asks: [line(0, "+", 1, "×", 2), line(0, "×", 1, "+", 2)] }),
     () => ({ vals: [[2, 6], [2, 7], [1, 9]], lines: [line(0, "+", 0, "+", 0), line(1, "×", 0), line(2, "−", 1)], asks: [line(2, "×", 0, "−", 1), line(1, "×", 2, "−", 0)] }),
     () => ({ vals: [[2, 5], [2, 6], [2, 6]], lines: [line(0, "×", 0), line(0, "+", 1, "+", 1), line(2, "×", 1)], asks: [line(0, "+", 1, "×", 2), line(2, "×", 2, "−", 0)] })],
    // very hard: four sweets, all three signs
    [() => ({ vals: [[2, 6], [2, 7], [2, 9], [1, 9]], lines: [line(0, "+", 0, "+", 0), line(0, "×", 1), line(2, "−", 1), line(2, "+", 3, "+", 3)], asks: [line(0, "×", 1, "−", 2, "+", 3), line(3, "+", 2, "×", 0, "−", 1)] }),
     () => ({ vals: [[2, 6], [2, 6], [2, 9], [2, 7]], lines: [line(0, "×", 0), line(1, "+", 1, "−", 0), line(2, "×", 1), line(3, "+", 3, "+", 2)], asks: [line(0, "+", 1, "×", 2, "−", 3), line(2, "×", 3, "−", 0, "×", 1)] }),
     () => ({ vals: [[2, 5], [2, 6], [2, 6], [1, 9]], lines: [line(0, "+", 0, "+", 0, "+", 0), line(1, "×", 0), line(2, "×", 2, "−", 1), line(3, "−", 2)], asks: [line(3, "−", 1, "×", 2, "+", 0), line(0, "×", 1, "×", 2, "−", 3)] })]];
  function makeQuestion(tier, kind, rnd) {
    const forms = MATH_FORMS[tier];
    for (let tries = 0; tries < 400; tries++) {
      const form = forms[kind % forms.length]();
      const values = [];
      for (const [lo, hi] of form.vals) {
        let v, guard = 0;
        do v = between(rnd, lo, hi); while (values.includes(v) && guard++ < 30);
        values.push(v);
      }
      const lines = form.lines.map(tokens => ({ tokens, result: evaluate(tokens, values) }));
      const ask = form.asks[Math.floor(rnd() * form.asks.length)];
      const answer = evaluate(ask, values);
      if (lines.some(l => l.result < 0) || answer < 0 || answer > 999) continue;
      if (new Set(values).size < values.length) continue;
      return { slots: values.length, values, lines, ask, answer };
    }
    throw new Error("no question");
  }
  function makeMath(level, rnd) {
    const questions = [];
    for (let q = 0; q < level.questions; q++) {
      const question = makeQuestion(level.tier, q + level.num, rnd);
      question.sweets = shuffled([...Array(SWEETS.length).keys()], rnd).slice(0, question.slots);
      questions.push(question);
    }
    return { room: "math", level: level.num, tier: level.tier, questions, q: 0, shown: questions.map(() => []),
      mistakes: 0, hearts: HEARTS, hints: 0, won: false, lost: false, over: false };
  }
  function answer(st, value) {
    if (st.over) return [];
    const question = st.questions[st.q];
    if (Number(value) !== question.answer) {
      st.mistakes++;
      st.hearts--;
      const events = [{ type: "wrong", value: Number(value) }];
      if (st.hearts <= 0) { st.lost = st.over = true; events.push({ type: "lose" }); }
      return events;
    }
    const events = [{ type: "right", q: st.q, value: question.answer }];
    st.q++;
    if (st.q >= st.questions.length) { st.q = st.questions.length - 1; st.won = st.over = true; events.push({ type: "win" }); }
    else events.push({ type: "next", q: st.q });
    return events;
  }

  // ================= slide =================
  // A board: board[place] = the piece there, n*n - 1 being the gap; solved
  // when board[i] === i.
  const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880];
  function rank9(p) {
    let r = 0;
    for (let i = 0; i < 9; i++) { let less = 0; for (let j = i + 1; j < 9; j++) if (p[j] < p[i]) less++; r += less * FACT[8 - i]; }
    return r;
  }
  function unrank9(r, out = new Array(9)) {
    const left = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    for (let i = 0; i < 9; i++) { const f = FACT[8 - i], k = Math.floor(r / f); r -= k * f; out[i] = left.splice(k, 1)[0]; }
    return out;
  }
  const SIDE3 = [[1, 3], [0, 2, 4], [1, 5], [0, 4, 6], [1, 3, 5, 7], [2, 4, 8], [3, 7], [4, 6, 8], [5, 7]];
  let table = null;
  // every 3 x 3 board's distance from solved, by a breadth-first search
  function slideTable() {
    if (table) return table;
    const dist = new Int8Array(362880).fill(-1), order = new Int32Array(181440), starts = [0];
    const p = new Array(9);
    let head = 0, tail = 0;
    const solved = rank9([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    dist[solved] = 0;
    order[tail++] = solved;
    while (head < tail) {
      const r = order[head++], d = dist[r];
      if (starts.length <= d) starts[d] = head - 1;
      unrank9(r, p);
      const g = p.indexOf(8);
      for (const nb of SIDE3[g]) {
        p[g] = p[nb]; p[nb] = 8;
        const q = rank9(p);
        if (dist[q] < 0) { dist[q] = d + 1; order[tail++] = q; }
        p[nb] = p[g]; p[g] = 8;
      }
    }
    starts.push(tail);
    return (table = { dist, order, starts });
  }
  const sideOf = (n, g) => {
    const r = Math.floor(g / n), c = g % n, out = [];
    if (r > 0) out.push(g - n);
    if (c < n - 1) out.push(g + 1);
    if (r < n - 1) out.push(g + n);
    if (c > 0) out.push(g - 1);
    return out;
  };
  // the fewest moves to solve, and the way (pieces' places to tap), by
  // IDA* on the summed distances (with linear conflicts) — within a budget
  function slideSearch(n, board, budget = 3e6) {
    const N = n * n, gapPiece = N - 1, b = board.slice();
    const home = (piece, at) => Math.abs(Math.floor(piece / n) - Math.floor(at / n)) + Math.abs(piece % n - at % n);
    const conflicts = () => {
      let extra = 0;
      for (let r = 0; r < n; r++) for (let a = 0; a < n; a++) {
        const pa = b[r * n + a];
        if (pa === gapPiece || Math.floor(pa / n) !== r) continue;
        for (let c = a + 1; c < n; c++) { const pc = b[r * n + c]; if (pc !== gapPiece && Math.floor(pc / n) === r && pc < pa) extra += 2; }
      }
      for (let c = 0; c < n; c++) for (let a = 0; a < n; a++) {
        const pa = b[a * n + c];
        if (pa === gapPiece || pa % n !== c) continue;
        for (let r = a + 1; r < n; r++) { const pr = b[r * n + c]; if (pr !== gapPiece && pr % n === c && pr < pa) extra += 2; }
      }
      return extra;
    };
    let man = 0;
    for (let i = 0; i < N; i++) if (b[i] !== gapPiece) man += home(b[i], i);
    let gap = b.indexOf(gapPiece), nodes = 0;
    const path = [];
    const h = () => man + conflicts();
    let bound = h();
    if (bound === 0) return { moves: 0, path: [] };
    const dfs = (g, prev) => {
      const f = g + h();
      if (f > bound) return f;
      if (man === 0) return -1;
      if (++nodes > budget) return Infinity;
      let min = Infinity;
      for (const nb of sideOf(n, gap)) {
        if (nb === prev) continue;
        const piece = b[nb];
        const delta = home(piece, gap) - home(piece, nb);
        b[gap] = piece; b[nb] = gapPiece;
        const was = gap;
        gap = nb; man += delta;
        path.push(nb);
        const t = dfs(g + 1, was);
        if (t === -1) return -1;
        path.pop();
        gap = was; man -= delta;
        b[nb] = piece; b[was] = gapPiece;
        if (t < min) min = t;
      }
      return min;
    };
    for (;;) {
      const t = dfs(0, -1);
      if (t === -1) return { moves: path.length, path: path.slice() };
      if (t === Infinity) return null;
      bound = t;
    }
  }
  function makeSlide(level, rnd) {
    const n = level.size, N = n * n;
    let board, par;
    if (n === 3) {
      const T = slideTable(), d = Math.min(level.depth, T.starts.length - 2);
      const from = T.starts[d], to = T.starts[d + 1];
      board = unrank9(T.order[from + Math.floor(rnd() * (to - from))]);
      par = d;
    } else {
      // a walk from solved, never stepping straight back; the fewest moves
      // found by search (or the walk's length, past the budget)
      for (let tries = 0; tries < 40; tries++) {
        board = [...Array(N).keys()];
        let gap = N - 1, prev = -1;
        for (let k = 0; k < level.depth; k++) {
          const choices = sideOf(n, gap).filter(x => x !== prev);
          const nb = choices[Math.floor(rnd() * choices.length)];
          board[gap] = board[nb]; board[nb] = N - 1;
          prev = gap; gap = nb;
        }
        const found = slideSearch(n, board, 4e6);
        par = found ? found.moves : level.depth;
        if (par >= level.depth * .6) break;
      }
    }
    return { room: "slide", level: level.num, tier: level.tier, n, board, par, picture: level.picture, moves: 0, hints: 0, won: false, lost: false, over: false, last: -1 };
  }
  // tap a piece in line with the gap: it and those between slide over
  function slide(st, at) {
    const n = st.n, N = n * n, b = st.board;
    if (st.over || !(at >= 0 && at < N)) return [];
    const g = b.indexOf(N - 1);
    if (at === g) return [];
    const gr = Math.floor(g / n), gc = g % n, ar = Math.floor(at / n), ac = at % n;
    if (gr !== ar && gc !== ac) return [];
    const step = gr === ar ? (ac > gc ? 1 : -1) : (ar > gr ? n : -n);
    const moved = [];
    let gap = g;
    while (gap !== at) {
      const nb = gap + step;
      moved.push({ piece: b[nb], from: nb, to: gap });
      b[gap] = b[nb]; b[nb] = N - 1;
      st.last = gap;
      gap = nb;
      st.moves++;
    }
    const events = [{ type: "slide", moved }];
    if (b.every((v, i) => v === i)) { st.won = st.over = true; events.push({ type: "win" }); }
    return events;
  }
  // the place of the piece to slide next on a shortest way
  function slideNext(st) {
    const n = st.n, N = n * n, b = st.board, g = b.indexOf(N - 1);
    if (b.every((v, i) => v === i)) return -1;
    if (n === 3) {
      const T = slideTable();
      let best = -1, bestD = Infinity;
      for (const nb of SIDE3[g]) {
        const p = b.slice();
        p[g] = p[nb]; p[nb] = 8;
        const d = T.dist[rank9(p)];
        if (d < bestD) { bestD = d; best = nb; }
      }
      return best;
    }
    const found = slideSearch(n, b, 2e6);
    if (found && found.path.length) return found.path[0];
    // past the budget: the move that brings pieces nearest home
    let best = -1, bestH = Infinity;
    for (const nb of sideOf(n, g)) {
      if (nb === st.last) continue;
      const p = b.slice();
      p[g] = p[nb]; p[nb] = N - 1;
      let h = 0;
      for (let i = 0; i < N; i++) if (p[i] !== N - 1) h += Math.abs(Math.floor(p[i] / n) - Math.floor(i / n)) + Math.abs(p[i] % n - i % n);
      if (h < bestH) { bestH = h; best = nb; }
    }
    return best;
  }

  // ================= all rooms =================
  function create(room, n) {
    const level = levelOf(room, n);
    if (!level) return null;
    const rnd = random(level.seed);
    if (room === "lights") return makeLights(level, rnd);
    if (room === "pipes") return makePipes(level, rnd);
    if (room === "sudoku") return makeSudoku(level, rnd);
    if (room === "math") return makeMath(level, rnd);
    return makeSlide(level, rnd);
  }
  const clone = (st) => JSON.parse(JSON.stringify(st));
  // A hint: makes one right move for the player (not counted as a move);
  // returns its events, the first saying what it did.
  function hint(st) {
    if (st.over || st.hints >= HINTS) return [];
    let events = [];
    if (st.room === "lights") {
      const plan = lightsSolve(st.n, st.on), i = plan ? plan.indexOf(1) : -1;
      if (i < 0) return [];
      flip(st.on, st.n, i);
      events = settleLights(st, [{ type: "hint", cell: i, cells: neighbours(st.n, i) }]);
    } else if (st.room === "pipes") {
      const i = pipeOrder(st).find(c => c !== st.src && turnsTo(st.cur[c], st.sol[c]) > 0);
      if (i == null) return [];
      st.cur[i] = st.sol[i];
      events = settlePipes(st, [{ type: "hint", cell: i }]);
    } else if (st.room === "sudoku") {
      const s = single(st.n, st.grid) || { cell: st.grid.findIndex(v => v < 0) };
      if (s.cell < 0) return [];
      events = fillSudoku(st, s.cell, st.sol[s.cell], [{ type: "hint", cell: s.cell, value: st.sol[s.cell] }]);
    } else if (st.room === "math") {
      const shown = st.shown[st.q], question = st.questions[st.q];
      const next = [...Array(question.slots).keys()].find(s => !shown.includes(s));
      if (next == null) return [];
      shown.push(next);
      events = [{ type: "hint", slot: next, value: question.values[next] }];
    } else {
      const at = slideNext(st);
      if (at < 0) return [];
      const moves = st.moves;
      events = slide(st, at);
      st.moves = moves;
      if (events[0]) events[0] = { ...events[0], type: "hint", at };
    }
    st.hints++;
    return events;
  }
  // The way to solve from here, as the taps to make (for tests and bots):
  // [{ act, args }] where act is press / turn / place / answer / slide.
  function solve(st) {
    const s = clone(st), out = [];
    let found;
    if (s.room === "lights") (lightsSolve(s.n, s.on) || []).forEach((v, i) => { if (v) out.push({ act: "press", args: [i] }); });
    else if (s.room === "pipes") s.cur.forEach((m, i) => { if (i === s.src) return; for (let t = turnsTo(m, s.sol[i]); t > 0; t--) out.push({ act: "turn", args: [i] }); });
    else if (s.room === "sudoku") s.grid.forEach((v, i) => { if (v < 0) out.push({ act: "place", args: [i, s.sol[i]] }); });
    else if (s.room === "math") for (let q = s.q; q < s.questions.length; q++) out.push({ act: "answer", args: [s.questions[q].answer] });
    else if (s.n > 3 && (found = slideSearch(s.n, s.board, 4e6))) found.path.forEach(at => out.push({ act: "slide", args: [at] }));
    else {
      for (let guard = 0; guard < 400 && !s.board.every((v, i) => v === i); guard++) {
        const at = slideNext(s);
        if (at < 0) break;
        slide(s, at);
        out.push({ act: "slide", args: [at] });
      }
    }
    return out;
  }
  const ACTS = { press, turn, place, answer, slide };
  const act = (st, name, ...args) => ACTS[name] ? ACTS[name](st, ...args) : [];
  // Moves for three and two stars, in the rooms counted by moves.
  function goalsFor(st) {
    const p = st.par;
    if (st.room === "lights") return { three: p + Math.floor(p / 4), two: p * 2 + 2 };
    if (st.room === "pipes") return { three: p + Math.ceil(p / 4), two: p * 2 + 2 };
    if (st.room === "slide") return st.n === 3 ? { three: p + Math.max(4, Math.round(p / 2)), two: p * 2 + 8 } : { three: p * 2, two: p * 4 };
    return null;
  }
  function starsFor(st) {
    const goals = goalsFor(st);
    const base = goals ? (st.moves <= goals.three ? 3 : st.moves <= goals.two ? 2 : 1) : 3 - st.mistakes;
    return Math.max(1, Math.min(3, base) - st.hints);
  }
  function rewardFor(level, first, stars, before = 0) {
    const coins = Math.round((15 + 3 * level.num + 10 * (level.tier - 1)) * (first ? 1 : .5));
    const gems = (first ? 5 : 0) + (stars >= 3 && before < 3 ? 5 : 0);
    return { coins, gems, dust: first ? 2 : 0, ore: first ? 3 : 0 };
  }

  return {
    LEVELS, HEARTS, HINTS, ROOMS, TIERS, SWEETS, PICTURES,
    random, tierOf, levelOf, create, clone, hint, solve, act, goalsFor, starsFor, rewardFor,
    press, turn, place, answer, slide,
    lightsSolve, neighbours, wetOf, turnCW, turnsTo, unitsOf, sudokuLogic, single, evaluate, slideTable, slideSearch, slideNext, rank9
  };
});
