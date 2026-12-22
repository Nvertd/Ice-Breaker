// Chooses a bot's moves. How well it plays depends on its traits (docs/traits.js), which are the
// limits people have: how much of the table they can rearrange in their head, how long they keep
// looking, what they overlook, and habits. With every trait at its best it considers every
// rearrangement of the whole table.
// A bot sees its own rack, the table and how many tiles the others hold, and nothing else.
import { check, copiesFor, isJoker, num, col, OPENING, readSet } from '../docs/game.js';
import { TRAITS } from '../docs/traits.js';
import { solve } from '../docs/solver.js';

// By patience: how many combinations of sets it looks at, and how many improvements it finds in a turn.
const TRIES = [0, 3, 8, 14, 40, 80], ROUNDS = [0, 1, 2, 3, 4, 5];
const PACE = [0, 2, 1.4, 1, .6, .25];
// Personalities, never shown to players.
export const STYLES = {
  hoarder: 'waits for a big move and draws instead of laying one or two tiles',
  dumper: 'gets rid of high tiles first and spends jokers at once',
  saver: 'keeps jokers for as long as it can',
};
// What a bot carries through one game.
export const newMind = style => ({ style });

const rnd = n => Math.floor(Math.random() * n);
const JOKER_COST = 1.5; // in tiles: a joker is worth keeping until it ends the game or frees several

// The best known use of a tile next turn: how many tiles on the rack go with it.
function company(id, rack) {
  if (isJoker(id)) return 0;
  return new Set(rack.filter(x => x !== id && !isJoker(x) && ((num(x) === num(id) && col(x) !== col(id)) || (col(x) === col(id) && num(x) !== num(id) && Math.abs(num(x) - num(id)) < 3))).map(x => x % 52)).size;
}

export function think(g, traits, mind = newMind()) {
  const T = traits, whole = T.reach === TRAITS.reach[1], seat = g.seats[g.turn], { rack } = seat, copies = copiesFor(g.seats.length), habit = Math.random() * 100 < T.habit ? mind.style : null;
  const rivals = Math.min(...g.seats.filter(s => s !== seat).map(s => s.rack.length));
  // The time to think. Laying the tiles takes time of its own (docs/room.js).
  const pause = sets => Math.round(PACE[T.pace ?? 3] * (800 + Math.random() * 600 + (sets ? Math.min(900, sets * 200) : Math.random() * 900)));
  const none = { move: { t: 'draw' }, ms: pause(0) };
  const lay = table => {
    const { why } = check(g.table, seat, table);
    if (why) return none;
    const before = new Set(g.table.map(s => [...s].sort().join()));
    return { move: { t: 'play', table }, ms: pause(table.filter(s => !before.has([...s].sort().join())).length) };
  };
  // A tile that is overlooked stays overlooked for the whole turn. Short racks are easy to read.
  const spot = rack.length < 5 ? (1 + T.notice / 100) / 2 : T.notice / 100;
  const seen = rack.filter(() => Math.random() < spot);

  if (!seat.open) {
    const all = Math.random() * 100 < T.math ? rack : seen;
    const r = solve([], all, { copies, worth: id => (isJoker(id) ? -4 : num(id)), bonus: v => v });
    // Without jokers if that is enough.
    const plain = solve([], all.filter(id => !isJoker(id)), { copies, worth: num });
    const pick = [plain, r].find(x => x && x.sets.length && x.sets.reduce((a, s) => a + readSet(s).points, 0) >= OPENING);
    return pick ? lay([...g.table, ...pick.sets]) : none;
  }

  const cost = habit === 'dumper' ? -1 : habit === 'saver' ? 6 : rivals <= 3 ? .5 : JOKER_COST;
  const worth = id => (isJoker(id) ? 1 - cost : 1 + (habit === 'dumper' ? num(id) * .05 : .02 - company(id, rack) * .004 + num(id) * .0005));
  const best = (table, hand) => {
    const full = hand.length === rack.length && hand.length < 10 && solve(table, hand, { copies }); // could everything go down?
    return full && full.sets.flat().length === table.flat().length + hand.length ? full : solve(table, hand, { copies, worth });
  };
  let table = g.table, hand = seen;
  if (whole) {
    const r = best(table, seen);
    if (!r) return none;
    // The same number of tiles with less upheaval, if there is one: easier for everyone to follow.
    const small = nearby(g.table, seen, 2, 12, (t, h) => solve(t, h, { copies, worth }));
    table = small && small.score >= r.score - .01 && r.sets.flat().length - small.table.flat().length <= 0 ? small.table : r.sets;
  } else {
    for (let i = 0; i < ROUNDS[T.patience] && hand.length; i++) {
      const found = nearby(table, hand, T.reach, TRIES[T.patience], (t, h) => solve(t, h, { copies, worth }));
      if (!found) break;
      table = found.table;
      const down = new Set(table.flat());
      hand = hand.filter(id => !down.has(id));
    }
  }
  const laid = table.flat().length - g.table.flat().length;
  if (habit === 'hoarder' && laid < 3 && laid < rack.length && rivals > 4 && g.pool.length > 10) return none;
  return laid ? lay(table) : none;
}

// Looks at a few sets at a time and leaves the rest alone. Starts with the rack by itself.
function nearby(table, hand, reach, tries, run) {
  let best = null;
  const look = pick => {
    const r = run(pick.map(i => table[i]), hand);
    if (!r || r.score <= .001 || (best && r.score <= best.score + .001)) return;
    const next = [...table];
    pick.forEach((at, k) => { next[at] = r.sets[k]; });
    best = { score: r.score, table: [...next.filter(Boolean), ...r.sets.slice(pick.length)] };
  };
  look([]);
  const singles = table.map((_, i) => i).sort(() => Math.random() - .5);
  let left = tries;
  for (const i of singles) if (left-- > 0) look([i]);
  for (; reach > 1 && table.length > 1 && left > 0; left--) {
    const n = Math.min(table.length, 2 + rnd(reach - 1)), pick = new Set();
    while (pick.size < n) pick.add(rnd(table.length));
    look([...pick]);
  }
  return best;
}
