// The three tiles on the home page. They lean toward the mouse and can be pulled about. Tapping a
// number deals another set around the joker, and tapping the joker breaks the ice.
import { isJoker } from './game.js';

const FIRST = [6, 200, 19]; // 7, joker, 7
const HOME = 0.13, SLOW = 0.78; // how hard a tile is pulled back, and how much of its speed it keeps
const REACH = 420; // how far away the mouse is noticed, in px
const TAP = 6;

const pick = n => Math.floor(Math.random() * n);
// Two numbers that make a set with a joker between them.
function deal() {
  const color = pick(4), n = pick(13);
  if (pick(2)) return [color * 13 + n, 200, (color + 1 + pick(3)) % 4 * 13 + n];
  const low = Math.min(n, 10);
  return [color * 13 + low, 200, color * 13 + low + 2];
}

// makeTile(id) draws a tile. calm: no motion at all.
export function logo(makeTile, calm) {
  const fan = document.createElement('div');
  fan.className = 'fan';
  fan.ariaHidden = 'true';
  const spots = FIRST.map(id => {
    const node = document.createElement('span');
    node.className = 'spot';
    node.append(makeTile(id));
    return { node, id, x: 0, y: 0, vx: 0, vy: 0, turnX: 0, turnY: 0, to: { x: 0, y: 0, turnX: 0, turnY: 0 } };
  });
  fan.append(...spots.map(s => s.node));
  if (calm) return fan;
  fan.classList.add('alive');

  // They come in from the sides, with the joker last.
  [[-70, 0, -14], [0, -46, 0], [70, 0, 14]].forEach(([x, y, tilt], i) => spots[i].node.animate(
    [{ translate: `${x}px ${y}px`, rotate: tilt + 'deg', opacity: 0 }, { translate: '0 0', rotate: '0deg', opacity: 1 }],
    { duration: 520, delay: i === 1 ? 260 : 0, easing: 'cubic-bezier(.3, 1.5, .5, 1)', fill: 'backwards' }));

  let held = null, frame = 0, dealing = false;
  const step = () => {
    frame = 0;
    if (!fan.isConnected) return;
    let moving = false;
    for (const s of spots) {
      if (held?.spot === s) { s.x = s.to.x; s.y = s.to.y; } else for (const [k, v] of [['x', 'vx'], ['y', 'vy']]) {
        s[v] = (s[v] + (s.to[k] - s[k]) * HOME) * SLOW;
        s[k] += s[v];
      }
      for (const k of ['turnX', 'turnY']) s[k] += (s.to[k] - s[k]) * .16;
      if (Math.abs(s.vx) + Math.abs(s.vy) + ['x', 'y', 'turnX', 'turnY'].reduce((a, k) => a + Math.abs(s.to[k] - s[k]), 0) > .05) moving = true;
      s.node.style.transform = `perspective(500px) translate(${s.x.toFixed(2)}px, ${s.y.toFixed(2)}px) rotateX(${s.turnX.toFixed(2)}deg) rotateY(${s.turnY.toFixed(2)}deg)`;
    }
    if (moving) wake();
  };
  const wake = () => { frame ||= requestAnimationFrame(step); };

  // Each tile leans toward the mouse, more so when it is close, and the nearest ones rise a little.
  const lean = e => {
    const box = fan.getBoundingClientRect(), wide = box.width / spots.length;
    spots.forEach((s, i) => {
      if (held?.spot === s) return;
      const dx = e.clientX - box.left - wide * (i + .5), dy = e.clientY - box.top - box.height / 2, near = Math.max(0, 1 - Math.hypot(dx, dy) / REACH);
      s.to = { x: 0, y: -10 * near ** 4, turnX: -Math.max(-1, Math.min(1, dy / 120)) * 22 * near, turnY: Math.max(-1, Math.min(1, dx / 120)) * 22 * near };
    });
    wake();
  };
  const rest = () => { for (const s of spots) s.to = { x: 0, y: 0, turnX: 0, turnY: 0 }; wake(); };

  const stop = new AbortController(), on = (type, run) => addEventListener(type, e => (fan.isConnected ? run(e) : stop.abort()), { signal: stop.signal });
  on('pointermove', e => {
    if (held && e.pointerId === held.pointer) {
      const x = e.clientX - held.x, y = e.clientY - held.y;
      held.far = Math.max(held.far, Math.hypot(x, y));
      Object.assign(held.spot.to, { x, y, turnX: 0, turnY: Math.max(-25, Math.min(25, e.movementX * 2)) });
    }
    if (e.pointerType === 'mouse') lean(e);
    else wake();
  });
  const letGo = e => {
    if (e.pointerId !== held?.pointer) return;
    const { spot, far } = held;
    held = null;
    spot.node.classList.remove('held');
    if (e.type === 'pointerup' && far < TAP) { if (isJoker(spot.id)) shatter(spot); else redeal(spots.indexOf(spot)); }
    if (e.pointerType === 'mouse') lean(e); else rest();
  };
  on('pointerup', letGo);
  on('pointercancel', letGo);
  document.documentElement.addEventListener('pointerleave', () => { if (!held) rest(); }, { signal: stop.signal });
  spots.forEach(s => s.node.addEventListener('pointerdown', e => {
    if (e.button || held) return;
    e.preventDefault();
    held = { spot: s, pointer: e.pointerId, x: e.clientX - s.x, y: e.clientY - s.y, far: 0 };
    s.vx = s.vy = 0;
    s.to = { ...s.to, x: s.x, y: s.y };
    s.node.classList.add('held');
  }));

  // Turns the tiles over to another set, starting with the one that was tapped.
  async function redeal(first) {
    if (dealing) return;
    dealing = true;
    let next;
    do next = deal(); while (next[0] === spots[0].id || next[2] === spots[2].id);
    await Promise.all([first, 2 - first].map(async (at, i) => {
      const s = spots[at], turn = (from, to, easing, delay) => s.node.firstChild.animate([{ transform: `perspective(400px) rotateY(${from}deg)` }, { transform: `perspective(400px) rotateY(${to}deg)` }], { duration: 170, delay, easing, fill: 'both' }).finished;
      await turn(0, 90, 'ease-in', i * 130);
      s.id = next[at];
      s.node.replaceChildren(makeTile(s.id));
      await turn(-90, 0, 'cubic-bezier(.3, 1.6, .5, 1)', 0);
    }));
    dealing = false;
  }
  // The snowflake flies apart and grows back.
  function shatter(s) {
    if (s.node.querySelector('.shard')) return;
    const flake = s.node.querySelector('svg');
    for (let i = 0; i < 12; i++) {
      const bit = document.createElement('i'), way = (i + Math.random() * .7) / 12 * 2 * Math.PI, far = 55 + pick(50), x = Math.cos(way) * far, y = Math.sin(way) * far;
      bit.className = 'shard';
      if (i % 3 === 0) bit.append(flake.cloneNode(true));
      s.node.append(bit);
      bit.animate([{ transform: 'translate(-50%, -50%) scale(.4)', opacity: 1 },
        { transform: `translate(-50%, -50%) translate(${x}px, ${y}px) rotate(${pick(300) - 150}deg)`, opacity: 1, offset: .45, easing: 'ease-in' },
        { transform: `translate(-50%, -50%) translate(${x * 1.15}px, ${y + 55}px) rotate(${pick(500) - 250}deg) scale(.5)`, opacity: 0 }],
      { duration: 800 + pick(300), easing: 'cubic-bezier(.1, .8, .4, 1)' }).finished.then(() => bit.remove());
    }
    flake.animate([{ scale: 1 }, { scale: 0, offset: .12 }, { scale: 0, offset: .45 }, { scale: 1.2, offset: .8 }, { scale: 1 }], { duration: 1000, easing: 'ease-out' });
    s.node.firstChild.animate([{ translate: '0 0' }, { translate: '-3px 1px' }, { translate: '3px -1px' }, { translate: '-2px 0' }, { translate: '0 0' }], { duration: 260 });
    for (const other of spots) if (other !== s) { other.vx += Math.sign(spots.indexOf(other) - 1) * 9; }
    wake();
  }
  return fan;
}
