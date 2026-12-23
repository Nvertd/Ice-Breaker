// The referee: one Room per game code, run by the Cloudflare Durable Object.
import { oneGrid, layout, newGame, draft, play, draw, stepsTo, nextTurn, expire, MIN_PLAYERS, MAX_PLAYERS } from './game.js';
import { DebugLog } from './debuglog.js';
import { PACE, PRESETS, levelOf, validTrait } from './traits.js';
import { randomName } from './names.js';

// How long a finished move stays on screen before the next turn: tiles laid down, or one drawn.
export const PLAYED_MS = 1100, DREW_MS = 550;
// A bot's turn is shown one move at a time. By its speed: how long each stays before the next. Long
// turns go faster, but never so fast that they cannot be followed (a tile flies for 420 ms).
const STEP_MS = [0, 1100, 900, 700, 580, 480], LONG_MS = 7000;
// Seconds a player has for a turn, or null for no limit.
// The host may also set any other time between CLOCK_MIN and CLOCK_MAX.
export const CLOCKS = [null, 30, 45, 60, 120], CLOCK_MIN = 10, CLOCK_MAX = 1800;
const validClock = n => n === null || (Number.isInteger(n) && n >= CLOCK_MIN && n <= CLOCK_MAX);
// Reads a time as people type it: 90, 90s, 1.5m, 1m30s or 1:30. unit ('s' or 'm') is for a plain
// number. Returns { seconds, unit }, with seconds null when it is no time or out of range.
export function readTime(text, unit) {
  const s = text.trim().toLowerCase().replace(',', '.');
  const both = s.match(/^(\d+)\s*(?::(?=\d\d)|m(?:in)?)\s*(\d+)\s*(?:s(?:ec)?)?$/), one = s.match(/^(\d*\.?\d+|\d+\.)\s*(s(?:ec)?|m(?:in)?)?$/);
  if (one?.[2]) unit = one[2][0];
  if (both) unit = 'm';
  const seconds = both ? both[1] * 60 + Number(both[2]) : one ? Math.round(one[1] * (unit === 'm' ? 60 : 1)) : null;
  return { seconds: seconds !== null && validClock(seconds) ? seconds : null, unit };
}

// Games in a match. All of them are played, and the most points in total win.
export const LENGTHS = [1, 3, 5, 7];

export const NAME_MAX = 12;
// English letters and digits only.
export const cleanName = s => (typeof s === 'string' ? s.replace(/[^A-Za-z0-9]/g, '').slice(0, NAME_MAX) : '');
const cleanAvatar = s =>
  typeof s === 'string' && s.length < 40000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s) ? s : '';

export class Room {
  // send(key, message) delivers to one player; save(data) persists the room.
  // bots = { think, newMind, STYLES } plays the bots; without it there are none. later(fn, ms) is an optional timer that returns a cancel function.
  constructor({ send, save, later, bots }, data) {
    this.send = send;
    this.save = save;
    this.bots = bots;
    this.later = later ?? ((fn, ms) => { const id = setTimeout(fn, ms); return () => clearTimeout(id); });
    this.players = data?.players ?? []; // key is private to its owner; id is public. Bots have no key and are always online
    this.owner = data?.owner ?? null; // who created the room
    const moved = data?.game && !data.game.cols;
    this.game = oneGrid(data?.game ?? null);
    this.nextId = data?.nextId ?? 1;
    this.nextNo = data?.nextNo ?? 1;
    this.first = data?.first ?? null; // who started the last game
    this.pick = data?.pick ?? null; // player id the host chose to go first, or null for random
    this.clock = data?.clock === undefined ? 120 : data.clock; // seconds for each turn, or null
    this.length = data?.length ?? 1; // games in the next match
    this.match = data?.match ?? null; // { of, games: [{ player id: points }] }, or null for single games
    this.traits = data?.traits ?? { ...PRESETS[3], pace: PACE }; // how the bots play
    this.minds = data?.minds ?? {}; // what each bot carries through a game
    this.plan = (!moved && data?.plan) || null; // the rest of a bot's turn: { no, round, ms, steps, move }
    this.debug = data?.debug ?? false;
    this.logs = new DebugLog(() => this.summary(), data?.logs);
    this.steps = data?.steps ?? 1;
    if (this.game && !this.game.spots) this.game.spots = layout([], [], this.game.table); // a game from before the grid
    this.schedule(); // carry on with a step that a restart interrupted
  }

  toJSON() {
    const { players, owner, game, nextId, nextNo, first, pick, clock, length, match, traits, minds, plan, debug, step: steps } = this;
    return { players, owner, game, nextId, nextNo, first, pick, clock, length, match, traits, minds, plan, debug, steps, logs: this.logs.toJSON() };
  }

  // Debug mode only. Players appear as p1, p2... and never by name.
  log(text) {
    if (this.debug) this.logs.add(text);
  }
  // The first line of every log entry.
  summary() {
    const g = this.game, who = this.players.map(p => p.id + (p.bot ? ' bot' : p.online ? '' : ' offline')).join(', ');
    return `here: ${who}${g ? `; game ${g.phase}, turn ${g.seats[g.turn].id}, sets=${g.table.length} pool=${g.pool.length} racks=${g.seats.map(s => s.rack.length).join('/')}` : '; no game'}`;
  }

  // Returns an error code, or null when the player is in.
  join(key, msg) {
    if (typeof key !== 'string' || key.length < 16 || key.length > 64) return 'bad';
    let p = this.players.find(x => x.key === key);
    if (!p) {
      if (msg.create ? this.players.length : !this.players.length) return msg.create ? 'taken' : 'missing';
      if (this.game) return 'playing';
      if (this.players.length >= MAX_PLAYERS) { // whoever has been away longest makes room, then the newest bot
        const away = this.players.filter(x => !x.online).sort((a, b) => (a.leftAt ?? 0) - (b.leftAt ?? 0))[0] ?? this.players.findLast(x => x.bot);
        if (!away) return 'full';
        this.players = this.players.filter(x => x !== away);
        this.log(away.id + ' replaced');
      }
      p = { key, id: 'p' + this.nextId++ };
      if (msg.create) {
        this.owner = key;
        this.debug = msg.debug === true;
      }
      this.players.push(p);
      this.log(p.id + ' join');
    } else this.log(p.id + ' rejoin');
    p.online = true;
    delete p.leftAt;
    this.setProfile(p, msg);
    if (!this.cancel) this.schedule();
    this.push();
    this.sendAvatars();
    return null;
  }

  setProfile(p, msg) {
    p.name = cleanName(msg.name) || p.name || randomName();
    p.avatar = cleanAvatar(msg.avatar);
  }

  offline(key) {
    const p = this.players.find(x => x.key === key);
    if (!p || !p.online) return;
    p.online = false;
    p.leftAt = Date.now();
    this.log(p.id + ' offline');
    if (this.paused) this.schedule(); // stops the clock
    this.push();
  }

  // Left on purpose, which ends the log entry. Losing the connection or reloading doesn't.
  left(p) {
    p.online = false;
    p.leftAt = Date.now();
    this.log(p.id + ' left');
    this.logs.end();
    if (this.paused) this.schedule(); // stops the clock
  }

  // The owner while they are here. Otherwise whoever has been in the room longest:
  // players are kept in the order they joined.
  get host() {
    return this.people.find(p => p.key === this.owner) ?? this.people[0];
  }

  // The people who are here, without bots.
  get people() { return this.players.filter(p => p.online && !p.bot); }

  // Someone at the table has left, so nobody can move until they are back.
  get paused() {
    return !!this.game && this.game.phase !== 'over' && this.game.seats.some(s => !this.players.find(p => p.id === s.id)?.online);
  }

  message(key, msg) {
    const p = this.players.find(x => x.key === key);
    if (!p || !msg) return;
    const isHost = p === this.host, g = this.game;
    switch (msg.t) {
      case 'draft': // everyone sees tiles move while a player tries things out
        if (!g || this.paused || msg.no !== g.no || msg.step !== this.step || !draft(g, p.id, msg.table, msg.spots)) return;
        this.push(key);
        return;
      case 'play':
      case 'draw':
        // no and step make sure that a late or repeated tap cannot act on a newer moment.
        if (!g || this.paused || msg.no !== g.no || msg.step !== this.step || !this.act(g, p.id, msg)) return;
        this.record(p.id, msg);
        this.moved();
        break;
      case 'time': // a page saw the clock run out; this server may have been asleep
        if (!g || this.paused || g.phase !== 'play' || !g.endsAt || Date.now() < g.endsAt) return;
        this.schedule();
        return;
      case 'profile':
        this.setProfile(p, msg);
        this.sendAvatars();
        break;
      case 'start': {
        if (!isHost || (g && g.phase !== 'over')) return;
        // Within a match everyone keeps their seat: whoever is away is waited for.
        const going = !!g && this.playing, here = going ? this.players : this.players.filter(x => x.online);
        if (here.length < MIN_PLAYERS) return;
        this.players = here;
        if (!going) this.match = this.length > 1 ? { of: this.length, games: [] } : null;
        // From the room the host's choice counts. Rematches move on to the next player.
        const ids = here.map(x => x.id), chosen = ids.indexOf(this.pick), last = ids.indexOf(this.first);
        const start = g && last >= 0 ? (last + 1) % ids.length : !g && chosen >= 0 ? chosen : Math.floor(Math.random() * ids.length);
        this.first = ids[start];
        this.game = newGame(ids, start, this.nextNo++);
        this.minds = Object.fromEntries(here.filter(x => x.bot).map(x => [x.id, this.bots.newMind(x.style)]));
        this.log(`start ${ids.join(' ')} first=${this.first} clock=${this.clock ?? 'off'} game=${this.match ? this.match.games.length + 1 : 1}/${this.match?.of ?? 1} bots=${here.filter(x => x.bot).map(x => x.id).join(' ') || 'none'} level=${levelOf(this.traits) ?? JSON.stringify(this.traits)}`);
        this.moved();
        break;
      }
      case 'first':
        if (!isHost || g || (msg.id !== null && !this.players.some(x => x.id === msg.id))) return;
        this.pick = msg.id;
        break;
      case 'clock':
        if (!isHost || g || !validClock(msg.clock)) return;
        this.clock = msg.clock;
        break;
      case 'length':
        if (!isHost || g || !LENGTHS.includes(msg.length)) return;
        this.length = msg.length;
        break;
      case 'bot': {
        if (!isHost || g || !this.bots || this.players.length >= MAX_PLAYERS) return;
        let name;
        do name = randomName(); while (this.players.some(x => x.name === name));
        const all = Object.keys(this.bots.STYLES), free = all.filter(s => !this.players.some(x => x.style === s)), styles = free.length ? free : all; // different ones first
        this.players.push({ id: 'p' + this.nextId++, bot: true, style: styles[Math.floor(Math.random() * styles.length)], online: true, name, avatar: '' });
        this.log(this.players.at(-1).id + ' bot added');
        break;
      }
      case 'level':
        if (!isHost || g || !Object.hasOwn(PRESETS, msg.level)) return;
        this.traits = { ...this.traits, ...PRESETS[msg.level] };
        break;
      case 'trait':
        if (!isHost || g || !validTrait(msg.key, msg.value)) return;
        this.traits = { ...this.traits, [msg.key]: msg.value };
        break;
      case 'lobby':
        if (!isHost || !g) return;
        this.log(g.phase === 'over' ? 'back to room' : 'game ended by host');
        if (g.phase !== 'over') this.logs.end(); // a finished game has already ended its entry
        this.game = this.match = null;
        this.moved();
        for (const x of this.people) if (x !== p) this.send(x.key, { t: 'notice', code: g.phase === 'over' ? 'back' : 'ended', name: p.name });
        break;
      case 'kick': {
        const who = this.players.find(x => x.id === msg.id);
        if (!isHost || g || !who || who === p) return;
        this.players = this.players.filter(x => x !== who);
        if (!who.bot && who.key === this.owner) this.owner = p.key; // removed for good, so the room changes hands
        if (!who.bot) this.send(who.key, { t: 'error', code: 'removed' });
        this.log('removed ' + who.id);
        if (!who.bot && who.online) this.logs.end();
        break;
      }
      case 'leave':
        this.left(p);
        break;
      case 'note': // device details and errors reported by a player's browser
        if (typeof msg.text === 'string') this.log(`${p.id} ${msg.text.replace(/\s+/g, ' ').slice(0, 180)}`);
        return;
      case 'log':
        if (isHost && this.debug) this.send(key, { t: 'log', entries: this.logs.entries });
        return;
      default:
        return;
    }
    this.push();
  }

  // Racks stay out of the log, because the host can read it.
  record(id, msg) {
    const g = this.game, { last } = g;
    this.log(`${id} ${msg.t} ${last.tiles.length} -> ${g.phase} sets=${g.table.length} pool=${g.pool.length} racks=${g.seats.map(s => s.rack.length).join('/')}`);
  }

  act(g, id, msg) {
    return msg.t === 'play' ? play(g, id, msg.table, msg.spots) : draw(g, id);
  }

  // Are there games of this match still to come?
  get playing() { return !!this.match && this.match.games.length < this.match.of; }

  // Changes with every step of every game.
  get step() { return this.steps ??= 1; }
  moved() {
    this.steps = this.step + 1;
    const g = this.game;
    if (g) g.endsAt = g.left = null;
    if (g?.phase === 'over') this.logs.end();
    if (g?.phase === 'over' && this.match && !g.counted) {
      g.counted = true;
      this.match.games.push(Object.fromEntries(g.seats.map((s, i) => [s.id, g.points[i]])));
    }
    this.schedule();
  }
  // Steps that play by themselves: a move shown for a moment, a bot's turn, time running out.
  schedule() {
    this.cancel?.();
    this.cancel = null;
    const g = this.game;
    if (this.paused) { // the clock stops too, and goes on when everyone is back
      if (g.endsAt) g.left = Math.max(5000, g.endsAt - Date.now());
      g.endsAt = null;
      return;
    }
    const [ms, go] = g?.phase === 'shown' ? [g.last.tiles.length ? PLAYED_MS : DREW_MS, nextTurn] : this.botMove(g) ?? this.timeUp(g) ?? [];
    if (!go) return;
    this.cancel = this.later(() => {
      this.cancel = null;
      go(g);
      this.moved();
      this.push();
    }, ms);
  }
  timeUp(g) {
    if (g?.phase !== 'play' || !this.clock) return null;
    g.endsAt ??= Date.now() + (g.left ?? this.clock * 1000);
    return [Math.max(0, g.endsAt - Date.now()), () => {
      const { id } = g.seats[g.turn];
      expire(g);
      this.record(id, { t: 'time' });
    }];
  }

  // A bot decides at once, moves after a human pause, and lays its tiles one move at a time.
  botMove(g) {
    if (g?.phase !== 'play') return null;
    const { id } = g.seats[g.turn];
    if (!this.bots || !this.players.find(p => p.id === id)?.bot) return null;
    let wait = this.plan?.ms;
    if (this.plan?.no !== g.no || this.plan.round !== g.round) {
      const { move, ms } = this.bots.think(g, this.traits, this.minds[id]);
      const { steps = [], ...to } = move.t === 'play' ? stepsTo(g.table, g.spots, move.table) : {};
      const pace = STEP_MS[this.traits.pace ?? PACE];
      this.plan = { no: g.no, round: g.round, ms: Math.max(Math.min(pace, STEP_MS[5]), Math.min(pace, LONG_MS / (steps.length + 1))), steps, move: { ...move, ...to } };
      wait = ms;
    }
    const { steps, move } = this.plan;
    return [wait, () => {
      const next = steps.shift();
      if (next && draft(g, id, next.table, next.spots)) return;
      this.plan = null;
      const done = this.act(g, id, move) ? move : { t: 'draw' };
      if (done !== move) draw(g, id); // never leave the table waiting
      this.record(id, done);
    }];
  }

  push(except) {
    this.save(this.toJSON());
    const players = this.players.map(({ id, name, online, bot }) => ({ id, name, online, bot }));
    for (const p of this.people) {
      if (p.key === except) continue;
      this.send(p.key, { t: 'state', you: p.id, host: this.host?.id, debug: this.debug, clock: this.clock, length: this.length, match: this.match, traits: this.traits, step: this.step, players, pick: this.players.some(x => x.id === this.pick) ? this.pick : null, game: this.game && this.view(p.id) });
    }
  }

  // What one player may know: their own rack, and only how many tiles the others hold.
  view(id) {
    const { pool, seats, endsAt, left, ...game } = this.game;
    return { ...game, pool: pool.length, left: endsAt ? Math.max(0, endsAt - Date.now()) : left ?? null,
      seats: seats.map(s => ({ id: s.id, open: s.open, count: s.rack.length, ...(s.id === id ? { rack: s.rack, got: s.got } : game.phase === 'over' ? { rack: s.rack } : {}) })) };
  }

  // Pictures are bulky, so they travel only when someone joins or changes one.
  sendAvatars() {
    const avatars = Object.fromEntries(this.players.map(p => [p.id, p.avatar]));
    for (const p of this.people) this.send(p.key, { t: 'avatars', avatars });
  }
}
