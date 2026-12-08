// งูน้อยตะลุยสวน (the snake): the rules, with no page in them, so Node can
// test them too. A board is a grid drawn in text; the snake moves one cell
// a tick, grows a cell for each fruit, and ends when it runs into a wall,
// the water or itself. Some boards wrap round at the edges, some have
// portals. A golden star comes and goes for extra points, and now and then
// a helper: a shield that dodges one crash, a ghost to pass through
// yourself, a tortoise to slow down, scissors to cut the tail short.
// Everything random comes from a seed kept in the state, so a game can be
// replayed exactly.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PupaSnakeEngine = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const DIR_NAMES = Object.keys(DIRS);

  // The boards: '#' a wall, '~' water (a wall too, drawn as water), '.'
  // grass, 'S' where the head starts (facing right, its body to the left),
  // A–a and B–b portal pairs. stars: the points for one, two, three stars.
  const MAPS = [
    { id: "garden", name: "สวนดอกไม้", icon: "🌸", wrap: true, stars: [20, 45, 80],
      theme: { a: "#c8efa8", b: "#b8e596", wall: "#5f8f3e", top: "#86b85a", edge: "#3f6a28" },
      rows: [
        "...............",
        "...............",
        "...............",
        "...............",
        "...............",
        "...............",
        "...S...........",
        "...............",
        "...............",
        "...............",
        "...............",
        "...............",
        "..............."
      ] },
    { id: "fence", name: "รั้วสวนเชอร์รี่", icon: "🍒", wrap: false, stars: [20, 45, 75],
      theme: { a: "#bfe9a4", b: "#addd90", wall: "#a8693a", top: "#d08a4e", edge: "#6a3a1c" },
      rows: [
        "#################",
        "#...............#",
        "#...............#",
        "#...............#",
        "#...............#",
        "#...............#",
        "#...............#",
        "#...S...........#",
        "#...............#",
        "#...............#",
        "#...............#",
        "#...............#",
        "#...............#",
        "#...............#",
        "#################"
      ] },
    { id: "mushroom", name: "ป่าเห็ด", icon: "🍄", wrap: false, stars: [25, 50, 85],
      theme: { a: "#a9d98c", b: "#98cc7a", wall: "#d9534f", top: "#ff8a80", edge: "#8a2a26", dots: true },
      rows: [
        "#################",
        "#...............#",
        "#...............#",
        "#...##.....##...#",
        "#...##.....##...#",
        "#..S............#",
        "#.......#.......#",
        "#......###......#",
        "#.......#.......#",
        "#...............#",
        "#...##.....##...#",
        "#...##.....##...#",
        "#...............#",
        "#...............#",
        "#################"
      ] },
    { id: "portal", name: "ประตูมิติ", icon: "🌀", wrap: false, stars: [25, 55, 90],
      theme: { a: "#ddd0ff", b: "#cfbfff", wall: "#5a3fa0", top: "#8a6ad8", edge: "#2e1d60" },
      rows: [
        "#################",
        "#...............#",
        "#.A...........B.#",
        "#...............#",
        "#.......#.......#",
        "#.......#.......#",
        "#.......#.......#",
        "#.......#.......#",
        "#.......#.......#",
        "#.......#.......#",
        "#.......#.......#",
        "#...S...........#",
        "#.b...........a.#",
        "#...............#",
        "#################"
      ] },
    { id: "castle", name: "เขาวงกตปราสาท", icon: "🏰", wrap: false, stars: [30, 60, 95],
      theme: { a: "#e8e2f2", b: "#dad2ea", wall: "#6b6480", top: "#9a92b0", edge: "#3e384f" },
      rows: [
        "###################",
        "#.................#",
        "#..#####...#####..#",
        "#..#...........#..#",
        "#..#...........#..#",
        "#.................#",
        "#......#####......#",
        "#..S..............#",
        "#......#####......#",
        "#.................#",
        "#..#...........#..#",
        "#..#...........#..#",
        "#..#####...#####..#",
        "#.................#",
        "###################"
      ] },
    { id: "lake", name: "ทะเลสาบจันทร์", icon: "🌙", wrap: true, stars: [30, 65, 100],
      theme: { a: "#2f527f", b: "#2a4a75", wall: "#5a5478", top: "#7e78a0", edge: "#2a2640", water: "#1d6fc0", night: true },
      rows: [
        "...................",
        "..S................",
        "...#...........#...",
        "...................",
        ".......~~~~~.......",
        ".....~~~~~~~~~.....",
        ".....~~~~~~~~~.....",
        ".....~~~~~~~~~.....",
        ".....~~~~~~~~~.....",
        ".....~~~~~~~~~.....",
        ".......~~~~~.......",
        "...................",
        "...#...........#...",
        "...................",
        "..................."
      ] }
  ];
  const MAP_BY_ID = Object.fromEntries(MAPS.map(m => [m.id, m]));

  // What there is to eat: a fruit is always on the board, the golden star
  // now and then for a while.
  const FRUITS = [
    { id: "cherry", emoji: "🍒", points: 1, weight: 60 },
    { id: "strawberry", emoji: "🍓", points: 2, weight: 30 },
    { id: "grape", emoji: "🍇", points: 3, weight: 10 }
  ];
  const BONUS = { emoji: "🌟", points: 5, life: 45 };
  const POWERS = [
    { id: "shield", emoji: "🛡️", name: "โล่", text: "ชนครั้งต่อไปจะหลบให้อัตโนมัติ" },
    { id: "ghost", emoji: "👻", name: "ผีน้อย", text: "ทะลุตัวเองได้ชั่วครู่", ticks: 60 },
    { id: "slow", emoji: "🐢", name: "เต่า", text: "ช้าลงชั่วครู่", ticks: 60 },
    { id: "scissors", emoji: "✂️", name: "กรรไกร", text: "ตัดหางให้สั้นลงหนึ่งในสาม" }
  ];
  const POWER_BY_ID = Object.fromEntries(POWERS.map(p => [p.id, p]));
  const POWER_LIFE = 55;

  // The snake's looks, opened by the stars gathered across the boards.
  const SKINS = [
    { id: "pink", name: "ชมพูพูพ้า", need: 0, colors: ["#ff8cc6", "#ff4f9a"] },
    { id: "mint", name: "มิ้นต์สดใส", need: 4, colors: ["#8dffd6", "#1fc08a"] },
    { id: "gold", name: "ทองคำ", need: 9, colors: ["#fff27a", "#ffa51f"] },
    { id: "rainbow", name: "สายรุ้ง", need: 15, rainbow: true, colors: ["#ff7ab8", "#7fd8ff"] }
  ];
  const skinsFor = (totalStars) => SKINS.filter(s => totalStars >= s.need).map(s => s.id);

  // ---- The boards, read once ----
  const BOARDS = {};
  function board(id) {
    if (BOARDS[id]) return BOARDS[id];
    const map = MAP_BY_ID[id];
    if (!map) throw new Error(`no board ${id}`);
    const h = map.rows.length, w = map.rows[0].length;
    const block = new Uint8Array(w * h), water = new Uint8Array(w * h), portal = new Int32Array(w * h).fill(-1);
    const ends = {};
    let start = null;
    map.rows.forEach((row, y) => {
      if (row.length !== w) throw new Error(`board ${id}: row ${y} is ${row.length} wide, not ${w}`);
      [...row].forEach((ch, x) => {
        const i = y * w + x;
        if (ch === "#") block[i] = 1;
        else if (ch === "~") { block[i] = 1; water[i] = 1; }
        else if (ch === "S") start = [x, y];
        else if (/[ABab]/.test(ch)) (ends[ch.toUpperCase()] ||= []).push(i);
      });
    });
    const pairs = [];
    for (const [label, cells] of Object.entries(ends)) {
      if (cells.length !== 2) throw new Error(`board ${id}: portal ${label} needs two ends`);
      portal[cells[0]] = cells[1]; portal[cells[1]] = cells[0];
      pairs.push({ label, cells });
    }
    BOARDS[id] = { id, w, h, wrap: map.wrap, block, water, portal, pairs, start };
    return BOARDS[id];
  }

  // ---- A game ----
  // A seeded random source, its seed kept in the state.
  function rnd(state) {
    let t = (state.seed = (state.seed + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function create(mapId, seed = 1) {
    const B = board(mapId);
    const [sx, sy] = B.start;
    const state = {
      map: mapId, seed: seed >>> 0 || 1, tick: 0,
      snake: [[sx, sy], [sx - 1, sy], [sx - 2, sy]], dir: "right", queue: [],
      grow: 0, score: 0, eaten: 0, alive: true, won: false, cause: null,
      food: null, bonus: null, power: null, shield: false, ghost: 0, slow: 0
    };
    state.food = spawnFruit(state);
    return state;
  }
  const idx = (B, x, y) => y * B.w + x;
  const opposite = (a, b) => DIRS[a][0] === -DIRS[b][0] && DIRS[a][1] === -DIRS[b][1];
  // Turn: queued for the coming ticks (two at most), never straight back.
  function turn(state, dir) {
    if (!DIRS[dir] || !state.alive) return false;
    const last = state.queue.length ? state.queue[state.queue.length - 1] : state.dir;
    if (dir === last || opposite(dir, last) || state.queue.length >= 2) return false;
    state.queue.push(dir);
    return true;
  }
  // Where a step from (x, y) lands: through the edge on a wrapping board,
  // through a portal; null off the edge of a board that doesn't wrap.
  function ahead(state, x, y, dir) {
    const B = board(state.map), [dx, dy] = DIRS[dir];
    let nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= B.w || ny >= B.h) {
      if (!B.wrap) return null;
      nx = (nx + B.w) % B.w; ny = (ny + B.h) % B.h;
    }
    const through = B.portal[idx(B, nx, ny)];
    if (through >= 0) return { x: through % B.w, y: Math.floor(through / B.w), portal: true };
    return { x: nx, y: ny, portal: false };
  }
  // The cells the body will fill after this tick (the tail leaves its cell
  // unless the snake is growing).
  function bodyAfter(state) {
    const B = board(state.map), cells = new Set();
    const keep = state.grow > 0 ? state.snake.length : state.snake.length - 1;
    for (let i = 0; i < keep; i++) cells.add(idx(B, state.snake[i][0], state.snake[i][1]));
    return cells;
  }
  // Would the head crash moving that way?
  function crash(state, dir, body = bodyAfter(state)) {
    const [x, y] = state.snake[0], to = ahead(state, x, y, dir), B = board(state.map);
    if (!to) return "wall";
    const i = idx(B, to.x, to.y);
    if (B.block[i]) return B.water[i] ? "water" : "wall";
    if (state.ghost <= 0 && body.has(i)) return "self";
    return null;
  }
  // how many cells can be reached from (x, y) without crossing the body
  function room(state, x, y, body) {
    const B = board(state.map), seen = new Uint8Array(B.w * B.h), todo = [[x, y]];
    seen[idx(B, x, y)] = 1;
    let n = 0;
    while (todo.length && n < 400) {
      const [cx, cy] = todo.pop();
      n++;
      for (const d of DIR_NAMES) {
        const to = ahead({ map: state.map }, cx, cy, d);
        if (!to) continue;
        const i = idx(B, to.x, to.y);
        if (seen[i] || B.block[i] || body.has(i)) continue;
        seen[i] = 1;
        todo.push([to.x, to.y]);
      }
    }
    return n;
  }
  // free cells for something new to appear on
  function freeCells(state) {
    const B = board(state.map), taken = new Uint8Array(B.w * B.h);
    for (const [x, y] of state.snake) taken[idx(B, x, y)] = 1;
    for (const thing of [state.food, state.bonus, state.power]) if (thing) taken[idx(B, thing.x, thing.y)] = 1;
    const out = [];
    for (let i = 0; i < B.w * B.h; i++) if (!taken[i] && !B.block[i] && B.portal[i] < 0) out.push(i);
    return out;
  }
  function spot(state) {
    const B = board(state.map), cells = freeCells(state);
    if (!cells.length) return null;
    const i = cells[Math.floor(rnd(state) * cells.length)];
    return { x: i % B.w, y: Math.floor(i / B.w) };
  }
  function spawnFruit(state) {
    const at = spot(state);
    if (!at) return null;
    let r = rnd(state) * FRUITS.reduce((a, f) => a + f.weight, 0), kind = FRUITS[0];
    for (const f of FRUITS) { r -= f.weight; if (r < 0) { kind = f; break; } }
    return { ...at, kind: kind.id };
  }

  // One tick: the snake moves a cell. Returns what happened, for sounds and
  // sparkles: { type: "move" | "portal" | "eat" | "bonus" | "power" |
  // "shield" | "bonus-gone" | "power-gone" | "die" | "full", ... }.
  function step(state) {
    const events = [];
    if (!state.alive) return events;
    state.tick++;
    while (state.queue.length) {
      const next = state.queue.shift();
      if (!opposite(next, state.dir)) { state.dir = next; break; }
    }
    const body = bodyAfter(state);
    let why = crash(state, state.dir, body);
    if (why && state.shield) {
      // the shield turns the snake aside, to the side with the most room
      const [x, y] = state.snake[0];
      let best = null;
      for (const d of DIR_NAMES) {
        if (d === state.dir || opposite(d, state.dir) || crash(state, d, body)) continue;
        const to = ahead(state, x, y, d), space = room(state, to.x, to.y, body);
        if (!best || space > best.space) best = { d, space };
      }
      if (best) { state.dir = best.d; state.shield = false; why = null; events.push({ type: "shield" }); }
    }
    if (why) {
      state.alive = false;
      state.cause = why;
      events.push({ type: "die", cause: why });
      return events;
    }
    const [x, y] = state.snake[0], to = ahead(state, x, y, state.dir);
    state.snake.unshift([to.x, to.y]);
    if (state.grow > 0) state.grow--;
    else state.snake.pop();
    events.push({ type: to.portal ? "portal" : "move" });
    if (state.ghost > 0) state.ghost--;
    if (state.slow > 0) state.slow--;
    const on = (thing) => thing && thing.x === to.x && thing.y === to.y;
    if (on(state.food)) {
      const fruit = FRUITS.find(f => f.id === state.food.kind);
      state.score += fruit.points;
      state.eaten++;
      state.grow++;
      events.push({ type: "eat", fruit: fruit.id, points: fruit.points, x: to.x, y: to.y });
      state.food = spawnFruit(state);
      if (!state.food) { state.alive = false; state.won = true; events.push({ type: "full" }); return events; }
      if (!state.bonus && state.eaten >= 2 && rnd(state) < .25) { const at = spot(state); if (at) state.bonus = { ...at, until: state.tick + BONUS.life }; }
      if (!state.power && state.eaten >= 3 && rnd(state) < .2) {
        const kinds = POWERS.filter(p => !(p.id === "shield" && state.shield) && !(p.id === "scissors" && state.snake.length < 9));
        const at = spot(state);
        if (at && kinds.length) state.power = { ...at, kind: kinds[Math.floor(rnd(state) * kinds.length)].id, until: state.tick + POWER_LIFE };
      }
    }
    if (on(state.bonus)) {
      state.score += BONUS.points;
      state.grow++;
      events.push({ type: "bonus", points: BONUS.points, x: to.x, y: to.y });
      state.bonus = null;
    }
    if (on(state.power)) {
      const kind = state.power.kind;
      state.power = null;
      if (kind === "shield") state.shield = true;
      else if (kind === "ghost") state.ghost = POWER_BY_ID.ghost.ticks;
      else if (kind === "slow") state.slow = POWER_BY_ID.slow.ticks;
      else if (kind === "scissors") { const keep = Math.max(3, Math.ceil(state.snake.length * 2 / 3)); state.snake.length = keep; state.grow = 0; }
      events.push({ type: "power", kind, x: to.x, y: to.y });
    }
    if (state.bonus && state.tick >= state.bonus.until) { state.bonus = null; events.push({ type: "bonus-gone" }); }
    if (state.power && state.tick >= state.power.until) { state.power = null; events.push({ type: "power-gone" }); }
    return events;
  }

  // How long a tick lasts (ms): quicker on the later boards and as the snake
  // eats; the tortoise slows it down.
  function interval(state) {
    const i = Math.max(0, MAPS.findIndex(m => m.id === state.map));
    const base = Math.max(80, 160 - 4 * i - 3 * state.eaten);
    return state.slow > 0 ? Math.round(base * 1.6) : base;
  }

  // ---- Stars and rewards ----
  const starsFor = (mapId, score) => MAP_BY_ID[mapId].stars.filter(s => score >= s).length;
  // A board opens once the one before it has a star.
  const isOpen = (mapId, stars = {}) => { const i = MAPS.findIndex(m => m.id === mapId); return i === 0 || (i > 0 && (stars[MAPS[i - 1].id] || 0) > 0); };
  // Coins every game (more on the later boards); five gems for each star
  // gained for the first time; star dust and ore for the card battles the
  // first time a board gets a star.
  function rewardFor(mapId, score, stars, before = 0) {
    const i = Math.max(0, MAPS.findIndex(m => m.id === mapId));
    const first = before === 0 && stars > 0;
    return { coins: Math.round(10 + score * (3 + i * .5)), gems: Math.max(0, stars - before) * 5, dust: first ? 3 : 0, ore: first ? 5 : 0 };
  }

  return {
    DIRS, MAPS, MAP_BY_ID, FRUITS, BONUS, POWERS, POWER_BY_ID, SKINS,
    board, create, turn, ahead, crash, room, step, interval, starsFor, isOpen, rewardFor, skinsFor, freeCells, rnd
  };
});
