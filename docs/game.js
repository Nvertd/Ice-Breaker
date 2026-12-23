// The rules of the game. Everything here is plain data and functions: the server uses it to
// referee, the page to show what a move would do, and the bots to try things out.
//
// A tile is a number. Below 200 it holds its value and color; from 200 on it is a joker.
// Two tiles with the same value and color still have different numbers.
export const MIN_PLAYERS = 2, MAX_PLAYERS = 6, RACK = 14, OPENING = 30, JOKER_POINTS = 30;
export const JOKER = 200, COLORS = ['red', 'blue', 'yellow', 'white'];
export const isJoker = id => id >= JOKER;
export const num = id => id % 13 + 1;
export const col = id => Math.floor(id / 13) % 4;

// Up to four players share 106 tiles; five or six need 160.
export const copiesFor = players => (players > 4 ? 3 : 2);
export const jokersFor = players => (players > 4 ? 4 : 2);
export const deck = players => [...Array.from({ length: 52 * copiesFor(players) }, (_, i) => i), ...Array.from({ length: jokersFor(players) }, (_, i) => JOKER + i)];

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const limit = 2 ** 32 - 2 ** 32 % (i + 1), r = new Uint32Array(1); // every order equally likely
    do crypto.getRandomValues(r); while (r[0] >= limit);
    const j = r[0] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Reads tiles as a set, whatever order they are in. A joker stands for whatever makes the set
// work, at its highest worth. Returns { kind, tiles in order, points }, or null.
export function readSet(ids) {
  const real = ids.filter(id => !isJoker(id)), jokers = ids.filter(isJoker), n = ids.length;
  if (n < 3 || n > 13 || !real.length) return null;
  let best = null;
  if (real.every(id => col(id) === col(real[0])) && new Set(real.map(num)).size === real.length) {
    const byNum = new Map(real.map(id => [num(id), id])), lo = Math.min(...byNum.keys()), hi = Math.max(...byNum.keys());
    if (hi - lo < n) {
      const end = Math.min(13, lo + n - 1), start = end - n + 1, spare = [...jokers];
      const tiles = Array.from({ length: n }, (_, i) => byNum.get(start + i) ?? spare.shift());
      best = { kind: 'run', tiles, points: n * (start + end) / 2 };
    }
  }
  if (n <= 4 && real.every(id => num(id) === num(real[0])) && new Set(real.map(col)).size === real.length) {
    const points = n * num(real[0]);
    if (!best || points > best.points) best = { kind: 'group', tiles: [...real.sort((a, b) => col(a) - col(b)), ...jokers], points };
  }
  return best;
}
export const rackPoints = rack => rack.reduce((a, id) => a + (isJoker(id) ? JOKER_POINTS : num(id)), 0);

export function newGame(ids, start, no = 1) {
  const pool = shuffle(deck(ids.length));
  return {
    no, cols: SIDE, round: 1, turn: start, phase: 'play', // play: someone's turn. shown: their move is on screen. over
    seats: ids.map(id => ({ id, rack: pool.splice(0, RACK), open: false, got: null })),
    pool, table: [], spots: [], draft: null, draftSpots: null, passes: 0, last: null, winner: null, points: null,
  };
}

const key = set => [...set].sort((a, b) => a - b).join();
// Are these tiles all from the table or the player's rack, each once, with none of the table's missing?
export function belongs(before, rack, table) {
  if (!Array.isArray(table) || table.length > 80 || !table.every(s => Array.isArray(s) && s.length && s.length <= 40)) return false;
  const all = table.flat(), seen = new Set(all), old = new Set(before.flat()), own = new Set(rack);
  return seen.size === all.length && all.every(id => old.has(id) || own.has(id)) && [...old].every(id => seen.has(id));
}
// Can a turn end with this table? why: nothing (no tile played), sets, own (before opening, only
// your own tiles count), points (opening is worth too little). points is the worth of new sets.
export function check(before, seat, table) {
  const old = new Set(before.flat()), used = table.flat().filter(id => !old.has(id)), kept = new Set(before.map(key));
  const read = table.map(readSet), fresh = table.map((s, i) => [s, read[i]]).filter(([s]) => !kept.has(key(s)));
  const points = seat.open ? 0 : fresh.reduce((a, [s, r]) => a + (r && !s.some(id => old.has(id)) ? r.points : 0), 0);
  const touched = !seat.open && (fresh.some(([s]) => s.some(id => old.has(id))) || table.length - fresh.length !== before.length);
  const why = !used.length ? 'nothing' : touched ? 'own' : read.includes(null) ? 'sets' : !seat.open && points < OPENING ? 'points' : null;
  return { why, points, used };
}

function finish(g, winner) {
  const left = g.seats.map(s => rackPoints(s.rack));
  g.phase = 'over';
  g.winner = winner;
  // Everyone else loses what they hold beyond the winner's tiles, and the winner gets the sum.
  g.points = left.map(n => left[winner] - n);
  g.points[winner] = -g.points.reduce((a, b) => a + b, 0);
  if (!g.points[winner]) g.points[winner] = 0;
}

// Each move returns true when it was allowed and has been made.
const mine = (g, id) => g.phase === 'play' && g.seats[g.turn].id === id;
// spots says where on the grid each set begins. Without usable ones a place is found for them.
export function draft(g, id, table, spots) {
  if (!mine(g, id) || !belongs(g.table, g.seats[g.turn].rack, table)) return false;
  g.draft = table.map(s => [...s]);
  g.draftSpots = fits(table, spots) ? [...spots] : layout(g.table, g.spots, table);
  return true;
}
export function play(g, id, table, spots) {
  const seat = g.seats[g.turn];
  if (!mine(g, id) || !belongs(g.table, seat.rack, table)) return false;
  const { why, used } = check(g.table, seat, table);
  if (why) return false;
  const next = table.map(s => (inOrder(s) ? [...s] : readSet(s).tiles));
  g.spots = fits(next, spots) ? [...spots] : layout(g.table, g.spots, next);
  g.table = next;
  seat.rack = seat.rack.filter(x => !used.includes(x));
  g.last = { by: g.turn, tiles: used, opened: !seat.open };
  seat.open = true;
  seat.got = g.draft = g.draftSpots = null;
  g.passes = 0;
  if (!seat.rack.length) finish(g, g.turn);
  else g.phase = 'shown';
  return true;
}
// Do both tables hold the same sets, wherever they lie?
export const sameSets = (a, b) => a.length === b.length && a.map(key).sort().join('|') === b.map(key).sort().join('|');
// Takes a tile, or passes once there are none left. When nobody can play any more, the lowest rack wins.
export function draw(g, id) {
  if (!mine(g, id)) return false;
  const seat = g.seats[g.turn], tile = g.pool.pop();
  if (g.draft && sameSets(g.draft, g.table)) [g.table, g.spots] = [g.draft, g.draftSpots]; // tidying up the table counts, whatever comes next
  g.draft = g.draftSpots = null;
  g.last = { by: g.turn, tiles: [], drew: tile !== undefined };
  seat.got = null;
  if (tile !== undefined) {
    seat.rack.push(tile);
    seat.got = tile;
    g.passes = 0;
  } else g.passes++;
  if (g.passes < g.seats.length) g.phase = 'shown';
  else {
    const left = g.seats.map(s => rackPoints(s.rack));
    finish(g, left.indexOf(Math.min(...left)));
  }
  return true;
}
export function nextTurn(g) {
  g.turn = (g.turn + 1) % g.seats.length;
  g.round++;
  g.phase = 'play';
}
// Time is up: a finished move counts, anything else goes back and a tile is drawn.
export function expire(g) {
  const seat = g.seats[g.turn];
  if (!(g.draft && play(g, seat.id, g.draft, g.draftSpots))) draw(g, seat.id);
}

// ---- Moving tiles by hand ----
// Puts loose tiles in a sensible order, and parts them where they plainly make two sets or more:
// 1 2 3 | 3 4 5, or 1 2 3 | 5 6 7 after the 4 is taken out. Returns a list of sets.
export function arrange(ids) {
  const whole = readSet(ids);
  if (whole) return [whole.tiles];
  const real = ids.filter(id => !isJoker(id)), jokers = ids.filter(isJoker);
  const sorted = real.sort((a, b) => num(a) - num(b) || col(a) - col(b));
  if (!jokers.length && sorted.every(id => col(id) === col(sorted[0]))) {
    const parts = [];
    for (const id of sorted) { // each tile goes on the longest run it continues
      const run = parts.filter(p => num(p.at(-1)) === num(id) - 1).sort((a, b) => a.length - b.length)[0];
      if (run) run.push(id); else parts.push([id]);
    }
    if (parts.length > 1 && parts.every(p => p.length > 2)) return parts;
    for (const [i, id] of sorted.entries()) if (i && num(sorted[i - 1]) === num(id)) { // 1 2 3 4 5 and another 3
      const twin = sorted[i - 1], low = [...sorted.filter(x => num(x) < num(id)), twin], high = [id, ...sorted.filter(x => num(x) > num(id))];
      if (low.length + high.length === sorted.length && readSet(low) && readSet(high)) return [low, high];
    }
  }
  if (new Set(real.map(num)).size > 1) sorted.sort((a, b) => col(a) - col(b) || num(a) - num(b));
  return [[...sorted, ...jokers]];
}

// ---- The grid ----
// 14 columns, so that it fits a phone and everyone sees the same table. It starts with a few rows and
// gets more as it fills up. A cell is row * 14 + column. Tiles that touch in one row belong together.
export const SIDE = 14, ROWS = 7, MOST_ROWS = 32;
const rowOf = cell => Math.floor(cell / SIDE);
export const toCells = (table, spots) => new Map(table.flatMap((s, i) => s.map((id, k) => [spots[i] + k, id])));
export function fits(table, spots) {
  if (!Array.isArray(spots) || spots.length !== table.length || !spots.every(c => Number.isInteger(c) && c >= 0 && c < SIDE * MOST_ROWS)) return false;
  return table.every((s, i) => rowOf(spots[i]) === rowOf(spots[i] + s.length - 1)) && toCells(table, spots).size === table.flat().length;
}
// Is this a set just as it lies, from left to right? In a group any order will do.
export function inOrder(ids) {
  const set = readSet(ids);
  if (!set) return false;
  const real = ids.filter(id => !isJoker(id));
  if (real.length < 5 && ids.length < 5 && real.every(id => num(id) === num(real[0])) && (set.kind === 'group' || real.length > 1)) return true;
  const start = num(real[0]) - ids.indexOf(real[0]);
  return start > 0 && start + ids.length <= 14 && ids.every((id, i) => isJoker(id) || num(id) === start + i);
}
// Touching tiles, read as sets. Two sets may lie side by side; tiles that fit nowhere stay apart as a loose piece.
function cut(strip) {
  if (inOrder(strip)) return [strip];
  const whole = readSet(strip);
  if (whole) return [whole.tiles];
  const best = [{ loose: 0, parts: [] }]; // for each length: the fewest loose tiles, then the fewest pieces
  for (let end = 1; end <= strip.length; end++) {
    const before = best[end - 1], last = before.parts.at(-1);
    let top = { loose: before.loose + 1, parts: last?.loose ? [...before.parts.slice(0, -1), { loose: true, ids: [...last.ids, strip[end - 1]] }] : [...before.parts, { loose: true, ids: [strip[end - 1]] }] };
    for (let from = 0; from <= end - 3; from++) {
      const ids = strip.slice(from, end);
      if (inOrder(ids) && (best[from].loose < top.loose || (best[from].loose === top.loose && best[from].parts.length + 1 < top.parts.length))) top = { loose: best[from].loose, parts: [...best[from].parts, { ids }] };
    }
    best.push(top);
  }
  return best.at(-1).parts.map(p => p.ids);
}
export function fromCells(cells) {
  const table = [], spots = [], order = [...cells.keys()].sort((a, b) => a - b);
  for (let i = 0; i < order.length;) {
    let j = i + 1;
    while (j < order.length && order[j] === order[j - 1] + 1 && rowOf(order[j]) === rowOf(order[i])) j++;
    let at = order[i];
    for (const part of cut(order.slice(i, j).map(c => cells.get(c)))) {
      table.push(part);
      spots.push(at);
      at += part.length;
    }
    i = j;
  }
  return { table, spots };
}
// How many rows the table needs: one more whenever it is about three quarters full, counting the free
// cell each set needs beside it, or when something no longer fits.
const FULL = .75;
export function rowsFor(cells) {
  let used = cells.size, last = 0;
  for (const c of cells.keys()) {
    last = Math.max(last, rowOf(c) + 1);
    if (!(c % SIDE) || !cells.has(c - 1)) used++;
  }
  return Math.min(MOST_ROWS, Math.max(ROWS, last, Math.ceil(used / SIDE / FULL)));
}
// Free cells for some tiles, as near as possible to where they are wanted, and clear of other tiles if that is not much further.
function freeSpot(cells, size, want) {
  const row = rowOf(want), column = want % SIDE, rows = rowsFor(cells);
  let best = null, least = Infinity;
  for (let c = 0; c < SIDE * MOST_ROWS; c++) {
    if (c % SIDE + size > SIDE) continue;
    const r = rowOf(c), touch = (c % SIDE && cells.has(c - 1)) || ((c + size) % SIDE && cells.has(c + size));
    const cost = Math.abs(r - row) * 3 + Math.abs(c % SIDE - column) + (touch ? 400 : 0) + Math.max(0, r - rows + 1) * 90;
    if (cost >= least) continue;
    let free = true;
    for (let k = 0; k < size && free; k++) free = !cells.has(c + k);
    if (free) { best = c; least = cost; }
  }
  return best;
}
const pieces = ids => (ids.length > SIDE ? [ids.slice(0, SIDE), ...pieces(ids.slice(SIDE))] : [ids]); // no row is longer than this
const lay = (cells, ids, at) => ids.forEach((id, k) => cells.set(at + k, id));
// Places for the sets of a new table: sets that did not change stay, changed ones stay close, new ones fill up from the top.
export function layout(table, spots, next) {
  const cells = new Map(), old = new Map([...toCells(table, spots)].map(([c, id]) => [id, c])), out = [];
  const stays = next.map(s => s.every((id, k) => old.has(id) && old.get(id) === old.get(s[0]) + k) && rowOf(old.get(s[0])) === rowOf(old.get(s.at(-1))));
  next.forEach((s, i) => { if (stays[i]) lay(cells, s, out[i] = old.get(s[0])); });
  next.forEach((s, i) => {
    if (stays[i]) return;
    // Where most of its tiles can stay.
    const starts = s.flatMap((id, k) => (old.has(id) ? [old.get(id) - Math.min(k, old.get(id) % SIDE)] : [])), votes = c => starts.filter(x => x === c).length;
    const want = starts.reduce((a, c) => (votes(c) > votes(a) ? c : a), starts[0] ?? 0);
    lay(cells, s, out[i] = freeSpot(cells, s.length, want));
  });
  return out;
}

// Splits the way to a new table into moves that are easy to follow: each takes one tile, or some that
// lie together and stay together. Returns the new { table, spots } and the tables on the way there.
export function stepsTo(table, spots, next) {
  const from = new Map([...toCells(table, spots)].map(([c, id]) => [id, c])), home = new Map(table.flatMap((s, i) => s.map(id => [id, i])));
  // Two tiles with the same face are worth the same, so each goes where more of its old neighbors are.
  next = next.map(s => [...s]);
  const near = (s, id) => s.filter(x => x !== id && home.has(id) && home.get(x) === home.get(id)).length;
  const seats = new Map(next.flatMap(s => s.map(id => [id, s])));
  for (const a of seats.keys()) for (const b of [a + 52, a + 104]) {
    const A = seats.get(a), B = seats.get(b);
    if (isJoker(a) || isJoker(b) || !B || A === B || near(A, b) + near(B, a) <= near(A, a) + near(B, b)) continue;
    A[A.indexOf(a)] = b;
    B[B.indexOf(b)] = a;
    seats.set(a, B).set(b, A);
  }
  const goal = next.map(s => {
    const tiles = inOrder(s) ? [...s] : readSet(s).tiles, kept = tiles.filter(id => from.has(id)).sort((a, b) => from.get(a) - from.get(b));
    const group = [...kept, ...tiles.filter(id => !from.has(id))]; // a group grows at its end, so nothing has to shift
    return tiles.length < 5 && new Set(tiles.filter(id => !isJoker(id)).map(num)).size === 1 && inOrder(group) ? group : tiles;
  });
  const ends = layout(table, spots, goal), to = new Map([...toCells(goal, ends)].map(([c, id]) => [id, c]));
  let units = [];
  goal.forEach((s, set) => s.forEach((id, k) => {
    if (from.get(id) === to.get(id)) return;
    const last = units.at(-1), before = s[k - 1];
    const along = last?.ids.at(-1) === before && home.get(id) === home.get(before) && (!home.has(id) || from.get(id) === from.get(before) + 1);
    if (k && along) last.ids.push(id); else units.push({ set, ids: [id], rack: !home.has(id) });
  }));
  const now = new Map(from), side = new Map(goal.flatMap((s, i) => s.map(id => [id, i]))), unit = new Map(units.flatMap(u => u.ids.map(id => [id, u])));
  const joined = (a, b) => (side.get(a) === side.get(b) && now.get(a) === to.get(a) && now.get(b) === to.get(b)) || (unit.has(a) && unit.get(a) === unit.get(b))
    || (home.has(a) && home.get(a) === home.get(b) && now.get(a) === from.get(a) && now.get(b) === from.get(b));
  const steps = [];
  const move = (u, at) => {
    u.ids.forEach((id, k) => now.set(id, at + k));
    const out = { table: [], spots: [] };
    let last = null;
    for (const [id, c] of [...now].sort((a, b) => a[1] - b[1])) {
      if (last && c === last.c + 1 && c % SIDE && joined(last.id, id)) out.table.at(-1).push(id);
      else { out.table.push([id]); out.spots.push(c); }
      last = { id, c };
    }
    steps.push(out);
  };
  let set = -1;
  while (units.length) {
    const cells = new Map([...now].map(([id, c]) => [c, id])), blocks = u => u.ids.map(id => cells.get(to.get(id))).filter(id => id !== undefined && !u.ids.includes(id));
    const open = units.filter(u => !blocks(u).length);
    // One set after the other, and tiles from the table before those from the rack.
    const u = open.sort((a, b) => (b.set === set) - (a.set === set) || a.rack - b.rack)[0];
    if (u) {
      move(u, to.get(u.ids[0]));
      set = u.set;
      units = units.filter(x => x !== u);
    } else { // all in each other's way: one of them steps aside
      const aside = unit.get(units.flatMap(blocks)[0]), taken = new Map([...cells, ...toCells(goal, ends)]);
      const at = aside && freeSpot(taken, aside.ids.length, now.get(aside.ids[0]));
      if (at === undefined || at === null) break;
      move(aside, at);
    }
  }
  return { table: goal, spots: ends, steps: steps.slice(0, -1) };
}

// Lays tiles at a cell. Neighbors make room, so that one cell stays free between different sets.
// With join, tiles that go with a neighbor stay next to it.
function squeeze(cells, ids, at, join) {
  const row = at - at % SIDE, strips = [];
  at = Math.min(at % SIDE, SIDE - ids.length);
  for (let c = 0; c < SIDE; c++) if (cells.has(row + c)) {
    const last = strips.at(-1);
    if (last && last.at + last.ids.length === c) last.ids.push(cells.get(row + c)); else strips.push({ at: c, ids: [cells.get(row + c)] });
  }
  const left = strips.filter(s => s.at + s.ids.length / 2 < at + ids.length / 2), right = strips.slice(left.length);
  let it = { at, ids };
  const L = left.at(-1), R = right[0], near = [L && L.at + L.ids.length >= at && L, R && R.at <= at + ids.length && R];
  if (join) {
    const both = [[near[0], near[1]], [near[0], null], [null, near[1]]].filter(([l, r], i) => (l || r) && (i || (l && r)))
      .map(([l, r]) => ({ l, r, all: [...(l?.ids ?? []), ...ids, ...(r?.ids ?? [])] })).map(x => ({ ...x, set: readSet(x.all) })).filter(x => x.set || links(x.all));
    const best = both.sort((a, b) => !!b.set - !!a.set || b.all.length - a.all.length)[0];
    if (best) {
      if (best.l) left.pop();
      if (best.r) right.shift();
      it = { at: best.l ? best.l.at : Math.max(0, best.r.at - ids.length), ids: links(best.all) ? best.all : best.set.tiles };
    }
  }
  const room = list => list.reduce((a, s) => a + s.ids.length + 1, 0), most = SIDE - room(right) - it.ids.length;
  if (room(left) > most) return lay(cells, ids, freeSpot(cells, ids.length, row + at)); // this row is too full
  it.at = Math.min(most, Math.max(room(left), it.at));
  let edge = it.at;
  for (const s of left.reverse()) edge = s.at = Math.min(s.at, edge - 1 - s.ids.length);
  edge = it.at + it.ids.length;
  for (const s of right) edge = (s.at = Math.max(s.at, edge + 1)) + s.ids.length;
  for (let c = 0; c < SIDE; c++) cells.delete(row + c);
  for (const s of [...left, it, ...right]) lay(cells, s.ids, row + s.at);
}

// Moves tiles by hand. to: { cell } for the place of the first one, { set } to join the set at that index, or null
// to take them off the table. Returns the new { table, spots }.
export function moveTiles({ table, spots }, ids, to) {
  const moving = new Set(ids), cells = toCells(table, spots), was = new Map([...cells].map(([c, id]) => [id, c]));
  for (const [c, id] of cells) if (moving.has(id)) cells.delete(c);
  if (to && 'set' in to) {
    const rest = table[to.set].filter(id => !moving.has(id));
    for (const id of rest) cells.delete(was.get(id));
    for (const part of arrange([...rest, ...ids]).flatMap(pieces)) { // what was there before moves as little as possible
      const k = part.findIndex(id => rest.includes(id)), at = k < 0 ? spots[to.set] : was.get(part[k]);
      squeeze(cells, part, at - Math.min(Math.max(k, 0), at % SIDE));
    }
  } else if (to) for (const part of pieces(ids)) {
    squeeze(cells, part, to.cell, true);
  }
  return fromCells(cells);
}
// Where tiles in hand would go with a set, or the start of one, as [{ set, cell }]. cell is the place
// of the first tile, or null when the set ends at the edge of the table and has to move over.
export function placesFor({ table, spots }, ids) {
  return table.flatMap((s, set) => {
    if (s.some(id => ids.includes(id))) return [];
    const from = spots[set] % SIDE, out = [];
    if (links([...ids, ...s])) out.push({ set, cell: from < ids.length ? null : spots[set] - ids.length, at: spots[set] - ids.length });
    if (links([...s, ...ids])) out.push({ set, cell: from + s.length + ids.length > SIDE ? null : spots[set] + s.length, at: spots[set] + s.length });
    return out.map(p => ({ ...p, row: rowOf(spots[set]), column: p.at - rowOf(spots[set]) * SIDE }));
  });
}
// Do these tiles go together as they lie: a set, or the start of one?
function links(ids) {
  const real = ids.filter(x => !isJoker(x));
  if (real.length < 2) return true;
  if (ids.length < 5 && real.every(x => num(x) === num(real[0])) && new Set(real.map(col)).size === real.length) return true;
  const start = num(real[0]) - ids.indexOf(real[0]);
  return start > 0 && start + ids.length <= 14 && ids.every((x, i) => isJoker(x) || (col(x) === col(real[0]) && num(x) === start + i));
}
// Games saved when the table was two grids of 14 columns side by side: the second one goes below the first.
export function oneGrid(g) {
  if (!g || g.cols === SIDE) return g;
  const rows = Math.max(ROWS, ...[...g.spots, ...(g.draftSpots ?? [])].map(c => Math.floor(c / 28) + 1));
  const move = spots => spots?.map(c => (Math.floor(c / 28) + (c % 28 < SIDE ? 0 : rows)) * SIDE + c % SIDE) ?? null;
  return Object.assign(g, { cols: SIDE, spots: move(g.spots), draftSpots: move(g.draftSpots) });
}
// The tiles next to one in a row that go with it: a set, or the start of one. Twins in between are skipped if asked.
export function chain(row, id, twins = false) {
  const list = twins ? row.filter((x, i) => x === id || isJoker(x) || !row.some((y, j) => !isJoker(y) && y % 52 === x % 52 && (y === id || (j < i && x % 52 !== id % 52)))) : row;
  const at = list.indexOf(id);
  let best = [id];
  for (let a = 0; a <= at; a++) for (let b = at + 1; b <= list.length; b++) if (b - a > best.length && links(list.slice(a, b))) best = list.slice(a, b);
  return best;
}
