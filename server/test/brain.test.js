// The puzzle rooms (dist/brain-engine.js): lanterns, pipes, sweet sudoku,
// sweet sums and the sliding picture; every level solvable, hints, stars,
// and the save.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { cleanSave, mergeSave } from "../src/merge.js";

const K = createRequire(import.meta.url)("../../dist/brain-engine.js");
const types = (events) => events.map(e => e.type);
const all = (room) => Array.from({ length: K.LEVELS }, (_, i) => K.create(room, i + 1));
const play = (st) => { const s = K.clone(st); for (const step of K.solve(s)) K.act(s, step.act, ...step.args); return s; };

test("brain: five rooms of twenty, four grades, sweets and pictures", () => {
  assert.deepEqual(K.ROOMS.map(r => r.id), ["lights", "pipes", "sudoku", "math", "slide"]);
  assert.ok(K.ROOMS.every(r => r.name && r.icon));
  assert.equal(K.LEVELS, 20);
  assert.deepEqual(K.TIERS.slice(1).map(t => [t.from, t.to]), [[1, 5], [6, 10], [11, 15], [16, 20]]);
  assert.deepEqual([1, 5, 6, 10, 11, 15, 16, 20].map(K.tierOf), [1, 1, 2, 2, 3, 3, 4, 4]);
  assert.equal(K.SWEETS.length, 14);
  assert.equal(new Set(K.PICTURES.map(p => p.id)).size, K.PICTURES.length);
  assert.equal(K.levelOf("lights", 0), null);
  assert.equal(K.levelOf("lights", 21), null);
  assert.equal(K.levelOf("nope", 1), null);
  // the same puzzle every time
  for (const R of K.ROOMS) assert.deepEqual(K.create(R.id, 7), K.create(R.id, 7));
});

test("lights: a tap flips the lantern and those beside it; every level lights up in the fewest taps", () => {
  const st = K.create("lights", 1);
  const before = st.on.slice();
  const events = K.press(st, 4);
  assert.equal(events[0].type, "press");
  assert.deepEqual(events[0].cells.sort(), [1, 3, 4, 5, 7]);
  for (let i = 0; i < 9; i++) assert.equal(st.on[i], [1, 3, 4, 5, 7].includes(i) ? 1 - before[i] : before[i]);
  assert.equal(st.moves, 1);
  // the fewest taps, over GF(2): a single tap undone is one tap
  const one = Array(25).fill(1);
  for (const j of K.neighbours(5, 12)) one[j] = 0;
  assert.deepEqual(K.lightsSolve(5, one).map((v, i) => v ? i : -1).filter(i => i >= 0), [12]);
  let lastSize = 0;
  for (const s of all("lights")) {
    assert.ok(s.n >= lastSize);
    lastSize = s.n;
    const level = K.levelOf("lights", s.level);
    assert.ok(!s.on.every(Boolean), `level ${s.level} starts lit`);
    assert.ok(s.par >= level.presses - 1 && s.par <= level.presses, `level ${s.level} par ${s.par}`);
    const done = play(s);
    assert.ok(done.won);
    assert.equal(done.moves, s.par);
    assert.equal(K.starsFor(done), 3);
  }
  // a hint taps a right lantern, not counted, a star off
  const h = K.create("lights", 12), par = h.par;
  assert.deepEqual(types(K.hint(h)).slice(0, 1), ["hint"]);
  assert.equal(h.moves, 0);
  assert.equal(h.hints, 1);
  assert.equal(K.solve(h).length, par - 1);
  const won = play(h);
  assert.ok(won.won);
  assert.equal(K.starsFor(won), 2);
});

test("pipes: a tree over the whole grid, every flower a leaf; turning the pieces right waters them all", () => {
  assert.equal(K.turnCW(1), 2);
  assert.equal(K.turnCW(8), 1);
  assert.equal(K.turnsTo(5, 10), 1);   // a straight pipe, either way round
  assert.equal(K.turnsTo(5, 5), 0);
  assert.equal(K.turnsTo(3, 9), 3);
  for (const s of all("pipes")) {
    const N = s.n * s.n;
    // the answer: every cell joined, N - 1 joints, both sides agree, no crossings
    let joints = 0;
    for (let i = 0; i < N; i++) {
      const m = s.sol[i];
      assert.ok(m > 0 && m !== 15, `level ${s.level} cell ${i}`);
      if (m & 2) { assert.ok(i % s.n < s.n - 1 && (s.sol[i + 1] & 8)); joints++; }
      if (m & 4) { assert.ok(i + s.n < N && (s.sol[i + s.n] & 1)); joints++; }
      if ((m & 1) && i < s.n) assert.fail("open to the top edge");
      if ((m & 8) && i % s.n === 0) assert.fail("open to the left edge");
    }
    assert.equal(joints, N - 1);
    const answer = { ...K.clone(s), cur: s.sol.slice() };
    assert.ok(K.wetOf(answer).every(Boolean), "the answer waters every cell");
    assert.deepEqual(s.flowers, [...Array(N).keys()].filter(i => i !== s.src && [1, 2, 4, 8].includes(s.sol[i])));
    assert.equal(s.cur[s.src], s.sol[s.src]);
    assert.ok(!s.flowers.every(f => s.wet[f]));
    assert.ok(s.par >= Math.ceil(N * .55));
    const done = play(s);
    assert.ok(done.won);
    assert.equal(done.moves, s.par);
  }
  // the well never turns; a turn counts; blooming as the water comes
  const s = K.create("pipes", 1);
  assert.deepEqual(K.turn(s, s.src), []);
  const cell = s.cur.findIndex((m, i) => i !== s.src && K.turnsTo(m, s.sol[i]) > 0);
  K.turn(s, cell);
  assert.equal(s.moves, 1);
  // hints fix pieces out from the well, without moves
  const h = K.create("pipes", 9);
  let blooms = 0;
  for (let k = 0; k < K.HINTS; k++) { const ev = K.hint(h); assert.equal(ev[0].type, "hint"); blooms += ev.filter(e => e.type === "bloom").length; }
  assert.deepEqual(K.hint(h), []);
  assert.equal(h.moves, 0);
  assert.ok(K.solve(h).length < K.solve(K.create("pipes", 9)).length);
  assert.equal(K.starsFor(play(h)), 1);
});

test("sudoku: a true answer, clues down to the grade, and singles alone find the rest", () => {
  const sizes = [];
  for (const s of all("sudoku")) {
    const n = s.n, { units } = K.unitsOf(n);
    sizes.push(n);
    for (const u of units) assert.equal(new Set(u.map(i => s.sol[i])).size, n);
    const given = s.grid.filter(v => v >= 0).length;
    assert.ok(given <= K.levelOf("sudoku", s.level).givens + 1, `level ${s.level} has ${given} clues`);
    s.grid.forEach((v, i) => { if (v >= 0) assert.equal(v, s.sol[i]); });
    assert.deepEqual(K.sudokuLogic(n, s.grid), s.sol);
    assert.equal(new Set(s.sweets).size, n);
    const done = play(s);
    assert.ok(done.won);
    assert.equal(K.starsFor(done), 3);
  }
  assert.deepEqual([...new Set(sizes)], [4, 6]);
  // a wrong sweet costs a heart and stays out; three and it is lost
  const s = K.create("sudoku", 10);
  const empty = s.grid.findIndex(v => v < 0), wrong = (s.sol[empty] + 1) % s.n;
  assert.deepEqual(types(K.place(s, empty, wrong)), ["wrong"]);
  assert.equal(s.grid[empty], -1);
  assert.equal(s.hearts, K.HEARTS - 1);
  assert.deepEqual(K.place(s, s.grid.findIndex(v => v >= 0), 0), []);   // a clue stays
  assert.equal(types(K.place(s, empty, s.sol[empty]))[0], "place");
  const two = play(s);
  assert.equal(K.starsFor(two), 2);
  const lose = K.create("sudoku", 10), at = lose.grid.findIndex(v => v < 0);
  K.place(lose, at, (lose.sol[at] + 1) % lose.n);
  K.place(lose, at, (lose.sol[at] + 2) % lose.n);
  assert.deepEqual(types(K.place(lose, at, (lose.sol[at] + 3) % lose.n)), ["wrong", "lose"]);
  assert.ok(lose.lost && lose.over);
  // a hint fills a cell that singles settle
  const h = K.create("sudoku", 18), ev = K.hint(h);
  assert.equal(ev[0].type, "hint");
  assert.equal(h.grid[ev[0].cell], h.sol[ev[0].cell]);
  assert.equal(h.hints, 1);
});

test("math: each line brings in one new sweet; times before plus; three questions a puzzle", () => {
  const values = [2, 3, 4, 5];
  const line = (...p) => p.map(x => typeof x === "number" ? { s: x } : { op: x });
  assert.equal(K.evaluate(line(0, "+", 1, "×", 2), values), 14);
  assert.equal(K.evaluate(line(0, "×", 1, "−", 2, "+", 3), values), 7);
  assert.equal(K.evaluate(line(3, "−", 1, "×", 2, "+", 0), values), -5);
  for (const s of all("math")) {
    assert.equal(s.questions.length, 3);
    for (const q of s.questions) {
      const seen = new Set();
      for (const l of q.lines) {
        const fresh = [...new Set(l.tokens.filter(t => "s" in t).map(t => t.s))].filter(x => !seen.has(x));
        assert.equal(fresh.length, 1, `level ${s.level}: each line one new sweet`);
        fresh.forEach(x => seen.add(x));
        assert.equal(l.result, K.evaluate(l.tokens, q.values));
        assert.ok(l.result >= 0);
      }
      assert.equal(seen.size, q.slots);
      assert.equal(q.answer, K.evaluate(q.ask, q.values));
      assert.ok(q.answer >= 0 && q.answer <= 999);
      assert.equal(new Set(q.values).size, q.slots);
      assert.equal(new Set(q.sweets).size, q.slots);
      if (s.tier === 1) assert.ok([...q.lines.flatMap(l => l.tokens), ...q.ask].every(t => !t.op || t.op === "+"));
      if (s.tier === 4) assert.equal(q.slots, 4);
    }
    assert.ok(play(s).won);
  }
  const s = K.create("math", 12);
  assert.deepEqual(types(K.answer(s, s.questions[0].answer + 1)), ["wrong"]);
  assert.equal(s.hearts, 2);
  assert.deepEqual(types(K.answer(s, s.questions[0].answer)), ["right", "next"]);
  assert.equal(s.q, 1);
  // hints show the sweets' values in order
  const ev = K.hint(s);
  assert.deepEqual(ev, [{ type: "hint", slot: 0, value: s.questions[1].values[0] }]);
  assert.deepEqual(s.shown[1], [0]);
  K.answer(s, s.questions[1].answer);
  assert.deepEqual(types(K.answer(s, s.questions[2].answer)), ["right", "win"]);
  assert.equal(K.starsFor(s), 1);   // a mistake and a hint
});

test("slide: every 3 x 3 board's distance known; levels sit at their depth; the way back is found", () => {
  const T = K.slideTable();
  assert.equal(T.starts[T.starts.length - 1], 181440);
  assert.equal(T.starts.length - 2, 31);   // the hardest 3 x 3 takes 31
  for (const s of all("slide")) {
    const N = s.n * s.n, level = K.levelOf("slide", s.level);
    assert.deepEqual([...s.board].sort((a, b) => a - b), [...Array(N).keys()]);
    if (s.n === 3) { assert.equal(T.dist[K.rank9(s.board)], level.depth); assert.equal(s.par, level.depth); }
    else { assert.ok(s.par <= level.depth && s.par >= level.depth * .6); assert.equal(K.slideSearch(4, s.board).moves, s.par); }
    const done = play(s);
    assert.ok(done.won);
    assert.equal(done.moves, s.par);
    assert.equal(K.starsFor(done), 3);
  }
  // a tap in line with the gap slides the pieces between, a move each
  const s = K.create("slide", 1);
  s.board = [8, 0, 1, 3, 4, 2, 6, 7, 5];
  const ev = K.slide(s, 2);
  assert.equal(ev[0].type, "slide");
  assert.equal(ev[0].moved.length, 2);
  assert.deepEqual(s.board, [0, 1, 8, 3, 4, 2, 6, 7, 5]);
  assert.equal(s.moves, 2);
  assert.deepEqual(K.slide(s, 4), []);   // not in line
  K.slide(s, 5); K.slide(s, 8);
  assert.ok(s.won);
  // a hint takes the board a step nearer, not counted
  const h = K.create("slide", 14), d = T.dist[K.rank9(h.board)];
  K.hint(h);
  assert.equal(T.dist[K.rank9(h.board)], d - 1);
  assert.equal(h.moves, 0);
  const big = K.create("slide", 18);
  K.hint(big);
  assert.equal(K.slideSearch(4, big.board).moves, big.par - 1);
});

test("stars by moves against the fewest, or by mistakes; rewards", () => {
  const s = K.create("lights", 13), g = K.goalsFor(s);
  assert.ok(g.three >= s.par && g.two > g.three);
  s.moves = g.three; assert.equal(K.starsFor(s), 3);
  s.moves = g.three + 1; assert.equal(K.starsFor(s), 2);
  s.moves = g.two + 1; assert.equal(K.starsFor(s), 1);
  s.moves = 0; s.hints = 3; assert.equal(K.starsFor(s), 1);
  assert.equal(K.goalsFor(K.create("sudoku", 1)), null);
  const m = K.create("math", 1);
  m.mistakes = 2; assert.equal(K.starsFor(m), 1);
  assert.deepEqual(K.rewardFor(K.levelOf("pipes", 10), true, 3, 0), { coins: 55, gems: 10, dust: 2, ore: 3 });
  assert.deepEqual(K.rewardFor(K.levelOf("pipes", 10), false, 3, 3), { coins: 28, gems: 0, dust: 0, ore: 0 });
});

test("merge: the puzzle rooms keep each puzzle's best stars", () => {
  const device = (brain) => ({ best: 1, points: 1, coins: 0, plays: 1, wins: 0, cleared: [], shop: { owned: [], items: {}, petLevels: {}, bring: {} }, brain });
  const a = mergeSave(null, cleanSave(device({ lights: { 1: 3, 2: 1 }, math: { 4: 2 } })), 0);
  const b = mergeSave(a, cleanSave(device({ lights: { 2: 2 }, slide: { 1: 9 }, nope: { 1: 3 } })), 0);
  assert.deepEqual(b.brain, { lights: { 1: 3, 2: 2 }, pipes: {}, sudoku: {}, math: { 4: 2 }, slide: { 1: 3 } });
});
