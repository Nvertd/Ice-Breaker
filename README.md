# Ice Breaker

An online number tile game for 2 to 6 friends or bots, made by Nvertd with Claude. Lay runs and groups,
rearrange the whole table, and be the first to empty your rack.

Play: https://nvertd.github.io/Ice-Breaker/

## Credit

Inspired by **Rummikub**, invented by **Ephraim Hertzano**. Ice Breaker is an unofficial, independent game
with its own name, artwork, wording and code. It is not affiliated with or endorsed by the makers of
Rummikub. If you enjoy it, please buy the original.

## How it is built

The page in `docs/` is served by GitHub Pages as it is, with no build step. A Cloudflare Worker with one
Durable Object per room deals the tiles and checks every move.

| File | What it does |
|---|---|
| `docs/game.js` | Rules, points, and how tiles arrange themselves |
| `docs/rack.js` | How tiles lie on a player's own rack |
| `docs/room.js` | The referee: players, turns, timing, matches |
| `docs/debuglog.js` | Debug mode's log, one entry per game. The same file in every game |
| `docs/logo.js` | The tiles on the home page that react to mouse and touch |
| `docs/tooltip.js` | Labels on hover, without the browser's delay |
| `docs/net.js` | Connection to the server |
| `docs/addressbar.js` | Keeps the address bar shrunk on iPhones |
| `docs/app.js`, `docs/style.css` | Interface |
| `docs/strings.js` | All text |
| `docs/changes.js` | The change log behind the icon beside the build number. Add an entry for changes players will notice, with build `'new'` |
| `docs/traits.js` | The bots' traits, and the five levels made from them |
| `docs/solver.js` | Finds the best rearrangement of the table, and sorts racks |
| `worker/bot.js` | The bots: what they overlook, and their habits |
| `worker/index.js` | Cloudflare wrapper around `room.js` |

    npm install
    npm run dev      # play locally, one tab per player
    npm test
    npm run stamp    # after every change in docs/, sets the build tag

**Debug mode** (a switch when creating a room) records moves, connections and errors without names or
tiles. The host can save the log to `logs/` on the `debug-logs` branch.
