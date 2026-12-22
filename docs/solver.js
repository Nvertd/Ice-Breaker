// Finds the best way to lay tiles: given the sets it may take apart and a rack, it returns sets
// that hold every one of the table's tiles and the most valuable choice from the rack.
//
// It goes through the values 1 to 13 once. After each value the only things that matter are the
// open runs of each color (one, two, or three and more tiles long) and how many jokers are used,
// so all ways of getting there are kept as one state with the best score so far.
import { COLORS, col, isJoker, num, readSet } from './game.js';

const LEN = 5, SUMS = 17; // most open runs of one length + 1, most tiles of one value in groups + 1
const POW = [1, LEN ** 3, LEN ** 6, LEN ** 9];
const MOST = 2500; // states kept after each value; more than this is only reached with many jokers

// runs and groups say which kinds of set may be made. worth(id) is what laying a rack tile is worth. bonus(value) is extra for a joker standing for that value.
export function solve(sets, rack, { worth = () => 1, bonus = () => 0, copies = 2, runs = true, groups = true } = {}) {
  const table = sets.flat(), grid = () => COLORS.map(() => Array.from({ length: 14 }, () => []));
  const must = grid(), may = grid();
  for (const id of table) if (!isJoker(id)) must[col(id)][num(id)].push(id);
  for (const id of rack) if (!isJoker(id)) may[col(id)][num(id)].push(id);
  // Of two equal tiles the more valuable one goes first.
  for (const c of may) for (const list of c) list.sort((a, b) => worth(b) - worth(a));
  const mustJokers = table.filter(isJoker), mayJokers = rack.filter(isJoker), jokers = mustJokers.length + mayJokers.length;
  const jokerWorth = mayJokers.length ? worth(mayJokers[0]) : 0, most = copies + (jokers ? 1 : 0);
  const gain = COLORS.map((_, c) => may[c].map(list => list.reduce((sums, id) => [...sums, sums.at(-1) + worth(id)], [0])));

  // A state is { at, jokers, score, prev, steps }: at packs the open runs of all four colors.
  let states = new Map([[0, { at: 0, used: 0, score: 0, prev: null }]]);
  for (let n = 1; n <= 13; n++) {
    const next = new Map();
    const tiles = COLORS.map((_, c) => [must[c][n].length, must[c][n].length + may[c][n].length]);
    const total = tiles.reduce((a, t) => a + t[1], 0);
    for (let m = 0; m <= (groups ? most : 0); m++) { // how many groups of this value
      if (total < m || (m && total + jokers < 3 * m)) break;
      let layer = new Map();
      for (const s of states.values()) layer.set(s.at * (jokers + 1) + s.used, { at: s.at, used: s.used, sum: 0, score: s.score, from: s, prev: null, step: null });
      for (let c = 0; c < 4; c++) {
        const [least, all] = tiles[c], after = new Map();
        for (const s of layer.values()) {
          const code = Math.floor(s.at / POW[c]) % POW[1], one = code % LEN, two = Math.floor(code / LEN) % LEN, long = Math.floor(code / LEN / LEN);
          for (let start = 0; start <= (n > 11 || !runs ? 0 : most); start++) {
            for (let keep = 0; keep <= long; keep++) {
              const open = one + two + keep + start;
              if (open > most) break;
              if (n === 13 && one) break; // too late to finish
              for (let real = Math.max(0, open - (jokers - s.used)); real <= Math.min(open, all); real++) {
                for (let g = Math.max(0, least - real); g <= Math.min(m, all - real); g++) {
                  const used = s.used + open - real, at = s.at + (start + one * LEN + (two + keep) * LEN * LEN - code) * POW[c], sum = s.sum + g;
                  // Fewer sets are tidier, so each new run costs a trace.
                  const score = s.score + gain[c][n][real + g - least > 0 ? real + g - least : 0] + (open - real) * bonus(n) - start * 1e-4;
                  const k = (at * (jokers + 1) + used) * SUMS + sum, old = after.get(k);
                  if (!old || old.score < score) after.set(k, { at, used, sum, score, from: s.from, prev: s, step: { start, keep, real, g } });
                }
              }
            }
          }
        }
        layer = after;
      }
      for (const s of layer.values()) {
        if (s.sum < m) continue;
        for (let j = Math.max(0, 3 * m - s.sum); s.sum + j <= 4 * m && s.used + j <= jokers; j++) {
          const used = s.used + j, score = s.score + j * bonus(n) - m * 1e-4, k = s.at * (jokers + 1) + used, old = next.get(k);
          if (!old || old.score < score) next.set(k, { at: s.at, used, score, prev: s.from, end: s, groups: m, j });
        }
      }
    }
    states = next.size > MOST ? new Map([...next].sort((a, b) => b[1].score - a[1].score).slice(0, MOST)) : next;
  }

  let best = null;
  for (const s of states.values()) {
    if (unfinished(s.at)) continue;
    if (s.used < mustJokers.length) continue;
    const score = s.score + (s.used - mustJokers.length) * jokerWorth;
    if (!best || score > best.score) best = { s, score };
  }
  if (!best) return null;
  const result = rebuild(best.s, must, may, [...mustJokers, ...mayJokers]);
  return result.every(s => readSet(s)) ? { sets: keepShape(sets, result), score: best.score } : null;
}
// A run of one or two tiles is still open.
function unfinished(at) {
  for (let c = 0; c < 4; c++) if (Math.floor(at / POW[c]) % (LEN * LEN)) return true;
  return false;
}

function rebuild(state, must, may, jokers) {
  const path = [];
  for (let s = state; s.prev; s = s.prev) path.unshift(s);
  const done = [], open = COLORS.map(() => []), left = [...jokers];
  path.forEach((s, i) => {
    const n = i + 1, steps = [], groups = Array.from({ length: s.groups }, () => []);
    for (let e = s.end; e.prev; e = e.prev) steps.unshift(e.step);
    let turn = 0;
    steps.forEach(({ start, keep, real, g }, c) => {
      const tiles = [...must[c][n], ...may[c][n]];
      const long = open[c].filter(r => r.length > 2).sort((a, b) => b.length - a.length);
      done.push(...long.slice(keep));
      const runs = [...open[c].filter(r => r.length < 3), ...long.slice(0, keep), ...Array.from({ length: start }, () => [])];
      // Real tiles go where there are fewest, so that no run is made of jokers alone.
      const order = [...runs].sort((a, b) => a.filter(x => !isJoker(x)).length - b.filter(x => !isJoker(x)).length);
      order.forEach((r, k) => r.push(k < real ? tiles.shift() : left.shift()));
      open[c] = runs;
      for (let k = 0; k < g; k++) groups[turn++ % groups.length].push(tiles.shift());
    });
    for (let k = 0; k < s.j; k++) groups[turn++ % groups.length].push(left.shift());
    done.push(...groups);
  });
  return [...done, ...open.flat()];
}

// Sets that did not really change keep their place and their own tiles, so little moves on the table.
const face = id => (isJoker(id) ? 'J' : col(id) * 13 + num(id));
function keepShape(before, after) {
  const pool = new Map(), put = id => { const f = face(id); if (!pool.has(f)) pool.set(f, []); pool.get(f).push(id); };
  after.flat().forEach(put);
  const wanted = after.map(s => s.map(face)), pairs = [];
  before.forEach((b, i) => wanted.forEach((w, j) => {
    const rest = [...w];
    const same = b.filter(id => { const at = rest.indexOf(face(id)); if (at >= 0) rest.splice(at, 1); return at >= 0; }).length;
    if (same) pairs.push([same * 100 - Math.abs(w.length - b.length), i, j]);
  }));
  const takes = new Map(), home = new Map();
  for (const [, i, j] of pairs.sort((a, b) => b[0] - a[0])) if (!takes.has(j) && !home.has(i)) { takes.set(j, i); home.set(i, j); }
  const out = wanted.map(w => w.map(f => ({ f, id: null })));
  const give = (slot, id) => { const list = pool.get(slot.f), at = list.indexOf(id); if (at < 0) return; list.splice(at, 1); slot.id = id; };
  for (const [j, i] of takes) for (const id of before[i]) { const slot = out[j].find(x => x.id === null && x.f === face(id)); if (slot) give(slot, id); }
  for (const s of out) for (const slot of s) if (slot.id === null) slot.id = pool.get(slot.f).shift();
  const ids = out.map(s => s.map(x => x.id));
  return [...before.map((_, i) => ids[home.get(i)]).filter(Boolean), ...ids.filter((_, j) => !takes.has(j))];
}

// Sorts a rack for its player: complete sets apart, then the other tiles in order. By color, runs
// are looked for first; by number, groups. Jokers stay free, as where they go is the player's choice.
export function sortRack(rack, byColor, copies) {
  const a = byColor ? col : num, b = byColor ? num : col;
  const order = (x, y) => isJoker(x) - isJoker(y) || (isJoker(x) ? x - y : a(x) - a(y) || b(x) - b(y) || x - y);
  let loose = [...rack].sort(order);
  const sets = [];
  for (const runs of [byColor, !byColor]) {
    const found = solve([], loose.filter(id => !isJoker(id)), { copies, runs, groups: !runs })?.sets ?? [];
    found.forEach(s => s.sort(order));
    sets.push(...found.sort((x, y) => order(x[0], y[0])));
    loose = loose.filter(id => !found.some(s => s.includes(id)));
  }
  return { sets, loose };
}
