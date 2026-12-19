// The sweet shop sort (dist/bakery-engine.js): picking from crates, orders
// and the tray, chains, helpers, the sixty levels, stars and the save.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { cleanSave, mergeSave } from "../src/merge.js";

const B = createRequire(import.meta.url)("../../dist/bakery-engine.js");

// a shop of crates given top layer first, with these orders to come
const shop = (crates, queue, open = 2) => B.create({ num: 1, open }, { crates: crates.map(c => (Array.isArray(c) ? { layers: c, lock: 0 } : c)), queue, time: 60 });
const types = (events) => events.map(e => e.type);

test("bakery: fourteen sweets and four customers, each its own", () => {
  assert.equal(B.SWEETS.length, 14);
  assert.equal(new Set(B.SWEETS.map(s => s.id)).size, 14);
  assert.ok(B.SWEETS.every(s => /^[a-z]+$/.test(s.id) && s.name && s.emoji));
  assert.equal(new Set(B.CUSTOMERS).size, 4);
});

test("bakery: a sweet goes to an order that wants it, else to the tray; three serve the order and the next customer comes", () => {
  const st = shop([[[0, 1, 0]], [[0, 2, 1]], [[1, 2, 2]]], [0, 1, 2]);
  assert.deepEqual(st.orders.map(o => o.kind), [0, 1]);
  assert.deepEqual(types(B.tap(st, 1, 2)), ["order"]);
  assert.deepEqual(types(B.tap(st, 1, 1)), ["tray"]);
  assert.deepEqual(st.tray, [2]);
  B.tap(st, 0, 0);
  B.tap(st, 0, 2);
  const ev = B.tap(st, 1, 0);
  assert.ok(types(ev).includes("served"));
  // order 0 served: the next customer wants 2, and the tray's 2 goes to them
  assert.equal(st.served, 1);
  assert.equal(st.orders[0].kind, 2);
  assert.equal(st.orders[0].have, 1);
  assert.deepEqual(st.tray, []);
  assert.ok(types(ev).includes("fromTray"));
  // nothing picked twice, nothing from an empty slot
  assert.deepEqual(B.tap(st, 1, 2), []);
  for (const [c, s] of [[0, 1], [2, 0], [2, 1], [2, 2]]) B.tap(st, c, s);
  assert.ok(st.won && st.over);
  assert.equal(st.served, 3);
});

test("bakery: the layer under shows once the top is empty; a full tray with nowhere to go ends it", () => {
  const st = shop([[[0, null, null], [1, 1, 1]], [[2, 3, 4]], [[0, 0, 2]]], [1, 0, 2, 3, 4], 1);
  st.trayCap = 2;
  const ev = B.tap(st, 0, 0);
  assert.deepEqual(types(ev), ["tray", "reveal"]);
  assert.deepEqual(B.picks(st).filter(([c]) => c === 0).length, 3);
  B.tap(st, 1, 0);
  assert.equal(st.tray.length, 2);
  const lose = B.tap(st, 1, 1);
  assert.deepEqual(types(lose), ["lose"]);
  assert.ok(st.lost && st.over);
  assert.equal(st.crates[1].layers[0][1], 3, "the sweet stays put");
});

test("bakery: a chained crate opens after enough orders; stuck when only chained crates are left", () => {
  const st = shop([[[0, 0, 0]], { layers: [[1, 1, 1]], lock: 1 }], [0, 1], 1);
  assert.equal(B.picks(st).some(([c]) => c === 1), false);
  B.tap(st, 0, 0); B.tap(st, 0, 1);
  const ev = B.tap(st, 0, 2);
  assert.ok(types(ev).includes("unlock"));
  assert.equal(B.picks(st).filter(([c]) => c === 1).length, 3);
  const stuck = shop([[[0, 0, 1]], { layers: [[0, 1, 1]], lock: 2 }], [0, 1], 1);
  B.tap(stuck, 0, 0); B.tap(stuck, 0, 1);
  const ev2 = B.tap(stuck, 0, 2);
  assert.ok(stuck.over && stuck.lost && types(ev2).includes("stuck"));
});

test("bakery: the helpers: one more tray place, a shuffle of what shows, a wand that fills the first order", () => {
  const st = shop([[[0, 1, 2], [3, 3, 3]], [[1, 2, 0]], [[1, 2, 0]]], [3, 0, 1, 2], 1);
  assert.ok(B.addSlot(st) && B.addSlot(st));
  assert.equal(B.addSlot(st), false);
  assert.equal(st.trayCap, B.TRAY + 2);
  const before = B.picks(st).map(([c, s]) => st.crates[c].layers[B.topOf(st.crates[c])][s]).sort();
  B.shuffle(st, B.random(5));
  const after = B.picks(st).map(([c, s]) => st.crates[c].layers[B.topOf(st.crates[c])][s]).sort();
  assert.deepEqual(after, before, "the same sweets, other places");
  // the wand reaches the hidden layer for the 3s
  const ev = B.magic(st);
  assert.equal(st.served, 1);
  assert.equal(ev.filter(e => e.type === "order" && e.magic).length, 3);
  assert.equal(st.crates[0].layers[1].every(x => x == null), true);
});

test("bakery: sixty levels, each dealt the same every time, a whole number of threes, and a way through within its tray", () => {
  let last = null;
  for (let n = 1; n <= B.LEVELS; n++) {
    const level = B.levelOf(n), d = B.deal(level), again = B.deal(level);
    assert.deepEqual(d, again, `level ${n}`);
    const count = {};
    for (const c of d.crates) for (const l of c.layers) for (const x of l) if (x != null) count[x] = (count[x] || 0) + 1;
    assert.ok(Object.values(count).every(v => v % B.NEED === 0), `level ${n} threes`);
    assert.ok(Object.keys(count).length <= level.kinds, `level ${n} kinds`);
    const orders = {};
    for (const k of d.queue) orders[k] = (orders[k] || 0) + B.NEED;
    assert.deepEqual(orders, count, `level ${n} orders match the sweets`);
    assert.equal(d.crates.length, level.crates);
    assert.ok(d.crates.every(c => c.layers.length <= level.depth));
    assert.equal(d.crates.filter(c => c.lock > 0).length, level.locks, `level ${n} chains`);
    // its way, played for real with the player's tray, wins and needs no more than `room`
    const st = B.create(level, d);
    let peak = 0;
    for (const [c, s] of d.plan) { assert.ok(B.tap(st, c, s).length, `level ${n} pick`); peak = Math.max(peak, st.tray.length); }
    assert.ok(st.won && peak <= level.room && level.room <= B.TRAY, `level ${n}: won ${st.won} peak ${peak}`);
    assert.ok(d.time > d.items, `level ${n} time`);
    if (last) assert.ok(level.kinds >= last.kinds && level.depth >= last.depth, `level ${n} grows`);
    last = level;
  }
  assert.ok(B.deal(B.levelOf(60)).items > 3 * B.deal(B.levelOf(1)).items);
  assert.equal(B.levelOf(45).open, 2);
});

test("bakery: four grades up to very hard: more of everything, less time, hidden layers, boards a plain player loses", () => {
  assert.deepEqual([1, 10, 11, 25, 26, 40, 41, 60].map(n => B.levelOf(n).tier), [1, 1, 2, 2, 3, 3, 4, 4]);
  assert.deepEqual(B.TIERS.slice(1).map(t => t.name), ["ง่าย", "ปกติ", "ยาก", "ยากมาก"]);
  for (let n = 1; n <= B.LEVELS; n++) {
    const lv = B.levelOf(n);
    assert.equal(lv.hidePeek, lv.tier === 4, `level ${n}`);
    if (lv.tier >= 3) assert.equal(lv.open, 2, `level ${n}`);
  }
  // less time for each sweet up the grades
  const perItem = (n) => { const lv = B.levelOf(n), d = B.deal(lv); return d.time / d.items; };
  assert.ok(perItem(5) > perItem(20) && perItem(20) > perItem(35) && perItem(35) > perItem(50));
  // a plain player wins nearly every easy level and next to no very hard one
  const avg = (from, to) => { let sum = 0; for (let n = from; n <= to; n++) { const lv = B.levelOf(n); sum += B.plainWins(lv, B.deal(lv)); } return sum / (to - from + 1); };
  const easy = avg(1, 10), normal = avg(11, 25), hard = avg(26, 40), very = avg(41, 60);
  assert.ok(easy >= .95 && normal > hard && hard > very && very <= .05, `${easy} ${normal} ${hard} ${very}`);
});

test("bakery: a customer out of patience walks out: a heart lost, their order to the end of the line with what it had", () => {
  const st = shop([[[0, 0, 1]], [[1, 1, 2]], [[2, 2, 0]]], [0, 1, 2], 2);
  assert.equal(st.hearts, B.HEARTS);
  B.tap(st, 0, 0);
  const ev = B.leave(st, 0);
  assert.deepEqual(types(ev), ["leave", "customer"]);
  assert.equal(st.hearts, B.HEARTS - 1);
  // the next in line (2) takes the place; the one who left waits at the end with 1 of 3
  assert.equal(st.orders[0].kind, 2);
  assert.deepEqual(st.queue, [{ kind: 0, have: 1, who: 0 }]);
  // served or not, they come back: 2 and 1 served, then 0 returns with its 1
  for (const [c, s] of [[1, 2], [2, 0], [2, 1]]) B.tap(st, c, s);
  for (const [c, s] of [[0, 2], [1, 0], [1, 1]]) B.tap(st, c, s);
  const back = st.orders.find(o => o && o.kind === 0);
  assert.equal(back.have, 1);
  B.tap(st, 0, 1); B.tap(st, 2, 2);
  assert.ok(st.won);
  // three walk out and the shop closes
  const sad = shop([[[0, 1, 2]], [[0, 1, 2]], [[0, 1, 2]]], [0, 1, 2], 1);
  B.leave(sad, 0); B.leave(sad, 0);
  assert.equal(sad.over, false);
  const last = B.leave(sad, 0);
  assert.ok(sad.lost && types(last).includes("lose"));
  assert.deepEqual(B.leave(sad, 0), []);
});

test("bakery: patience lets the way through, at the grade's pace, serve every customer in time", () => {
  for (const n of [1, 10, 11, 25, 26, 40, 41, 60]) {
    const level = B.levelOf(n), d = B.deal(level), st = B.create(level, d);
    assert.ok(d.patience >= 20 && d.patience < d.time, `level ${n} patience ${d.patience}`);
    for (const [c, s] of d.plan) for (const e of B.tap(st, c, s)) if (e.type === "served") assert.ok(e.waited * B.TIERS[level.tier].pace <= d.patience, `level ${n}`);
    assert.ok(st.won);
  }
  // the harder the grade, the quicker the pace
  assert.ok(B.TIERS[1].pace > B.TIERS[2].pace && B.TIERS[2].pace > B.TIERS[3].pace && B.TIERS[3].pace > B.TIERS[4].pace);
});

test("bakery: stars by the time left, and rewards", () => {
  assert.equal(B.starsFor(50, 100), 3);
  assert.equal(B.starsFor(30, 100), 2);
  assert.equal(B.starsFor(5, 100), 1);
  assert.deepEqual(B.rewardFor(B.levelOf(10), true, 3, 0), { coins: 70, gems: 20, dust: 3, ore: 5 });
  assert.deepEqual(B.rewardFor(B.levelOf(10), false, 2, 2), { coins: 35, gems: 0, dust: 0, ore: 0 });
});

test("merge: the sweet shop keeps each level's best stars", () => {
  const device = (bakery) => ({ best: 1, points: 1, coins: 0, plays: 1, wins: 0, cleared: [], shop: { owned: [], items: {}, petLevels: {}, bring: {} }, bakery });
  const a = mergeSave(null, cleanSave(device({ stars: { 1: 3, 2: 1 } })), 0);
  const b = mergeSave(a, cleanSave(device({ stars: { 2: 2, 3: 1, 4: 9 } })), 0);
  assert.deepEqual(b.bakery, { stars: { 1: 3, 2: 2, 3: 1, 4: 3 } });
});
