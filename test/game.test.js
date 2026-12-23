import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as G from '../docs/game.js';
import { Room, cleanName, readTime } from '../docs/room.js';
import { TRAITS, PRESETS, levelOf } from '../docs/traits.js';
import { FIRST, SECOND, randomName } from '../docs/names.js';
import { STRINGS, LANGUAGES, matchLanguage } from '../docs/strings.js';
import { CHANGES } from '../docs/changes.js';
import { solve, sortRack } from '../docs/solver.js';
import { sortedCells, putOnRack, ownCells, strips } from '../docs/rack.js';
import { think, newMind, STYLES } from '../worker/bot.js';
import { stamped } from '../stamp.js';

const rnd = n => Math.floor(Math.random() * n);
const J = 200, J2 = 201;
// T('r5') is the red 5, T("r5'") its twin.
const T = s => ('rbgm'.indexOf(s[0])) * 13 + parseInt(s.slice(1), 10) - 1 + (s.endsWith("'") ? 52 : 0);
const S = text => text.split(' ').map(x => (x === 'J' ? J : x === 'K' ? J2 : T(x)));
const points = text => G.readSet(S(text))?.points ?? null;

test('the tiles', () => {
  for (const [n, size, jokers] of [[2, 106, 2], [4, 106, 2], [5, 160, 4], [6, 160, 4]]) {
    const d = G.deck(n);
    assert.equal(d.length, size);
    assert.equal(new Set(d).size, size);
    assert.equal(d.filter(G.isJoker).length, jokers);
    const g = G.newGame(Array.from({ length: n }, (_, i) => 'p' + i), 0);
    assert.equal(g.pool.length, size - 14 * n);
    assert.equal(new Set([...g.pool, ...g.seats.flatMap(s => s.rack)]).size, size);
  }
});

test('runs and groups', () => {
  assert.equal(points('r1 r2 r3'), 6);
  assert.equal(points('r3 r1 r2'), 6, 'any order');
  assert.equal(points('r12 r13 r1'), null, 'no going around');
  assert.equal(points('r1 r2'), null);
  assert.equal(points('r1 b2 r3'), null);
  assert.equal(points("r5 r5' r6"), null);
  assert.equal(points('r7 b7 g7'), 21);
  assert.equal(points('r7 b7 g7 m7'), 28);
  assert.equal(points("r7 b7 g7 g7'"), null);
  assert.equal(points('r7 b7 g7 m7 J'), null);
  assert.equal(points('r5 J r7'), 18);
  assert.equal(points('r5 r6 J'), 18, 'a joker counts as high as it can');
  assert.equal(points('r12 r13 J'), 36);
  assert.equal(points('r5 J K'), 18);
  assert.equal(points('r13 J K'), 39);
  assert.equal(points('r1 J r4'), null);
  assert.equal(G.readSet([200, 201, 202]), null);
  assert.deepEqual(G.readSet(S('J r5 r6 r8')).tiles, S('r5 r6 J r8'));
  assert.equal(points('r1 r2 r3 r4 r5 r6 r7 r8 r9 r10 r11 r12 r13'), 91);
});

const setup = (racks, table = [], open = true) => {
  const g = G.newGame(racks.map((_, i) => 'abcdef'[i]), 0);
  racks.forEach((r, i) => { g.seats[i].rack = S(r); g.seats[i].open = open; });
  g.table = table.map(S);
  return g;
};
test('the first move needs 30 points from the own rack', () => {
  const g = setup(['r9 r10 r11 b1 b2 b3 r12', 'm1'], ['g4 g5 g6', 'r5 r6 r7'], false);
  const why = t => G.check(g.table, g.seats[0], t).why, old = g.table;
  assert.equal(why([...old, S('b1 b2 b3')]), 'points');
  assert.equal(why([...old, S('r9 r10')]), 'sets');
  assert.equal(why(old), 'nothing');
  assert.equal(why([old[0], S('r5 r6 r7'), S('r9 r10 r11 r12')]), null);
  assert.equal(why([S('g4 g5 g6'), S('r5 r6 r7 J')]), 'own');
  assert.ok(G.play(g, 'a', [...old, S('r9 r10 r11')]));
  assert.deepEqual([g.phase, g.seats[0].open, g.last.opened, g.seats[0].rack.length], ['shown', true, true, 4]);
});
test('rearranging, and what a turn may not do', () => {
  const g = setup(['r4 b9', 'm1'], ['r1 r2 r3 r5 r6 r7'.replace(' r5 r6 r7', ''), 'r5 r6 r7'].concat('b4 g4 m4'));
  for (const bad of [null, 7, [[1.5]], [S('r1 r2 r3')], [...g.table, S('m1')], [...g.table, S('b9'), S('b9')], [...g.table, []], [...g.table, ['x']]]) assert.equal(G.play(g, 'a', bad), false);
  assert.equal(G.play(g, 'b', g.table), false, 'not their turn');
  assert.equal(G.play(g, 'a', g.table), false, 'at least one tile');
  assert.ok(G.draft(g, 'a', [...g.table, S('b9')]));
  assert.equal(G.play(g, 'a', g.draft), false);
  assert.ok(G.play(g, 'a', [S('r1 r2 r3 r4 r5 r6 r7'), S('b4 g4 m4')]));
  assert.deepEqual([g.seats[0].rack, g.draft], [S('b9'), null]);
});
test('winning, points and an empty pile', () => {
  let g = setup(['r4', 'm1 J', 'b13 b12'], ['r1 r2 r3']);
  assert.ok(G.play(g, 'a', [S('r1 r2 r3 r4')]));
  assert.deepEqual([g.phase, g.winner, g.points], ['over', 0, [56, -31, -25]]);
  g = setup(['r4 r9', 'm1', 'b13 b12'], []);
  g.pool = [T('g1')];
  G.draw(g, 'a'); G.nextTurn(g);
  assert.equal(g.seats[0].got, T('g1'));
  for (const id of ['b', 'c', 'a']) { assert.equal(g.phase, 'play'); assert.ok(G.draw(g, id)); if (g.phase === 'shown') G.nextTurn(g); }
  assert.deepEqual([g.phase, g.winner, g.points], ['over', 1, [-13, 37, -24]]);
});
test('time running out', () => {
  const g = setup(['r4 b9 b2', 'm1'], ['r1 r2 r3']);
  G.draft(g, 'a', [S('r1 r2 r3 r4')]);
  G.expire(g);
  assert.equal(g.table[0].length, 4, 'a finished move counts');
  G.nextTurn(g); G.nextTurn(g);
  G.draft(g, 'a', [...g.table, S('b9')]);
  G.expire(g);
  assert.deepEqual([g.table.length, g.seats[0].rack.length, g.draft], [1, 3, null]);
});

// A row of the grid as text: grid('r1 r2 r3 . b7') puts those tiles in the first cells of the first row.
const grid = (...rows) => G.fromCells(new Map(rows.flatMap((text, r) => text.split(' ').map((x, c) => [r * G.SIDE + c, x]).filter(([, x]) => x !== '.').map(([c, x]) => [c, S(x)[0]]))));
const picture = ({ table, spots }) => [...G.toCells(table, spots)].sort((a, b) => a[0] - b[0]).map(([c, id]) => c + ':' + id).join(' ');
test('moving tiles on the grid', () => {
  const is = (from, ids, to, want, sets) => {
    const got = G.moveTiles(from, S(ids), to);
    assert.equal(picture(got), picture(want));
    if (sets) assert.equal(got.table.length, sets);
  };
  const t = grid('r1 r2 r3 . b7 b8 b9');
  is(t, 'r4', { cell: 14 }, grid('r1 r2 r3 . b7 b8 b9', 'r4'));
  is(t, 'r4', { cell: 3 }, grid('r1 r2 r3 r4 . b7 b8 b9'), 2);
  is(t, 'g9', { cell: 3 }, grid('r1 r2 r3 . g9 . b7 b8 b9'), 3);
  is(grid('. r1 r2 r3 . b7 b8 b9'), 'g4 g5 g6', { cell: 8 }, grid('r1 r2 r3 . b7 b8 b9 . g4 g5 g6'));
  is(grid('. . . . . . . . . . . r1 r2 r3'), 'g9', { cell: 10 }, grid('. . . . . . . . . g9 . r1 r2 r3'));
  is(grid('r1 r2 r3 . . b4 g4 m4'), 'r4', { cell: 4 }, grid('r1 r2 r3 . r4 b4 g4 m4'), 2);
  is(grid('r1 r2 r3 . b7 b8 b9'), 'r4', { set: 0 }, grid('r1 r2 r3 r4 . b7 b8 b9'), 2);
  is(t, 'b7 b8 b9', { cell: 16 }, grid('r1 r2 r3', '. . b7 b8 b9'));
  is(grid('. r2 r3 r4'), 'r1', { cell: 4 }, grid('. r1 r2 r3 r4'));
  is(grid('r5 r6 r7'), 'J', { cell: 14 }, grid('r5 r6 r7', 'J'));
  assert.deepEqual(G.moveTiles(grid('. r5 r6'), S('J'), { cell: 0 }).table, [S('J r5 r6')], 'a joker stays at the end it was put');
  is(grid('. . r5 r6 r7'), 'r4', { set: 0 }, grid('. r4 r5 r6 r7'));
  is(t, 'r2', null, grid('r1 . r3 . b7 b8 b9'), 3);
  assert.deepEqual(G.moveTiles(grid('r1 r2 r3 r4 r5'), S("r3'"), { set: 0 }).table.map(s => s.length), [3, 3]);
  is(grid('.'.repeat(13).split('').join(' ') + ' r1'), 'r2 r3', { cell: 12 }, grid('. . . . . . . . . . . r1 r2 r3'));
  for (let i = 0; i < 1500; i++) { // no tile is ever lost, doubled or put across an edge
    const tiles = G.deck(4).sort(() => Math.random() - .5).slice(0, 60), table = [];
    while (tiles.length > 3) table.push(tiles.splice(0, 1 + rnd(5)));
    const from = { table, spots: G.layout([], [], table) }, all = table.flat(), ids = all.filter(() => rnd(12) === 0).slice(0, 14);
    assert.ok(G.fits(table, from.spots));
    const to = [null, { cell: rnd(14 * 9) }, { set: rnd(table.length) }][rnd(3)], out = G.moveTiles(from, ids, to);
    assert.ok(G.fits(out.table, out.spots));
    assert.deepEqual(out.table.flat().sort((a, b) => a - b), all.filter(x => to || !ids.includes(x)).sort((a, b) => a - b));
  }
});
test('chains, tidying up, and places for new sets', () => {
  const c = (row, id, twins) => G.chain(S(row), S(id)[0], twins);
  assert.deepEqual(c('r1 r2 r3 b3 g3', 'r1'), S('r1 r2 r3'));
  assert.deepEqual(c('r1 r2 r3 b3 g3', 'b3'), S('r3 b3 g3'));
  assert.deepEqual(c('r1 r3 J r5 b9', 'J'), S('r3 J r5'));
  assert.deepEqual(c("r4 r5 r5' r6", "r5'", true), S("r4 r5' r6"));
  assert.deepEqual(c('r1 b5 g9', 'b5'), S('b5'));
  const g = setup(['r4 b9', 'm1'], ['r1 r2 r3', "b7 b8 b9'"]);
  g.spots = G.layout([], [], g.table);
  assert.ok(G.draft(g, 'a', g.table, [60, 90]));
  G.draw(g, 'a');
  assert.deepEqual(g.spots, [60, 90], 'moved sets stay moved after a draw');
  G.nextTurn(g); G.nextTurn(g);
  G.draft(g, 'a', [S('r1 r2'), S('r3'), g.table[1]], [0, 5, 90]);
  G.draw(g, 'a');
  assert.deepEqual([g.spots, g.table.length], [[60, 90], 2], 'broken sets go back');
  G.nextTurn(g); G.nextTurn(g);
  assert.ok(G.play(g, 'a', [S('r1 r2 r3 r4'), g.table[1]]));
  assert.deepEqual(g.spots, [60, 90], 'a bot\u2019s longer set stays where it was');
  assert.equal(G.fits([S('r1 r2 r3')], [12]), false);
  assert.equal(G.fits([S('r1 r2 r3'), S('b1 b2 b3')], [0, 2]), false);
  for (const bad of [null, [1.5], [-1], ['0'], [9999], []]) assert.equal(G.fits([S('r1 r2 r3')], bad), false);
});

// The slow, plain way to find the most tiles that can go down.
function brute(must, may) {
  const all = [...must, ...may], sets = [];
  for (let m = 1; m < 1 << all.length; m++) { const s = all.filter((_, i) => m >> i & 1); if (s.length > 2 && s.length < 6 && G.readSet(s)) sets.push(m); }
  const need = (1 << must.length) - 1, seen = new Map([[0, 0]]), queue = [0];
  let best = -1;
  while (queue.length) {
    const m = queue.pop();
    if ((m & need) === need) best = Math.max(best, all.filter((_, i) => m >> i & 1).length - must.length);
    for (const s of sets) if (!(m & s) && !seen.has(m | s)) { seen.set(m | s, 1); queue.push(m | s); }
  }
  return best;
}
test('the solver finds as much as trying everything does', () => {
  let found = 0;
  for (let i = 0; i < 400; i++) {
    const small = [...G.deck(4).filter(id => G.isJoker(id) ? rnd(3) === 0 : G.num(id) < 6 && G.col(id) < 3)].sort(() => Math.random() - .5);
    let table = [];
    if (i % 2) { const s = [[0, 1, 2], [13, 14, 15, 16], [2, 15, 28]][rnd(3)]; table = [s]; }
    const rack = small.filter(id => !table.flat().includes(id)).slice(0, 9), r = solve(table, rack);
    const laid = r.sets.flat().length - table.flat().length;
    assert.equal(laid, brute(table.flat(), rack), JSON.stringify({ table, rack }));
    assert.ok(r.sets.every(G.readSet) && G.belongs(table, rack, r.sets));
    found += laid > 0;
  }
  assert.ok(found > 100);
});

test('sorting a rack sets complete sets apart', () => {
  const rack = S("r3 r4 r5 r6 b5 g5 m5 b9 J r5'"), faces = r => [...r.sets, r.loose].map(s => s.map(id => (id === J ? 'J' : 'rbgm'[G.col(id)] + G.num(id))).join(' '));
  assert.deepEqual(faces(sortRack(rack, true, 2)), ['r3 r4 r5 r6', 'r5 b5 b9 g5 m5 J'], 'only runs');
  assert.deepEqual(faces(sortRack(rack, false, 2)), ['r5 b5 g5 m5', 'r3 r4 r5 r6 b9 J'], 'only groups');
  for (let i = 0; i < 200; i++) {
    const some = G.deck(4).sort(() => Math.random() - .5).slice(0, 14 + rnd(10)), { sets, loose } = sortRack(some, i % 2 === 0, 2);
    assert.ok(sets.every(G.inOrder));
    assert.deepEqual([...sets.flat(), ...loose].sort((a, b) => a - b), some.sort((a, b) => a - b));
  }
});

test('the table adds a row at a time as it fills', () => {
  let grown = 0;
  for (let n = 0; n < 40; n++) {
    const g = G.newGame(['a', 'b', 'c', 'd'], 0), rows = () => G.rowsFor(G.toCells(g.table, g.spots));
    assert.equal(rows(), 7);
    for (let turn = 0, was = 7; turn < 80 && g.phase !== 'over'; turn++) {
      const seat = g.seats[g.turn], { move } = think(g, { ...PRESETS[3], pace: 3 }, newMind());
      if (move.t === 'draw') G.draw(g, seat.id); else assert.ok(G.play(g, seat.id, move.table));
      const now = rows(), part = (g.table.flat().length + g.table.length) / 14;
      assert.ok(part / now <= .75 && G.fits(g.table, g.spots));
      if (now > was) { grown++; assert.ok(now - was < 3 && part / was > .5, `${was} to ${now} at ${part}`); }
      was = now;
      if (g.phase === 'shown') G.nextTurn(g);
    }
  }
  assert.ok(grown > 10);
});
test('places where tiles go with others', () => {
  const t = grid('r4 r5 r6 . . b8', '. . b7 g7 m7'), at = ids => G.placesFor(t, S(ids)).map(p => [p.set, p.cell]);
  assert.deepEqual(at('r3'), [[0, null]]);
  assert.deepEqual(at('r7'), [[0, 3], [2, 15], [2, 19]]);
  assert.deepEqual(at('r7 r8'), [[0, 3]]);
  assert.deepEqual(at('b9'), [[1, 6]]);
  assert.deepEqual(at('m1'), []);
  assert.deepEqual(at('r6'), [], 'its own set does not pull it back');
});
test('a game saved with two grids goes on with one', () => {
  const g = G.oneGrid({ table: [S('r1 r2 r3'), S('b1 b2 b3')], spots: [28, 15], draftSpots: null });
  assert.deepEqual([g.spots, g.cols, G.oneGrid(g).spots], [[14, 99], 14, [14, 99]]);
});
test('tiles on the own rack', () => {
  const at = o => new Map(Object.entries(o).map(([id, c]) => [Number(id), c])), is = (m, o) => assert.deepEqual([...m].sort((a, b) => a[0] - b[0]), [...at(o)]);
  is(sortedCells([[1, 2, 3]], [4, 5], 10), { 1: 2, 2: 3, 3: 4, 4: 6, 5: 7 });
  is(putOnRack(at({ 1: 0, 2: 1, 3: 2 }), [3], 7, 10), { 1: 0, 2: 1, 3: 7 });
  is(putOnRack(at({ 1: 0, 2: 1, 3: 5 }), [3], 1, 10), { 1: 0, 2: 2, 3: 1 });
  is(putOnRack(at({ 1: 7, 2: 8, 3: 9, 4: 12 }), [4], 8, 10), { 1: 6, 2: 8, 3: 9, 4: 7 });
  is(ownCells({ n: 10, at: at({ 1: 0, 2: 5 }) }, [1, 2, 3], 10), { 1: 0, 2: 5, 3: 6 });
  is(ownCells({ n: 22, at: at({ 1: 3, 2: 4, 3: 9 }) }, [1, 2, 3], 10), { 1: 1, 2: 2, 3: 4 });
  assert.deepEqual(strips(at({ 1: 0, 2: 1, 3: 9, 4: 10 }), 10), [[1, 2], [3], [4]]);
  for (let i = 0; i < 2000; i++) {
    const n = rnd(2) ? 10 : 22, ids = G.deck(4).sort(() => Math.random() - .5).slice(0, 1 + rnd(30)), { sets, loose } = sortRack(ids, i % 2 === 0, 2);
    let now = sortedCells(sets, loose, n);
    const fine = () => { assert.equal(new Set(now.values()).size, ids.length); assert.deepEqual(new Set(now.keys()), new Set(ids)); assert.ok([...now.values()].every(c => c >= 0)); };
    fine();
    for (let k = 0; k < 6; k++) {
      const some = ids.slice(rnd(ids.length)).slice(0, 1 + rnd(12)), cell = rnd(3 * n);
      now = putOnRack(now, some, cell, n);
      fine();
      now = ownCells({ n, at: new Map([...now].slice(rnd(3))) }, ids, rnd(9) ? n : 32 - n);
      fine();
      if (Math.max(...now.values()) > 6 * n) break;
    }
  }
});
test('different sets never end up touching, and no tile is lost', () => {
  for (let n = 0; n < 300; n++) {
    let now = { table: [], spots: [] };
    const sets = ['r1 r2 r3', 'b4 b5 b6 b7', 'g9 b9 m9', "m1 m2 m3 m4 m5", 'g3 g4 g5', 'r11', "r8 b8 m8"].map(S);
    for (let i = 0; i < 25; i++) {
      const ids = sets[rnd(sets.length)], had = new Set([...now.table.flat(), ...ids]);
      now = G.moveTiles(now, ids, { cell: rnd(14) + 14 * rnd(4) });
      const cells = G.toCells(now.table, now.spots);
      assert.ok(G.fits(now.table, now.spots));
      assert.deepEqual(new Set(cells.values()), had);
      for (const [c, id] of cells) if (c % 14 < 13 && cells.has(c + 1)) assert.ok(sets.some(s => s.includes(id) && s.includes(cells.get(c + 1))), picture(now));
    }
  }
});
test('a bot turn splits into moves of one piece each', () => {
  for (let n = 0; n < 25; n++) {
    const ids = ['a', 'b', 'c'], g = G.newGame(ids, 0), traits = { ...PRESETS[n % 5 + 1], pace: 3 };
    for (let turn = 0; turn < 60 && g.phase !== 'over'; turn++) {
      const seat = g.seats[g.turn], { move } = think(g, traits, newMind());
      if (move.t === 'draw') G.draw(g, seat.id);
      else {
        const plan = G.stepsTo(g.table, g.spots, move.table);
        let was = G.toCells(g.table, g.spots);
        for (const s of [...plan.steps, plan]) {
          assert.ok(G.fits(s.table, s.spots) && G.belongs(g.table, seat.rack, s.table));
          const now = G.toCells(s.table, s.spots), old = new Map([...was].map(([c, id]) => [id, c])), moved = [...now].filter(([c, id]) => old.get(id) !== c).map(([c]) => c).sort((a, b) => a - b);
          assert.ok(moved.length && moved.at(-1) - moved[0] === moved.length - 1, 'one piece moves');
          was = now;
        }
        assert.ok(G.play(g, seat.id, plan.table, plan.spots));
        assert.equal(picture(g), picture(plan));
      }
      if (g.phase === 'shown') G.nextTurn(g);
    }
  }
});

const K = i => 'key-0123456789abcdef-' + i, BOTS = { think, newMind, STYLES };
function table(n, extra = {}) {
  const box = {}, jobs = new Set();
  const room = new Room({
    send: (k, m) => { (box[k] ??= []).push(structuredClone(m)); }, save: d => { box.saved = JSON.stringify(d); },
    later: fn => { jobs.add(fn); return () => jobs.delete(fn); }, bots: BOTS, ...extra,
  });
  for (let i = 0; i < n; i++) assert.equal(room.join(K(i), { name: 'P' + i, create: i === 0, debug: true }), null);
  const tick = () => { const [f] = jobs; jobs.delete(f); f(); };
  const say = (i, m) => room.message(K(i), { no: room.game?.no, step: room.step, ...m });
  return { room, box, jobs, tick, say, last: i => box[K(i)].filter(m => m.t === 'state').at(-1) };
}
const whole = g => {
  const all = [...g.pool, ...g.table.flat(), ...g.seats.flatMap(s => s.rack)];
  return new Set(all).size === all.length && all.length === G.deck(g.seats.length).length && g.table.every(G.inOrder) && G.fits(g.table, g.spots);
};

test('full games between people, for 2 to 6 players', () => {
  for (let r = 0; r < 20; r++) {
    const n = 2 + r % 5, X = table(n);
    X.say(0, { t: 'clock', clock: [null, 60][r % 2] });
    X.say(0, { t: 'start' });
    const g = X.room.game;
    for (let steps = 0; g.phase !== 'over'; steps++) {
      assert.ok(steps < 3000, 'ends');
      assert.ok(X.jobs.size <= 1);
      if (g.phase === 'shown') { X.tick(); continue; }
      const at = g.turn, view = X.last(at).game;
      assert.deepEqual(view.seats.map(s => 'rack' in s), g.seats.map((_, i) => i === at), 'only the own rack is sent');
      assert.equal(typeof view.pool, 'number');
      const { move } = think({ ...view, seats: g.seats, pool: g.pool }, PRESETS[4]), before = X.room.step;
      if (rnd(3) === 0 && move.t === 'play') { X.say(at, { t: 'draft', table: move.table }); assert.equal(X.room.step, before); if (X.jobs.size) X.tick(); } // half of the rooms have a clock
      if (g.phase === 'play') X.say(at, move);
      assert.notEqual(X.room.step, before, 'accepted');
      assert.ok(whole(g));
    }
    assert.equal(g.points.reduce((a, b) => a + b, 0), 0);
    assert.ok(X.last(0).game.seats.every(s => s.rack), 'racks are shown at the end');
  }
});

test('a match plays every game and adds up the points', () => {
  const X = table(3), { room } = X, finish = () => {
    for (let i = 0; room.game.phase !== 'over'; i++) {
      assert.ok(i < 3000);
      if (room.game.phase === 'shown') X.tick(); else X.say(room.game.turn, think(room.game, PRESETS[4]).move);
    }
  };
  X.say(1, { t: 'length', length: 3 });
  X.say(0, { t: 'length', length: 4 });
  assert.equal(room.length, 1, 'only the host, only real lengths');
  X.say(0, { t: 'length', length: 3 });
  const sums = {}, starts = [];
  for (let n = 1; n <= 3; n++) {
    X.say(0, { t: 'start' });
    starts.push(room.game.turn);
    assert.equal(room.match.games.length, n - 1);
    finish();
    room.game.seats.forEach((s, i) => { sums[s.id] = (sums[s.id] ?? 0) + room.game.points[i]; });
    assert.equal(X.last(1).match.games.length, n);
    if (n === 1) { // someone leaves between two games and is waited for
      room.offline(K(2));
      assert.equal(room.join(K(9), { name: 'New' }), 'playing');
      X.say(0, { t: 'start' });
      assert.deepEqual([room.game.seats.length, room.paused, room.match.games.length], [3, true, 1]);
      starts.push(room.game.turn);
      room.join(K(2), { name: 'P2' });
      assert.equal(room.paused, false);
      const again = new Room({ send() {}, save() {}, later: () => () => {}, bots: BOTS }, JSON.parse(X.box.saved));
      assert.deepEqual([again.match, again.length], [room.match, 3], 'survives a restart');
      finish();
      room.game.seats.forEach((s, i) => { sums[s.id] += room.game.points[i]; });
      n++;
    }
  }
  assert.equal(room.playing, false);
  assert.deepEqual(Object.fromEntries(room.players.map(p => [p.id, room.match.games.reduce((a, g) => a + g[p.id], 0)])), sums);
  assert.equal(new Set(starts).size, 3, 'everyone starts once');
  X.say(0, { t: 'start' });
  assert.equal(room.match.games.length, 0, 'a new match');
  X.say(0, { t: 'lobby' });
  assert.deepEqual([room.match, room.length], [null, 3]);
});

for (const level of [1, 2, 3, 4, 5]) test(`one person and bots play full games at level ${level}`, () => {
  for (const n of [2, 3, 5]) {
    const X = table(1), { room } = X;
    for (let i = 1; i < n; i++) X.say(0, { t: 'bot' });
    X.say(0, { t: 'level', level });
    assert.equal(levelOf(X.last(0).traits), level);
    X.say(0, { t: 'start' });
    const g = room.game;
    for (let steps = 0; g.phase !== 'over'; steps++) {
      assert.ok(steps < 3000, 'ends');
      if (g.phase === 'play' && g.seats[g.turn].id === 'p1') X.say(0, { t: 'draw' }); else X.tick();
      assert.ok(whole(g));
    }
    assert.ok(!room.logs.entries.flatMap(e => e.lines).some(l => /-> .*rack=|\[/.test(l)));
  }
});

test('traits: presets, custom mixes, and only the host may change them', () => {
  const X = table(2), { room } = X;
  X.say(1, { t: 'trait', key: 'reach', value: 5 });
  X.say(1, { t: 'level', level: 5 });
  assert.equal(levelOf(room.traits), 3);
  for (const [key, value] of [['reach', 6], ['reach', 0], ['notice', 52], ['notice', '50'], ['nope', 1], ['constructor', 1], [undefined, 1]]) X.say(0, { t: 'trait', key, value });
  for (const level of [0, 6, 'x', 'constructor']) X.say(0, { t: 'level', level });
  assert.equal(levelOf(room.traits), 3);
  X.say(0, { t: 'trait', key: 'reach', value: 5 });
  assert.equal(levelOf(room.traits), null);
  assert.equal(PRESETS[3].reach, 2, 'presets stay as they are');
  X.say(0, { t: 'trait', key: 'reach', value: 2 });
  assert.equal(levelOf(room.traits), 3, 'back to a preset');
  X.say(0, { t: 'trait', key: 'pace', value: 5 });
  X.say(0, { t: 'level', level: 4 });
  assert.deepEqual([levelOf(room.traits), room.traits.pace], [4, 5], 'speed is apart from the level');
  assert.ok(Object.values(PRESETS).every(p => [...Object.keys(p), 'pace'].join() === Object.keys(TRAITS).join()));
  assert.deepEqual(Object.keys(STRINGS.en.trait), Object.keys(TRAITS));
});

test('the time for a turn, as people type it', () => {
  for (const [text, unit, seconds, reads] of [['90', 's', 90, 's'], ['90s', 'm', 90, 's'], ['2', 'm', 120, 'm'], ['2m', 's', 120, 'm'], ['1.5 M', 's', 90, 'm'], ['1,5', 'm', 90, 'm'], ['1m30s', 's', 90, 'm'], ['1:30', 's', 90, 'm'], ['1m 30', 's', 90, 'm'],
    ['9', 's', null, 's'], ['1:3', 's', null, 's'], ['31m', 's', null, 'm'], ['', 's', null, 's'], ['abc', 's', null, 's'], ['-20', 's', null, 's'], ['m', 's', null, 's']]) assert.deepEqual(readTime(text, unit), { seconds, unit: reads }, text);
  const X = table(2);
  for (const clock of [5, 1801, 12.5, '60', undefined, NaN]) X.say(0, { t: 'clock', clock });
  X.say(1, { t: 'clock', clock: 30 });
  assert.equal(X.room.clock, 120);
  for (const clock of [77, null, 45]) { X.say(0, { t: 'clock', clock }); assert.equal(X.room.clock, clock); }
});

test('stale, foreign and paused messages change nothing; the clock stops while someone is away', () => {
  const X = table(2), { room } = X;
  X.say(1, { t: 'first', id: 'p2' });
  X.say(0, { t: 'first', id: 'p2' });
  X.say(1, { t: 'start' });
  assert.equal(room.game, null);
  X.say(0, { t: 'start' });
  const g = room.game, step = room.step;
  assert.equal(g.turn, 1);
  assert.ok(g.endsAt > Date.now() + 100000);
  X.say(0, { t: 'draw' });
  X.say(1, { t: 'draw', step: step - 1 });
  X.say(1, { t: 'draw', no: 99 });
  X.say(1, { t: 'time' });
  assert.equal(room.step, step);
  room.offline(K(0));
  X.say(1, { t: 'draw' });
  assert.deepEqual([room.step, X.jobs.size, g.endsAt], [step, 0, null]);
  assert.ok(g.left > 100000);
  room.join(K(0), { name: 'P0' });
  assert.equal(X.jobs.size, 1);
  assert.ok(g.endsAt);
  const again = new Room({ send() {}, save() {}, later: () => () => {}, bots: BOTS }, JSON.parse(X.box.saved));
  assert.equal(again.step, step);
  assert.equal(again.game.seats[0].rack.length, 14);
});

test('rejoin, new players, host handover and return', () => {
  const X = table(3), { room } = X;
  X.say(0, { t: 'start' });
  assert.equal(room.join(K(9), { name: 'New' }), 'playing');
  room.offline(K(0));
  assert.equal(room.host.id, 'p2');
  room.join(K(0), { name: 'P0' });
  assert.equal(room.host.id, 'p1');
  X.say(0, { t: 'lobby' });
  assert.equal(room.game, null);
  assert.equal(X.jobs.size, 0);
  assert.ok(X.box[K(1)].some(m => m.t === 'notice' && m.code === 'ended'));
  for (let i = 0; i < 4; i++) X.say(0, { t: 'bot' });
  assert.equal(room.players.length, 6);
  assert.equal(room.join(K(5), { name: 'P5' }), null, 'takes a bot\u2019s seat');
  X.say(1, { t: 'bot' });
  assert.equal(room.players.filter(p => p.bot).length, 2);
  for (let i = 6; i < 8; i++) assert.equal(room.join(K(i), { name: 'P' + i }), null);
  assert.equal(room.join(K(8), { name: 'P8' }), 'full');
  room.offline(K(1)); room.offline(K(2));
  room.players.find(p => p.key === K(2)).leftAt -= 1000;
  assert.equal(room.join(K(8), { name: 'P8' }), null);
  assert.ok(!room.players.some(p => p.key === K(2)), 'longest away is replaced');
  assert.ok(room.logs.entries.length && !room.logs.entries.flatMap(e => e.lines).some(l => l.includes('P0')), 'logs hold no names');
});

test('names', () => {
  for (const a of FIRST) for (const b of SECOND) assert.equal(cleanName(a + b), a + b);
  assert.match(randomName(), /^[A-Za-z]{4,12}$/);
});
test('the page carries the current build tag', () => {
  assert.equal(readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8'), stamped(), 'run npm run stamp');
});

test('every language has the same texts and blanks', () => {
  const shape = x => (typeof x === 'string' ? [...x.matchAll(/\{\w+\}/g)].map(m => m[0]).sort().join() : Array.isArray(x) ? x.map(shape) : Object.fromEntries(Object.keys(x).sort().map(k => [k, shape(x[k])])));
  assert.deepEqual(Object.keys(STRINGS), Object.keys(LANGUAGES));
  for (const tag of Object.keys(LANGUAGES)) assert.deepEqual(shape(STRINGS[tag]), shape(STRINGS.en), tag);
  assert.deepEqual(['zh-TW', 'zh', 'en-US', 'fr'].map(matchLanguage), ['zh-Hant', 'zh-Hant', 'en', null]);
});

test('debug log: a new entry after a game ends or a player leaves, not after a reload', () => {
  const X = table(3), { room } = X, count = () => room.logs.entries.length;
  X.say(0, { t: 'start' });
  room.offline(K(2));
  room.join(K(2), { name: 'P2' });
  assert.equal(count(), 1);
  const g = room.game, at = g.turn, s = g.seats[at];
  Object.assign(s, { open: true, rack: S('r1 r2 r3') });
  X.say(room.players.findIndex(p => p.id === s.id), { t: 'play', table: [s.rack] });
  for (let i = 0; i < 3 && g.phase !== 'over'; i++) X.tick();
  assert.equal(g.phase, 'over');
  assert.match(room.logs.entries[0].lines.at(-1), /play 3 -> /);
  assert.equal(count(), 1, 'the finished game stays the newest until something happens');
  X.say(0, { t: 'start' });
  assert.equal(count(), 2);
  assert.match(room.logs.entries[1].lines[0], /^0\.0 here: p1, p2, p3; /);
  X.say(2, { t: 'leave' });
  room.offline(K(2)); // the connection closes right after
  assert.match(room.logs.entries[1].lines.at(-1), /p3 left$/);
  assert.ok(room.paused && !X.jobs.size, 'play waits for them');
  room.join(K(2), { name: 'P2' });
  assert.equal(count(), 3);
  assert.match(room.logs.entries[2].lines[0], /game play/);
  X.say(0, { t: 'lobby' });
  X.say(0, { t: 'start' });
  assert.equal(count(), 4);
  assert.deepEqual(new Room({ send() {}, save() {}, later: () => () => {} }, structuredClone(room.toJSON())).logs.toJSON(), room.logs.toJSON());
});

test('change log: newest first, and complete in every language', () => {
  const dates = CHANGES.map(c => c.date);
  assert.deepEqual(dates, [...new Set(dates)].sort().reverse());
  for (const x of CHANGES.flatMap(c => c.items)) {
    for (const tag of Object.keys(STRINGS)) assert.ok(x[tag], x.en + ' ' + tag);
    assert.match(x.build, /^[0-9a-f]{7}$/, x.en + ': run `npm run stamp`');
  }
});
