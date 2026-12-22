// The rules of the game. Everything here is plain data and functions: the server uses it to
// referee, the page to show what a move would do, and the bots to try things out.
//
// A tile is a number. Below 200 it holds its value and color; from 200 on it is a joker.
// Two tiles with the same value and color still have different numbers.
export const MIN_PLAYERS = 2, MAX_PLAYERS = 6, RACK = 14, OPENING = 30, JOKER_POINTS = 30;
export const JOKER = 200, COLORS = ['red', 'blue', 'green', 'mono'];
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
    no, round: 1, turn: start, phase: 'play', // play: someone's turn. shown: their move is on screen. over
    seats: ids.map(id => ({ id, rack: pool.splice(0, RACK), open: false, got: null })),
    pool, table: [], draft: null, passes: 0, last: null, winner: null, points: null,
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
export function draft(g, id, table) {
  if (!mine(g, id) || !belongs(g.table, g.seats[g.turn].rack, table)) return false;
  g.draft = table.map(s => [...s]);
  return true;
}
export function play(g, id, table) {
  const seat = g.seats[g.turn];
  if (!mine(g, id) || !belongs(g.table, seat.rack, table)) return false;
  const { why, used } = check(g.table, seat, table);
  if (why) return false;
  g.table = table.map(s => readSet(s).tiles);
  seat.rack = seat.rack.filter(x => !used.includes(x));
  g.last = { by: g.turn, tiles: used, opened: !seat.open };
  seat.open = true;
  seat.got = g.draft = null;
  g.passes = 0;
  if (!seat.rack.length) finish(g, g.turn);
  else g.phase = 'shown';
  return true;
}
// Takes a tile, or passes once there are none left. When nobody can play any more, the lowest rack wins.
export function draw(g, id) {
  if (!mine(g, id)) return false;
  const seat = g.seats[g.turn], tile = g.pool.pop();
  g.draft = null;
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
  if (!(g.draft && play(g, seat.id, g.draft))) draw(g, seat.id);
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
// Moves tiles to the set at an index, to a new set (null), or off the table (undefined).
export function moveTiles(table, ids, to) {
  const moving = new Set(ids), out = [];
  table.forEach((s, i) => {
    const rest = s.filter(id => !moving.has(id));
    if (i === to) out.push(...arrange([...rest, ...ids]));
    else if (rest.length === s.length) out.push(s);
    else if (rest.length) out.push(...arrange(rest));
  });
  if (to === null) out.push(...arrange([...ids]));
  return out;
}
