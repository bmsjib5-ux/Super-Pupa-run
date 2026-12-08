// The snake (dist/snake-engine.js): the boards, moving and turning, edges,
// walls, portals, eating, the golden star, the helpers, stars and rewards,
// and the save.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { cleanSave, mergeSave } from "../src/merge.js";

const S = createRequire(import.meta.url)("../../dist/snake-engine.js");
const DIRS = Object.keys(S.DIRS);

// a game on a board with the snake laid out as given (head first) and the
// fruit put out of the way unless placed
function laid(mapId, cells, dir = "right", extra = {}) {
  const st = S.create(mapId, 7);
  st.snake = cells.map(c => c.slice());
  st.dir = dir;
  st.food = extra.food || { x: 0, y: 0, kind: "cherry" };
  Object.assign(st, extra);
  return st;
}

// A careful player: the shortest safe way to a treat, else the most room.
function choose(state) {
  const B = S.board(state.map), [hx, hy] = state.snake[0];
  const body = new Set(state.snake.slice(0, -1).map(([x, y]) => y * B.w + x));
  const goals = [state.food, state.bonus, state.power].filter(Boolean).map(g => g.y * B.w + g.x);
  const first = new Map(), todo = [];
  for (const d of DIRS) {
    if (S.crash(state, d)) continue;
    const to = S.ahead(state, hx, hy, d), i = to.y * B.w + to.x;
    if (first.has(i)) continue;
    first.set(i, d); todo.push(i);
  }
  let target = null;
  for (let k = 0; k < todo.length; k++) {
    const i = todo[k];
    if (goals.includes(i)) { target = i; break; }
    for (const d of DIRS) {
      const to = S.ahead(state, i % B.w, Math.floor(i / B.w), d);
      if (!to) continue;
      const j = to.y * B.w + to.x;
      if (first.has(j) || B.block[j] || body.has(j)) continue;
      first.set(j, first.get(i)); todo.push(j);
    }
  }
  const options = DIRS.filter(d => !S.crash(state, d)).map(d => { const to = S.ahead(state, hx, hy, d); return { d, room: S.room(state, to.x, to.y, body) }; });
  if (!options.length) return state.dir;
  if (target != null) {
    const o = options.find(o => o.d === first.get(target));
    if (o && o.room >= Math.min(state.snake.length + 2, Math.max(...options.map(o => o.room)))) return o.d;
  }
  return options.sort((a, b) => b.room - a.room)[0].d;
}
function play(mapId, seed, maxTicks = 4000) {
  const st = S.create(mapId, seed);
  while (st.alive && st.tick < maxTicks) { const d = choose(st); if (d !== st.dir) S.turn(st, d); S.step(st); }
  return st;
}

test("snake: six boards, read from their pictures, each with room to start and ids the save can keep", () => {
  assert.equal(S.MAPS.length, 6);
  for (const m of S.MAPS) {
    const B = S.board(m.id);
    assert.ok(/^[a-z0-9]{1,30}$/.test(m.id), m.id);
    assert.ok(B.start, `${m.id} start`);
    const st = S.create(m.id, 1);
    // the body on grass, three cells clear ahead
    for (const [x, y] of st.snake) assert.equal(B.block[y * B.w + x], 0, `${m.id} body`);
    let probe = { ...st, snake: st.snake.map(c => c.slice()), queue: [] };
    for (let k = 0; k < 3; k++) { assert.equal(S.crash(probe, "right"), null, `${m.id} ahead ${k}`); S.step(probe); probe.food = null; }
    assert.ok(m.stars[0] < m.stars[1] && m.stars[1] < m.stars[2]);
    assert.ok(S.freeCells(st).length > 120, `${m.id} is roomy`);
  }
  assert.equal(S.board("portal").pairs.length, 2);
  assert.ok(S.board("garden").wrap && !S.board("fence").wrap);
});

test("snake: it moves a cell a tick, turns as asked (two turns queued at most), never straight back", () => {
  const st = S.create("fence", 3);
  const [x, y] = st.snake[0];
  S.step(st);
  assert.deepEqual(st.snake[0], [x + 1, y]);
  assert.equal(st.snake.length, 3);
  assert.equal(S.turn(st, "left"), false, "no going back");
  assert.equal(S.turn(st, "right"), false, "already that way");
  assert.ok(S.turn(st, "up"));
  assert.ok(S.turn(st, "left"));
  assert.equal(S.turn(st, "down"), false, "two at most");
  S.step(st);
  assert.deepEqual(st.snake[0], [x + 1, y - 1]);
  S.step(st);
  assert.deepEqual(st.snake[0], [x, y - 1]);
});

test("snake: round the edge on a wrapping board, into the fence or the water on others, into itself", () => {
  const wrap = laid("garden", [[14, 5], [13, 5], [12, 5]]);
  S.step(wrap);
  assert.deepEqual(wrap.snake[0], [0, 5]);
  const fence = laid("fence", [[15, 5], [14, 5], [13, 5]]);
  const ev = S.step(fence);
  assert.equal(fence.alive, false);
  assert.deepEqual(ev, [{ type: "die", cause: "wall" }]);
  const lake = laid("lake", [[4, 6], [3, 6], [2, 6]]);
  S.step(lake);
  assert.equal(lake.cause, "water");
  // curled up: running into its own body ends it...
  const curl = laid("fence", [[5, 5], [5, 6], [6, 6], [6, 5], [6, 4]], "down");
  S.step(curl);
  assert.equal(curl.cause, "self");
  // ...but the cell the tail is leaving is free
  const chase = laid("fence", [[5, 5], [6, 5], [6, 6], [5, 6]], "down");
  S.step(chase);
  assert.ok(chase.alive);
  assert.deepEqual(chase.snake[0], [5, 6]);
});

test("snake: through a portal and out of its pair", () => {
  const B = S.board("portal"), [a, b] = B.pairs.find(p => p.label === "A").cells;
  const ax = a % B.w, ay = Math.floor(a / B.w);
  const st = laid("portal", [[ax - 1, ay], [ax - 2, ay], [ax - 3, ay]].map(([x, y]) => [x, y]));
  const ev = S.step(st);
  assert.deepEqual(ev[0], { type: "portal" });
  assert.deepEqual(st.snake[0], [b % B.w, Math.floor(b / B.w)]);
  S.step(st);
  assert.deepEqual(st.snake[0], [b % B.w + 1, Math.floor(b / B.w)]);
});

test("snake: fruit scores and grows it; a new fruit comes; the same seed plays the same game", () => {
  const st = laid("fence", [[5, 5], [4, 5], [3, 5]], "right", { food: { x: 6, y: 5, kind: "strawberry" } });
  const ev = S.step(st);
  assert.deepEqual(ev.find(e => e.type === "eat"), { type: "eat", fruit: "strawberry", points: 2, x: 6, y: 5 });
  assert.equal(st.score, 2);
  assert.equal(st.eaten, 1);
  assert.ok(st.food && !(st.food.x === 6 && st.food.y === 5));
  S.step(st);
  assert.equal(st.snake.length, 4);
  // nothing new appears on the snake, a wall or a portal
  const P = S.board("portal");
  for (let k = 0; k < 200; k++) {
    const g = S.create("portal", k + 1), i = g.food.y * P.w + g.food.x;
    assert.ok(!P.block[i] && P.portal[i] < 0 && !g.snake.some(([x, y]) => x === g.food.x && y === g.food.y));
  }
  const a = play("castle", 11, 300), b = play("castle", 11, 300);
  assert.deepEqual(a, b);
});

test("snake: the golden star stays a while; the helpers: shield, ghost, tortoise, scissors", () => {
  const st = laid("fence", [[5, 5], [4, 5], [3, 5]], "right", { bonus: { x: 7, y: 5, until: 3 } });
  S.step(st);
  const ev = S.step(st);
  assert.equal(ev.find(e => e.type === "bonus").points, S.BONUS.points);
  assert.equal(st.score, S.BONUS.points);
  const gone = laid("fence", [[5, 5], [4, 5], [3, 5]], "down", { bonus: { x: 12, y: 12, until: 2 } });
  S.step(gone);
  assert.deepEqual(S.step(gone).map(e => e.type), ["move", "bonus-gone"]);
  // the shield turns it aside from the fence (the corner leaves only down), once
  const shield = laid("fence", [[15, 1], [14, 1], [13, 1]], "right", { shield: true });
  const sev = S.step(shield);
  assert.ok(shield.alive && sev[0].type === "shield" && !shield.shield);
  assert.equal(shield.dir, "down");
  S.turn(shield, "right");
  S.step(shield);
  assert.equal(shield.alive, false);
  // the ghost goes through itself
  const ghost = laid("fence", [[5, 5], [5, 6], [6, 6], [6, 5], [6, 4]], "down", { ghost: 3 });
  S.step(ghost);
  assert.ok(ghost.alive);
  assert.equal(ghost.ghost, 2);
  // the tortoise slows the ticks; scissors cut a third off
  const slow = S.create("garden", 1), quick = S.interval(slow);
  slow.slow = 5;
  assert.equal(S.interval(slow), Math.round(quick * 1.6));
  const long = laid("fence", Array.from({ length: 12 }, (_, k) => [13 - k, 7]), "up", { power: { x: 13, y: 6, kind: "scissors", until: 99 } });
  const pev = S.step(long);
  assert.equal(pev.find(e => e.type === "power").kind, "scissors");
  assert.equal(long.snake.length, 8);
  // quicker on later boards and as it eats, never below 80 ms
  assert.ok(S.interval(S.create("lake", 1)) < S.interval(S.create("garden", 1)));
  const fed = S.create("lake", 1);
  fed.eaten = 500;
  assert.equal(S.interval(fed), 80);
});

test("snake: a careful player gets three stars on every board (and two most games), so each can be done", () => {
  for (const m of S.MAPS) {
    const scores = [1, 2, 3, 4, 5].map(seed => play(m.id, seed).score).sort((a, b) => a - b);
    assert.ok(scores[4] >= m.stars[2] && scores[2] >= m.stars[1], `${m.id}: ${scores}`);
  }
});

test("snake: stars, boards opening in turn, rewards and looks", () => {
  assert.equal(S.starsFor("garden", 19), 0);
  assert.equal(S.starsFor("garden", 20), 1);
  assert.equal(S.starsFor("garden", 80), 3);
  assert.ok(S.isOpen("garden", {}));
  assert.equal(S.isOpen("fence", {}), false);
  assert.ok(S.isOpen("fence", { garden: 1 }));
  assert.equal(S.isOpen("lake", { garden: 3, fence: 3, mushroom: 3, portal: 3 }), false);
  assert.deepEqual(S.rewardFor("garden", 30, 1, 0), { coins: 100, gems: 5, dust: 3, ore: 5 });
  assert.deepEqual(S.rewardFor("lake", 30, 1, 1), { coins: 175, gems: 0, dust: 0, ore: 0 });
  assert.deepEqual(S.rewardFor("fence", 80, 3, 1), { coins: 290, gems: 10, dust: 0, ore: 0 });
  assert.deepEqual(S.skinsFor(0), ["pink"]);
  assert.deepEqual(S.skinsFor(9), ["pink", "mint", "gold"]);
  assert.equal(S.skinsFor(18).length, S.SKINS.length);
});

test("merge: the snake keeps the best score and stars on each board and the most fruit eaten", () => {
  const device = (snake) => ({ best: 1, points: 1, coins: 0, plays: 1, wins: 0, cleared: [], shop: { owned: [], items: {}, petLevels: {}, bring: {} }, snake });
  const a = mergeSave(null, cleanSave(device({ best: { garden: 52, fence: 10 }, stars: { garden: 2 }, eaten: 40, skin: "gold" })), 0);
  const b = mergeSave(a, cleanSave(device({ best: { garden: 31, lake: 99 }, stars: { garden: 1, fence: 1, "bad key!": 3 }, eaten: 12 })), 0);
  assert.deepEqual(b.snake, { best: { garden: 52, fence: 10, lake: 99 }, stars: { garden: 2, fence: 1 }, eaten: 40 });
});
