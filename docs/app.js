import { MIN_PLAYERS, MAX_PLAYERS, OPENING, COLORS, isJoker, num, col, readSet, check, rackPoints, copiesFor, moveTiles, arrange, inOrder, sameSets, chain, toCells, rowsFor, placesFor, SIDE, ROWS } from './game.js';
import { TRAITS, PRESETS, levelOf } from './traits.js';
import { connect, playersHere, trace, VERSION } from './net.js';
import { sortRack } from './solver.js';
import { sortedCells, putOnRack, ownCells, strips } from './rack.js';
import { t, fill, LANGUAGES, language, setLanguage } from './strings.js';
import { entryName, logFile, githubLink } from './debuglog.js';
import { CHANGES } from './changes.js';
import './tooltip.js';
import { randomName } from './names.js';
import { GAMES_URL, REPORT_REPO, LOG_BRANCH } from './config.js';
import { cleanName, NAME_MAX, CLOCKS, readTime, LENGTHS } from './room.js';
import { keepBarShrunk, barShowing } from './addressbar.js';
import qrcode from './vendor/qrcode.js';

const BUILD = document.querySelector('meta[name=build]')?.content || 'unknown'; // changes with every update
const $app = document.getElementById('app');
const store = {
  get(k) { try { return localStorage.getItem('ice-breaker:' + k) ?? ''; } catch { return ''; } },
  set(k, v) { try { localStorage.setItem('ice-breaker:' + k, v); } catch {} },
};

// el('button.btn', { onclick }, child, ...) builds DOM. Text is never parsed as HTML.
function el(spec, props = {}, ...kids) {
  const [tag, ...cls] = spec.split('.');
  const e = document.createElement(tag || 'div');
  if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (v == null) continue;
    if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter(k => k != null && k !== false));
  return e;
}

const TOAST_MS = 2400;
const toasts = []; // shown one after another, so none is lost
function toast(text) {
  if (toasts.includes(text) || toasts.length > 5) return;
  toasts.push(text);
  if (toasts.length === 1) nextToast();
}
function nextToast() {
  const e = document.getElementById('toast');
  if (!toasts.length) return;
  e.textContent = toasts[0];
  e.classList.add('show');
  setTimeout(() => {
    e.classList.remove('show');
    setTimeout(() => { toasts.shift(); nextToast(); }, 500);
  }, TOAST_MS);
}

// ---- Icons and marks -------------------------------------------------------
const icon = path => {
  const s = el('span.icon', { ariaHidden: 'true' });
  s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
  return s;
};
const BOOK = '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.300c-.7.4-1 .9-1 1.700M12 17v.01"/>';
const COPY = '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/>';
const SIGNAL = '<path d="M2.5 9a14 14 0 0 1 19 0M6 12.8a9 9 0 0 1 12 0M9.3 16.4a4.2 4.2 0 0 1 5.4 0M12 20v.01"/>';
const CROSS = '<path d="M6 6l12 12M18 6L6 18"/>';
const PEOPLE = '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.5A6.5 6.5 0 0 1 21.5 20"/>';
const HOUSE = '<path d="M3.500 11.500 12 4l8.500 7.500M6 9.500V20h12V9.500M10 20v-5.500h4V20"/>';
const DICE = '<rect x="4" y="4" width="16" height="16" rx="3.500"/><path d="M9 9v.01M15 9v.01M12 12v.01M9 15v.01M15 15v.01"/>';
const HISTORY = '<path d="M3.500 12a8.500 8.500 0 1 0 2.800-6.300L3.500 8.200M3.500 3.500v4.700h4.700M12 7.500V12l3 2"/>';
const ADD_BOT = '<path d="M12 8V4.500M9.500 13v1M14.500 13v1M2.500 12v3M21.500 12v3"/><rect x="5.500" y="8" width="13" height="11" rx="2.500"/>';
const SLIDERS = '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>';
const STOP = '<circle cx="12" cy="12" r="9"/><rect x="9" y="9" width="6" height="6" rx=".5"/>';
const PEN = '<path d="M4 20l1-4.5L16.5 4 20 7.5 8.5 19z"/>', CROWN = '<path d="M4 18h16M4.5 14.5 3 6.5l5 3.5 4-6 4 6 5-3.5-1.5 8z"/>';
const EXIT = '<path d="M14 4H6v16h8M11 12h10M17.5 8.5 21 12l-3.5 3.5"/>', BUG = '<path d="M8 9a4 4 0 0 1 8 0v6a4 4 0 0 1-8 0zM4 8l4 2M20 8l-4 2M3.5 13H8M16 13h4.5M4 19l4-2M20 19l-4-2"/>';
// Words on wide screens, icons on phones.
const tool = (path, label, onclick, cls = '') => el('button.link.tool' + cls, { onclick, title: label, ariaLabel: label }, icon(path), el('span.word', {}, label));
const SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>', MOON = '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.500z"/>';


const UNDO = '<path d="M9 5 4 10l5 5M4.5 10H14a5.500 5.500 0 0 1 0 11h-3"/>', RESET = '<path d="M4 4v6h6M4.600 10A8.500 8.500 0 1 1 3.700 14"/>';
// A hand that swipes up, leaving a trail.
const SWIPE = '<svg viewBox="0 0 96 120"><path class="trail" pathLength="1" d="M42 92V22"/><path class="tipend" d="M30 32 42 20l12 12"/><g class="hand"><path d="M36 78V50a6 6 0 0 1 12 0v18l17 4.500a8 8 0 0 1 5.800 9.300L67.500 97a10 10 0 0 1-9.800 8H45a12 12 0 0 1-9.600-4.800L24.500 86a5.500 5.500 0 0 1 8.200-7.300z"/></g></svg>';
const ROBOT = '<svg viewBox="0 0 24 24"><path d="M11 3h2v4h5a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h5z"/><path class="cut" d="M9 12v1.500M15 12v1.500M9.500 17h5"/></svg>';

// ---- Tiles -----------------------------------------------------------------
const FLAKE = '<svg viewBox="0 0 24 24"><path d="M12 2v20M3.300 7l17.400 10M20.700 7 3.300 17M12 6.500 9.500 4M12 6.500 14.500 4M12 17.500 9.500 20M12 17.500l2.500 2.500M7.200 9.200 3.800 10M7.200 9.200 6.400 5.800M16.800 14.800l3.400-.8M16.800 14.800l.8 3.400M16.800 9.200l.8-3.400M16.800 9.200l3.400.8M7.200 14.800l-.8 3.400M7.200 14.800 3.800 14"/></svg>';
const tileName = id => (isJoker(id) ? t('joker') : t('tile', { color: t('color')[COLORS[col(id)]], n: num(id) }));
function tileEl(id, tag = 'span') {
  const e = el(tag + '.tile.' + (isJoker(id) ? 'joker' : COLORS[col(id)]), { ariaLabel: tileName(id) });
  if (tag === 'button') e.type = 'button'; else e.setAttribute('role', 'img');
  e.innerHTML = isJoker(id) ? FLAKE : `<b>${num(id)}</b>`;
  e.tile = id;
  return e;
}

// Full screen, where the browser allows it. iPhones do not; there, swipeTip helps instead. Opened
// from the Home Screen there are no browser bars, so no button either.
const FULL = '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>', UNFULL = '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>';
const root = document.documentElement, installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const canFill = (document.fullscreenEnabled || document.webkitFullscreenEnabled) && !/iPhone|iPod/.test(navigator.userAgent);
const isFull = () => !!(document.fullscreenElement ?? document.webkitFullscreenElement);
function paintFull(b) {
  b.replaceChildren(icon(isFull() ? UNFULL : FULL));
  b.title = b.ariaLabel = t(isFull() ? 'exitFull' : 'fullScreen');
}
for (const type of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(type, () => document.querySelectorAll('.fullbtn').forEach(paintFull));
function fullButton() {
  if (installed || !canFill) return null;
  const b = el('button.link.iconbtn.fullbtn', { type: 'button', onclick: () => {
    const go = isFull() ? (document.exitFullscreen ?? document.webkitExitFullscreen).call(document) : (root.requestFullscreen ?? root.webkitRequestFullscreen).call(root);
    go?.catch?.(() => {}); // the browser said no
  } });
  paintFull(b);
  return b;
}
const GLOBE = '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5.5 5.5 5.5 12.5 0 18M12 3c-5.5 5.5-5.5 12.5 0 18"/>';
// Opens a short list of languages. Choosing one redraws the page in place.
function languageButton() {
  const box = el('.language');
  const close = () => { box.querySelector('.menu')?.remove(); b.ariaExpanded = 'false'; removeEventListener('pointerdown', outside, true); removeEventListener('keydown', escape); };
  const outside = e => { if (!box.contains(e.target)) close(); };
  const escape = e => { if (e.key === 'Escape') { close(); b.focus(); } };
  const b = el('button.link.iconbtn', { type: 'button', title: t('language'), ariaLabel: t('language'), ariaHasPopup: 'true', ariaExpanded: 'false', onclick: () => {
    if (box.querySelector('.menu')) return close();
    box.append(el('.menu', {}, Object.entries(LANGUAGES).map(([tag, name]) => el('button', { type: 'button', lang: tag, ariaPressed: String(tag === language()), onclick: () => {
      close();
      setLanguage(tag);
      if (!state) return home();
      const old = table;
      old?.stop();
      table = null;
      render();
      if (old && table) { // a move being tried and the player's own arrangement stay
        for (const k of ['draft', 'past', 'own', 'moved']) table[k] = old[k];
        drawTable();
      }
    } }, name))));
    b.ariaExpanded = 'true';
    addEventListener('pointerdown', outside, true);
    addEventListener('keydown', escape);
  } }, icon(GLOBE));
  box.append(b);
  return box;
}
function themeButton() {
  const b = el('button.link.iconbtn', { type: 'button', onclick: () => {
    if (root.dataset.theme === 'light') delete root.dataset.theme; else root.dataset.theme = 'light';
    store.set('theme', root.dataset.theme ?? 'dark');
    paint();
  } });
  const paint = () => {
    const light = root.dataset.theme === 'light';
    b.replaceChildren(icon(light ? MOON : SUN));
    b.title = b.ariaLabel = t(light ? 'toDark' : 'toLight');
    document.querySelector('meta[name=theme-color]').content = light ? '#e9edf3' : '#36393f';
  };
  paint();
  return b;
}

// ---- Profile ---------------------------------------------------------------
const me = { name: cleanName(store.get('name')), avatar: store.get('avatar') };
const HUES = ['#2f59d9', '#a8390f', '#0d7a58', '#7a3fa8', '#8a5a00', '#a32f68'];

const BOT = 'bot'; // bots show a robot where people show a picture or a letter
function paintAvatar(node, name, src, seed = 0) {
  const sig = name + '|' + src;
  node.classList.toggle('isbot', src === BOT);
  if (node.sig === sig) return node;
  node.sig = sig;
  node.style.backgroundImage = src && src !== BOT ? `url("${src}")` : '';
  node.style.backgroundColor = HUES[seed % HUES.length];
  if (src === BOT) node.innerHTML = ROBOT;
  else node.textContent = src ? '' : [...(name || '?')][0].toUpperCase();
  return node;
}

async function shrinkPicture(file) { // center crop to 128 px so it is quick to share
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const s = Math.min(img.naturalWidth, img.naturalHeight), size = 128;
    const c = el('canvas', { width: size, height: size }), x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, size, size);
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size);
    return c.toDataURL('image/jpeg', 0.82);
  } finally { URL.revokeObjectURL(url); }
}

function profileFields(draft) {
  const av = el('.avatar');
  const clear = el('button.link.muted', { type: 'button', onclick: () => { draft.avatar = ''; paint(); } }, t('removePicture'));
  const paint = () => { paintAvatar(av, draft.name, draft.avatar); clear.hidden = !draft.avatar; };
  const file = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => {
    if (!file.files[0]) return;
    try { draft.avatar = await shrinkPicture(file.files[0]); paint(); draft.changed?.(); } catch { toast(t('err_picture')); }
    file.value = '';
  } });
  const name = el('input.field', { value: draft.name, placeholder: t('namePlaceholder'), autocomplete: 'nickname', oninput: e => !e.isComposing && tidy(), oncompositionend: () => tidy() });
  name.setAttribute('aria-describedby', 'name-rule');
  const tidy = () => {
    const ok = cleanName(name.value);
    rule.classList.toggle('hit', ok !== name.value);
    if (ok !== name.value) name.value = ok;
    draft.name = ok;
    paint();
    draft.changed?.();
  };
  const rule = el('small', { id: 'name-rule' }, t('nameRule', { n: NAME_MAX }));
  paint();
  return el('div', {}, el('.me', {},
    el('button.pic', { type: 'button', ariaLabel: t('changePicture'), title: t('changePicture'), onclick: () => file.click() }, av),
    el('label', {}, t('yourName'), el('span.namebox', {}, name,
      el('button.reroll', { type: 'button', title: t('randomName'), ariaLabel: t('randomName'), onclick: () => { name.value = randomName(); tidy(); } }, icon(DICE))), rule), file), clear);
}
const saveMe = d => { me.name = d.name.trim(); me.avatar = d.avatar; for (const s of ['', mySlot]) { store.set('name' + s, me.name); store.set('avatar' + s, me.avatar); } };
const profile = () => ({ name: me.name, avatar: me.avatar });

function dialog(...kids) {
  const d = el('dialog', { onclose: () => d.remove(), onclick: e => { if (e.target === d) d.close(); } }, el('div', {}, kids.map(k => typeof k === 'function' ? k(() => d.close()) : k)));
  d.tabIndex = -1;
  document.body.append(d);
  d.showModal();
  d.focus({ preventScroll: true }); // otherwise the browser jumps to the first button, often at the bottom
  d.scrollTop = 0;
  return d;
}
// The build number, wherever it shows, with the change log beside it.
const buildLine = (text = `build ${BUILD}`) => el('.build', {}, el('small.muted', {}, text),
  el('button.logbtn', { type: 'button', title: t('changeLog'), ariaLabel: t('changeLog'), onclick: e => { e.currentTarget.closest('dialog')?.close(); changeLog(); } }, icon(HISTORY)));
// A timeline: the date is written once, beside the first change of its day, and a build on its first entry.
function changeLog() {
  const day = new Intl.DateTimeFormat(language(), { year: 'numeric', month: language() === 'en' ? 'short' : 'numeric', day: 'numeric', timeZone: 'UTC' });
  let shown;
  dialog(el('h2', {}, t('changeLog')), el('ol.changes', { tabIndex: 0, ariaLabel: t('changeLog') }, CHANGES.flatMap(c => c.items.map((x, i) => {
    const same = shown === (shown = x.build);
    return el('li', {}, el('.when', {}, !i && el('time', { dateTime: c.date }, day.format(new Date(c.date))), !same && el('small', {}, x.build)), el('span', {}, x[language()]));
  }))),
    close => el('.row', {}, el('button.btn.primary', { onclick: close }, t('close'))));
}
function editProfile() {
  const draft = { ...me };
  dialog(el('h2', {}, t('profile')), profileFields(draft), close => el('.row', {},
    el('button.btn.primary', { onclick: () => { saveMe(draft); net?.send({ t: 'profile', ...profile() }); close(); } }, t('save')),
    el('button.btn', { onclick: close }, t('cancel'))));
}
function credit() {
  const [before, rest] = t('madeBy', { maker: '\u0000', claude: '\u0001' }).split('\u0000'), [mid, end] = rest.split('\u0001');
  return el('p.credit', {}, before, el('strong', {}, 'Nvertd'), mid, el('a', { href: 'https://claude.ai', target: '_blank', rel: 'noopener' }, 'Claude'), end);
}
function howTo() {
  dialog(el('h2', {}, t('howTo')), el('dl', {}, t('rules').map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b)))), credit(),
    close => el('.row', {}, el('button.btn.primary', { onclick: close }, t('close'))));
}

// ---- Identity: survives reloads, but separate tabs are separate players -----
let mySlot = 'x';
async function myKey() {
  const make = slot => {
    let k = store.get('key' + slot);
    if (!k) store.set('key' + slot, k = crypto.randomUUID());
    return k;
  };
  const claim = slot => { mySlot = slot; return make(slot); };
  if (!navigator.locks) return claim(0);
  let hint = '';
  try { hint = sessionStorage.getItem('ice-breaker:slot'); } catch {}
  for (const slot of [...new Set([hint || 0, 0, 1, 2, 3, 4, 5, 6, 7].map(Number))]) {
    const got = await new Promise(done => {
      navigator.locks.request('ice-breaker-slot-' + slot, { ifAvailable: true }, lock => {
        done(!!lock);
        if (lock) return new Promise(() => {}); // held until this tab closes
      });
    });
    if (got) { try { sessionStorage.setItem('ice-breaker:slot', slot); } catch {} return claim(slot); }
  }
  return crypto.randomUUID();
}
const keyReady = myKey();

// ---- Session ---------------------------------------------------------------
let net, state, avatars = {}, code = '', table;
const codeFromLink = () => (location.hash.slice(1).toUpperCase().match(/^[A-Z0-9]{5}$/) ?? [''])[0];
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');

async function enter(room, create, debug) {
  if (!me.name) saveMe({ ...me, name: randomName() });
  code = room;
  Object.assign(trace, { lines: [], stage: 0, tries: 0, began: Date.now(), onChange: null });
  connecting();
  const key = await keyReady;
  if (code !== room) return;
  net?.close();
  net = connect({ code, key, create, debug, profile, onMessage, onStatus: s => { if (s === 'lost' && state) toast(t('reconnecting')); } });
}
// ---- Connection status and report ------------------------------------------
const inApp = () => (navigator.userAgent.match(/\b(Line|FBAN|FBAV|Instagram|MicroMessenger|Discord|Telegram)\b/i) ?? [])[1] ?? (/; wv\)/.test(navigator.userAgent) ? 'app webview' : 'none');
const reportText = () => [
  `Ice Breaker connection report`,
  `version ${VERSION}, build ${BUILD}, ${new Date().toISOString()}`,
  `room ${code}, ${state ? 'joined' : 'not joined, reached step ' + trace.stage + ' of 2'}, attempts ${trace.tries}`,
  `online ${navigator.onLine}, network ${navigator.connection?.type ?? navigator.connection?.effectiveType ?? 'unknown'}, in-app browser ${inApp()}`,
  navigator.userAgent, '', ...trace.lines].join('\n');
async function copyReport() {
  try { await navigator.clipboard.writeText(reportText()); toast(t('reportCopied')); } catch { prompt(t('copyReport'), reportText()); }
}
// Opens a new GitHub issue with the report filled in. The link is built when it is
// pressed, so it always holds the latest lines.
function issueUrl() {
  const role = !state ? 'joining' : state.you === state.host ? 'host' : 'player';
  const title = `Connection report: ${role}, room ${code}${state ? '' : `, stuck after step ${trace.stage} of 2`}`;
  const all = reportText().split('\n'), head = all.slice(0, 6);
  let log = all.slice(6);
  const build = () => `https://github.com/${REPORT_REPO}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent('```\n' + [...head, ...log].join('\n') + '\n```\n')}`;
  while (build().length > 7500 && log.length > 1) log = ['(older lines left out)', ...log.slice(log[0].startsWith('(older') ? 2 : 1)]; // GitHub refuses longer addresses
  return build();
}
const sendButton = cls => {
  const a = el('a.btn' + cls, { href: '#', target: '_blank', rel: 'noopener' }, t('sendReport'));
  const fresh = () => { a.href = issueUrl(); };
  a.addEventListener('click', fresh);
  a.addEventListener('auxclick', fresh);
  return a;
};
function connInfo() {
  dialog(el('h2', {}, t('connInfo')), el('p', {}, t('connIntro')), el('pre.log', { tabIndex: 0 }, reportText()), el('p.muted', {}, t('reportNote')),
    close => el('.row', {}, sendButton('.primary'), el('button.btn', { onclick: copyReport }, t('copyReport')), el('button.btn', { onclick: close }, t('close'))));
}
function connecting() {
  const began = Date.now(), steps = ['stepServer', 'stepJoin'].map(k => el('li', {}, t(k)));
  const why = el('p.why', { role: 'status' }), tries = el('p.muted'), log = el('pre.log', { tabIndex: 0 });
  const more = el('details', {}, el('summary', {}, t('details')), log);
  const copy = el('button.btn', { onclick: copyReport }, t('copyReport')), send = sendButton('.primary'), privacy = el('small.muted', {}, t('reportNote'));
  screen(el('.home', {}, el('div.homebox', {}, el('h2', {}, t('connecting')), el('ol.steps', {}, steps), why, tries, more,
    el('.row', {}, send, copy, el('button.btn', { onclick: () => quit() }, t('cancel'))), privacy, buildLine(`v${VERSION} \u00b7 ${BUILD}`))));
  let best = 0; // the furthest any attempt got says most about the cause
  const paint = () => {
    if (!log.isConnected) { clearInterval(tick); trace.onChange = null; return; }
    best = Math.max(best, trace.stage);
    steps.forEach((s, i) => { s.className = i < trace.stage ? 'done' : i === trace.stage ? 'now' : ''; });
    const slow = Date.now() - began > 8000 || trace.tries > 1;
    for (const e of [why, tries, more, copy, send, privacy]) e.hidden = !slow;
    if (!slow) return;
    why.textContent = t('slow') + ' ' + t(best ? 'whyRoom' : 'whyServer');
    tries.textContent = t('attempt', { n: Math.max(1, trace.tries) });
    if (log.textContent !== trace.lines.join('\n')) log.textContent = trace.lines.join('\n');
  };
  const tick = setInterval(paint, 1000);
  trace.onChange = () => queueMicrotask(paint);
  paint();
}
function onMessage(msg) {
  if (msg.t === 'error') {
    if (msg.code === 'taken') return enter(newCode(), true, wantDebug);
    if (['missing', 'removed'].includes(msg.code) && store.get('last' + mySlot) === code) store.set('last' + mySlot, '');
    return quit(t('err_' + msg.code));
  }
  if (msg.t === 'notice') return toast(t('notice_' + msg.code, { name: msg.name }));
  if (msg.t === 'log') return showLogs(msg.entries);
  if (msg.t === 'avatars') avatars = msg.avatars;
  if (msg.t === 'state') {
    if (!state) { history.replaceState(null, '', '#' + code); store.set('room' + mySlot, code); store.set('last' + mySlot, code); if (msg.debug) net.send({ t: 'note', text: device() }); }
    catchUp(msg);
    state = msg;
    store.set('lastAt' + mySlot, Date.now());
  }
  if (state) render();
}
// The way back to a room lasts this long after leaving it.
const BACK_MS = 10 * 60 * 1000;
addEventListener('pagehide', () => { if (state) store.set('lastAt' + mySlot, Date.now()); });
const alone = () => !state.players.some(p => p.online && !p.bot && p.id !== state.you);
function quit(error) {
  if (state) {
    store.set('lastAt' + mySlot, Date.now());
    if (alone()) store.set('last' + mySlot, ''); // nobody is left to go back to
    if (!error) net?.send({ t: 'leave' }); // so the room knows it wasn't a lost connection
  }
  net?.close();
  table?.stop();
  net = state = table = null;
  avatars = {};
  code = '';
  store.set('room' + mySlot, '');
  history.replaceState(null, '', location.pathname + location.search);
  home(error);
}
// Everything about this game in one place. Ending and leaving still ask first.
// It closes by itself when the border has drained.
const SETTINGS_MS = 3250;
const settingsButton = () => el('button.link.iconbtn', { type: 'button', title: t('settings'), ariaLabel: t('settings'), onclick: settings }, icon(SLIDERS));
function settings() {
  const option = (path, label, run, cls = '') => close => el('button.btn.option' + cls, { type: 'button', onclick: () => { close(); run(); } }, icon(path), label);
  const d = dialog(el('h2', {}, t('settings')), close => el('.options', {},
    option(SIGNAL, t('connInfo'), connInfo)(close),
    state.you === state.host && state.game && state.game.phase !== 'over' && option(STOP, t('endGame'), endGame)(close),
    option(EXIT, t('leave'), leave, '.danger')(close)), buildLine(),
    close => el('.row', {}, el('button.btn.primary', { onclick: close }, t('close'))));
  d.classList.add('settings');
  const ring = el('span.countdown', { ariaHidden: 'true' });
  ring.innerHTML = '<svg><rect pathLength="1"/></svg>';
  ring.style.setProperty('--ms', SETTINGS_MS + 'ms');
  d.append(ring);
  const timer = setTimeout(() => d.close(), SETTINGS_MS);
  d.addEventListener('close', () => clearTimeout(timer));
}
function endGame() {
  dialog(el('h2', {}, t('endSure')), el('p', {}, t(state.match ? 'endMatch' : 'endText')), close => el('.row', {},
    el('button.btn.primary.first', { onclick: close }, t('keepPlaying')), el('button.btn.danger', { onclick: () => { close(); net?.send({ t: 'lobby' }); } }, t('endGame'))))
    .querySelector('.first').focus({ preventScroll: true }); // Enter keeps playing
}
function leave() {
  dialog(el('h2', {}, t('leaveSure')), el('p', {}, t(alone() ? 'leaveLast' : 'leaveText')), close => el('.row', {},
    el('button.btn.primary.first', { onclick: close }, t('stay')), el('button.btn.danger', { onclick: () => { close(); quit(); } }, t('leave'))))
    .querySelector('.first').focus({ preventScroll: true }); // Enter stays
}
async function copyCode() {
  try { await navigator.clipboard.writeText(code); toast(t('codeCopied')); } catch { prompt(t('copyCode'), code); }
}
async function copyLink() {
  try { await navigator.clipboard.writeText(location.href); toast(t('copied')); } catch { prompt(t('copyLink'), location.href); }
}

// ---- Debug mode ------------------------------------------------------------
let wantDebug = false;
const device = () => `device ${innerWidth}x${innerHeight} ${navigator.userAgent}`;
const report = text => { if (state?.debug) net?.send({ t: 'note', text: 'error ' + text }); };
addEventListener('error', e => report(`${e.message} ${(e.filename || '').split('/').pop()}:${e.lineno}`));
addEventListener('unhandledrejection', e => report(String(e.reason)));

function debugSetting() {
  const info = el('p.info', { id: 'debug-info', hidden: true }, t('debugInfo'));
  const more = el('button.infobtn', { type: 'button', title: t('debugWhat'), ariaLabel: t('debugWhat'), ariaExpanded: 'false', onclick: () => {
    info.hidden = !info.hidden;
    more.ariaExpanded = String(!info.hidden);
  } }, 'i');
  more.setAttribute('aria-controls', 'debug-info');
  const box = el('input', { type: 'checkbox', checked: wantDebug, onchange: () => { wantDebug = box.checked; } });
  box.setAttribute('role', 'switch');
  return el('.setting', {}, el('.settingrow', {}, el('label', {}, box, el('span', {}, t('debug'))), more), info);
}
// The debug page: every entry, newest first. Those chosen are saved or downloaded as one file.
function showLogs(entries) {
  if (!entries?.length) return;
  const list = entries.toReversed(), chosen = new Set([list[0]]);
  const boxes = list.map(e => el('input', { type: 'checkbox', checked: chosen.has(e), onchange: ev => { if (ev.target.checked) chosen.add(e); else chosen.delete(e); paint(); } }));
  const all = el('input', { type: 'checkbox', onchange: () => { list.forEach((e, i) => { boxes[i].checked = all.checked; if (all.checked) chosen.add(e); else chosen.delete(e); }); paint(); } });
  const save = el('a.btn.primary', { target: '_blank', rel: 'noopener' }), get = el('a.btn', {}, t('logDownload')), long = el('p.muted', { hidden: true }, t('logLong'));
  const paint = () => {
    const picked = list.filter(e => chosen.has(e));
    all.checked = picked.length === list.length;
    all.indeterminate = picked.length > 0 && !all.checked;
    URL.revokeObjectURL(get.href);
    for (const a of [save, get]) { a.removeAttribute('href'); a.ariaDisabled = String(!picked.length); }
    long.hidden = true;
    save.textContent = t('logSave');
    if (!picked.length) return;
    const file = logFile(picked, { title: 'Ice Breaker', code, backend: 'cloudflare', build: BUILD, connections: trace.lines });
    const github = githubLink(file, REPORT_REPO, LOG_BRANCH);
    save.href = github.href;
    save.textContent = t(github.fits ? 'logSave' : 'logUpload');
    long.hidden = github.fits;
    get.href = URL.createObjectURL(new Blob([file.text], { type: 'text/plain' }));
    get.download = file.name;
  };
  paint();
  dialog(el('h2', {}, t('getLog')), el('p.muted', {}, t('logIntro')),
    el('.logs', {}, el('.logpick', {}, list.length > 1 && el('label.all', {}, all, t('logAll')), el('.loglist', {}, list.map((e, i) => el('label', {}, boxes[i], entryName(e))))),
      el('.logview', {}, el('small.muted', {}, t('logLatest', { name: entryName(list[0]) })), el('pre.log', { tabIndex: 0 }, list[0].lines.join('\n')))),
    long, close => el('.row', {}, save, get, el('button.btn', { onclick: close }, t('close')))).classList.add('debugpage');
}
const debugTools = () => !state.debug ? null : state.you === state.host
  ? tool(BUG, t('getLog'), () => net.send({ t: 'log' }), '.debugtag')
  : el('span.debugtag', { title: t('debugInfo') }, t('debugOn'));

// White on the dark theme, black on the light one, with a quiet border around it.
function qr() {
  const q = qrcode(0, 'M');
  q.addData(location.href);
  q.make();
  const n = q.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  const box = el('.qr', { role: 'img', ariaLabel: t('qrLabel', { code }) });
  box.innerHTML = `<svg viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges"><path d="${d}"/></svg>`;
  return box;
}

const screen = node => { table?.stop(); table = null; document.querySelector('dialog.settings')?.close(); $app.replaceChildren(node); keepBarShrunk(node.matches('.game')); };

// ---- Home ------------------------------------------------------------------
// Takes the button away once its time is up or everyone has left the room.
function watchBack(button, room, until, gone) {
  let empty = 0;
  const check = async () => {
    if (!button.isConnected) return;
    const here = Date.now() < until && !document.hidden ? await playersHere(room) : null; // null: could not tell
    if (!button.isConnected) return;
    empty = here === 0 ? empty + 1 : 0;
    // Asked twice, because players who only lost their connection are back within seconds.
    if (Date.now() >= until || empty > 1) {
      if (store.get('last' + mySlot) === room) store.set('last' + mySlot, '');
      button.remove();
      return gone();
    }
    setTimeout(check, Math.min(empty ? 3000 : 5000, Math.max(0, until - Date.now())));
  };
  check();
}
function home(error) {
  const invited = codeFromLink(), until = Number(store.get('lastAt' + mySlot)) + BACK_MS;
  if (Date.now() >= until) store.set('last' + mySlot, '');
  const last = store.get('last' + mySlot);
  const back = last && !invited && el('button.btn.primary', { onclick: () => enter(last, false) }, t('backTo', { code: last }));
  const create = el('button.btn' + (back ? '' : '.primary'), { onclick: () => enter(newCode(), true, wantDebug) }, t('createRoom'));
  const err = el('p.error', { role: 'alert', hidden: !error }, error || '');
  const draft = { ...me, changed: () => saveMe(draft) };
  const field = el('input.field', { maxLength: 5, placeholder: t('roomCode'), ariaLabel: t('roomCode'), autocomplete: 'off', spellcheck: false });
  const join = e => {
    e.preventDefault();
    const c = field.value.trim().toUpperCase();
    if (/^[A-Z0-9]{5}$/.test(c)) return enter(c, false);
    err.textContent = t('err_code');
    err.hidden = false;
  };
  screen(el('.home', {}, el('.corner.left', {}, el('a.link.iconbtn', { href: GAMES_URL, title: t('allGames'), ariaLabel: t('allGames') }, icon(HOUSE))), el('.corner', {}, fullButton(), languageButton(), themeButton()), el('div.homebox.split', {},
    el('.brand', {}, el('.fan', { ariaHidden: 'true' }, [6, 200, 19].map(id => tileEl(id))), el('h1', {}, t('title')), credit(), el('p', {}, t('tagline'))),
    el('.setup', {}, profileFields(draft), err,
    el('.actions', {},
      back,
      invited
        ? el('button.btn.primary', { onclick: () => enter(invited, false) }, t('joinRoom', { code: invited }))
        : [create, debugSetting(),
           el('form.joinrow', { onsubmit: join }, field, el('button.btn', {}, t('join')))],
      el('button.btn', { onclick: howTo }, t('howTo'))), buildLine()))));
  if (back) watchBack(back, last, until, () => create.classList.add('primary'));
}

// ---- Lobby -----------------------------------------------------------------
const nameOf = id => state.players.find(p => p.id === id)?.name ?? '';
const seedOf = id => Number(id.slice(1)) - 1;
const pictureOf = id => (state.players.find(p => p.id === id)?.bot ? BOT : avatars[id]);
const face = id => paintAvatar(el('.avatar'), nameOf(id), pictureOf(id), seedOf(id));

// The host chooses who starts; everyone else only sees the current choice.
function firstPicker(host) {
  const label = id => id === null ? [icon(DICE), t('random')] : [face(id), el('span.who', {}, nameOf(id))];
  const pick = state.pick ?? null;
  if (!host) return el('.first-shown', {}, el('span.muted', {}, t('goesFirst')), el('span.choice', {}, label(pick)));
  const option = id => el('button', { type: 'button', ariaPressed: String(pick === id), onclick: () => net.send({ t: 'first', id }) }, label(id));
  return el('.first-pick', {}, el('p.muted', {}, t('goesFirst')), el('.segment', { role: 'group', ariaLabel: t('goesFirst') }, option(null), state.players.filter(p => p.online).map(p => option(p.id))));
}

// How long a turn may take. The field keeps its text while the page is drawn again, and what is
// typed counts as soon as it is a time.
const own = { open: false, unit: 's', field: null };
function clockPicker(host) {
  const label = n => (n ? [n >= 60 && t('minutes', { n: Math.floor(n / 60) }), n % 60 > 0 && t('seconds', { n: n % 60 })].filter(Boolean).join(' ') : t('noClock'));
  const { clock } = state, send = n => { if (n !== state.clock) net.send({ t: 'clock', clock: n }); };
  if (!host) return el('.first-shown', {}, el('span.muted', {}, t('clock')), el('span.choice', {}, label(clock)));
  const fillIn = (n = clock) => {
    own.unit = n && n % 30 === 0 && n >= 60 ? 'm' : 's';
    own.field.value = n ? n / (own.unit === 'm' ? 60 : 1) : '';
  };
  own.field ??= el('input.field', { id: 'own-time', maxLength: 8, autocomplete: 'off', spellcheck: false, enterKeyHint: 'done', placeholder: '90', ariaLabel: t('customTime') });
  if (!own.open && !CLOCKS.includes(clock)) { own.open = true; fillIn(); }
  const units = ['s', 'm'].map(unit => el('button', { type: 'button', title: t(unit === 's' ? 'unitS' : 'unitM'), ariaLabel: t(unit === 's' ? 'unitS' : 'unitM'), onclick: () => {
    own.unit = unit;
    own.field.value = own.field.value.match(/[\d.,]+/)?.[0] ?? ''; // the button wins over a unit in the text
    update();
  } }, unit));
  const rule = el('small.muted', {}, t('timeRule'));
  const show = () => {
    const { seconds, unit } = readTime(own.field.value, own.unit), bad = own.field.value.trim() !== '' && seconds === null;
    own.unit = unit;
    units.forEach((b, i) => { b.ariaPressed = String('sm'[i] === unit); });
    own.field.ariaInvalid = String(bad);
    rule.classList.toggle('error', bad);
    return seconds;
  };
  const update = () => { const seconds = show(); if (seconds !== null) send(seconds); };
  own.field.oninput = () => {
    update();
    if (/^[\d.,\s]+[sm]$/i.test(own.field.value)) own.field.value = own.field.value.slice(0, -1).trim(); // the switch shows it now
  };
  own.field.onkeydown = e => {
    if (e.key !== 'Enter') return;
    if (/[^\d.,\s]/.test(own.field.value) && show() !== null) { fillIn(show()); show(); } // 1:30 becomes a plain number too
    own.field.blur();
  };
  show();
  return el('.first-pick', {}, el('p.muted', {}, t('clock')), el('.segment.six', { role: 'group', ariaLabel: t('clock') },
    CLOCKS.map(n => el('button', { type: 'button', ariaPressed: String(!own.open && clock === n), onclick: () => { own.open = false; send(n); lobby(); } }, label(n))),
    el('button', { type: 'button', ariaPressed: String(own.open), onclick: () => {
      if (!own.open) { own.open = true; fillIn(); lobby(); }
      own.field.focus();
      own.field.select();
    } }, t('custom'))),
    own.open && el('.owntime', {}, own.field, el('.segment.units', { role: 'group' }, units), rule));
}
function matchPicker(host) {
  const label = n => (n > 1 ? t('bestOf', { n }) : t('oneGame')), { length = 1 } = state, info = length > 1 && el('small.muted', {}, t('matchInfo', { n: length }));
  if (!host) return el('.first-shown', {}, el('span.muted', {}, t('match')), el('span.choice', {}, label(length)), info);
  return el('.first-pick', {}, el('p.muted', {}, t('match')), el('.segment.four', { role: 'group', ariaLabel: t('match') },
    LENGTHS.map(n => el('button', { type: 'button', ariaPressed: String(length === n), onclick: () => net.send({ t: 'length', length: n }) }, label(n)))), info);
}

// How well the bots play. The levels are presets of the traits under Advanced, and any other mix
// reads "Custom". The host sets them; the others only see the level.
let advanced = false; // whether the traits are showing
let dragging = false; // the page is not rebuilt under a slider that is being moved
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => {
  if (dragging) setTimeout(() => { dragging = false; if (state) render(); });
});
// The host's own changes show at once. Until the server has caught up with the latest one, its
// older answers must not move the sliders back.
let ahead = null; // { traits, until }
function changeTraits(traits, msg) {
  state.traits = traits;
  ahead = { traits, until: Date.now() + 2000 };
  net.send(msg);
}
function catchUp(msg) {
  if (!ahead) return;
  if (Date.now() > ahead.until || Object.keys(TRAITS).every(k => msg.traits[k] === ahead.traits[k])) ahead = null;
  else msg.traits = ahead.traits;
}
function slide(id, [min, max, step], label, change) {
  const output = el('output'), input = el('input', { id: 'slide-' + id, type: 'range', min, max, step, ariaLabel: label, onpointerdown: () => { dragging = true; }, oninput: () => change(Number(input.value)) });
  const set = (value, text) => {
    if (Number(input.value) !== value) input.value = value;
    output.textContent = text;
    input.style.setProperty('--at', (value - min) / (max - min)); // colors the track up to the handle
  };
  return { input, set, head: el('.levelname', {}, el('span', {}, label), output) };
}
function levelPicker(host) {
  const name = n => (n ? t('levelOf', { n }) : t('custom'));
  if (!host) return el('.first-shown', {}, el('span.muted', {}, t('botLevel')), el('span.choice', {}, name(levelOf(state.traits))));
  const choose = level => { changeTraits({ ...state.traits, ...PRESETS[level] }, { t: 'level', level }); show(); };
  const main = slide('level', [1, 5, 1], t('botLevel'), choose);
  main.input.onclick = () => { if (!levelOf(state.traits)) choose(Number(main.input.value)); }; // the same level again brings its preset back
  const rows = Object.keys(TRAITS).map(key => {
    const [label, hint] = t('trait')[key], s = slide(key, TRAITS[key], label, value => { changeTraits({ ...state.traits, [key]: value }, { t: 'trait', key, value }); show(); });
    const text = n => (key === 'reach' && n === TRAITS.reach[1] ? t('wholeTable') : TRAITS[key][1] === 100 ? t('percent', { n }) : String(n));
    return { box: el('.level', {}, s.head, s.input, el('small.muted', {}, hint)), show: () => s.set(state.traits[key], text(state.traits[key])) };
  });
  const show = () => {
    const level = levelOf(state.traits);
    main.set(level ?? nearest(), name(level));
    main.input.classList.toggle('custom', !level);
    rows.forEach(r => r.show());
  };
  show();
  const more = el('details.advanced', { open: advanced, ontoggle: () => { advanced = more.open; } }, el('summary', {}, t('advanced')), el('.traits', {}, rows.map(r => r.box)));
  return el('.bots', {}, el('.level', {}, main.head, main.input, el('.notches', { ariaHidden: 'true' }, [1, 2, 3, 4, 5].map(() => el('i')))), more);
}
// Where the level's handle rests for a mix of its own: the preset with the closest traits.
function nearest() {
  const far = l => Object.entries(PRESETS[l]).reduce((a, [k, v]) => a + Math.abs(v - state.traits[k]) / (TRAITS[k][1] - TRAITS[k][0]), 0);
  return Number(Object.keys(PRESETS).reduce((a, b) => (far(b) < far(a) ? b : a)));
}

function lobby() {
  const held = document.activeElement?.id; // the page is drawn again, so keep the keyboard where it was
  const host = state.you === state.host, online = state.players.filter(p => p.online).length;
  const act = (path, label, onclick) => el('button.act', { type: 'button', title: label, ariaLabel: label, onclick }, icon(path));
  const rows = state.players.map(p => el('li' + (p.online ? '' : '.gone'), {}, face(p.id), el('span.who', {}, p.name),
    p.id === state.host && el('span.crown', { title: t('host'), role: 'img', ariaLabel: t('host') }, icon(CROWN)),
    !p.online && el('small.muted', {}, t('offline')),
    p.id === state.you ? act(PEN, t('editProfile'), editProfile)
      : host && act(CROSS, t('removePlayer', { name: p.name }), () => net.send({ t: 'kick', id: p.id }))));
  while (rows.length < MAX_PLAYERS) rows.push(host ? el('li.empty', {}, el('button.addbot', { type: 'button', onclick: () => net.send({ t: 'bot' }) }, icon(ADD_BOT), el('span.who', {}, t('addBot')))) : el('li.empty', {}, el('.avatar'), el('span.who', {}, t('openSeat'))));
  const exit = el('button.link.iconbtn', { type: 'button', title: t('leave'), ariaLabel: t('leave'), onclick: leave }, icon(EXIT));
  screen(el('.home.lobby', {}, el('.corner.left', {}, exit), el('.corner', {}, debugTools(),
    el('button.btn.howto', { type: 'button', onclick: howTo }, t('howTo')),
    settingsButton(), fullButton(), languageButton(), themeButton()), el('div.homebox', {},
    el('.share', {},
      el('button.qrbtn', { type: 'button', title: t('copyLink'), ariaLabel: t('copyLink'), onclick: copyLink }, qr(), el('small.muted', {}, t('clickCopy'))),
      el('.coderow', {}, el('h1', {}, code), el('button.iconbtn', { type: 'button', title: t('copyCode'), ariaLabel: t('copyCode'), onclick: copyCode }, icon(COPY)))),
    el('ul.roster', {}, rows),
    state.players.some(p => p.bot) && levelPicker(host),
    clockPicker(host),
    matchPicker(host),
    online >= MIN_PLAYERS && firstPicker(host),
    host && el('button.btn.primary', { disabled: online < MIN_PLAYERS, onclick: () => net.send({ t: 'start' }) }, t('start')),
    online < MIN_PLAYERS ? el('p.muted', {}, t('needPlayers')) : !host && el('p.muted', {}, t('waitHost', { name: nameOf(state.host) })))));
  if (held?.startsWith('slide-') || held === 'own-time') document.getElementById(held)?.focus({ preventScroll: true });
}

// ---- Table: built once per game, then updated in place so things can animate -
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const act = msg => net?.send({ no: state.game.no, step: state.step, ...msg });

function buildTable(g) {
  const T = { no: g.no, step: null, people: [], tiles: new Map(), boxes: [], sel: new Set(), own: null, draft: null, past: [], busy: false, sort: store.get('sort') === 'group' ? 'group' : 'run' };
  const mineAt = g.seats.findIndex(s => s.id === state.you), n = g.seats.length;
  T.me = mineAt;
  g.seats.forEach((s, i) => {
    const mine = i === mineAt, P = { id: s.id, i, mine, avatar: el('.avatar'), name: el('.name'), clock: el('span.clock'), order: (i - mineAt + n) % n };
    P.count = el('span.count');
    P.frozen = el('span.frozen', { title: t('notOpen'), ariaLabel: t('notOpen'), role: 'img' }, String(OPENING));
    const who = el(mine ? 'button.who2' : '.who2', mine ? { type: 'button', title: t('profile'), onclick: editProfile } : {}, P.avatar, P.name);
    P.root = el('.person' + (mine ? '.self' : ''), {}, el('.idline', {}, who, P.clock, P.frozen, P.count));
    T.people.push(P);
  });
  const self = T.people[mineAt].root, small = (path, label, onclick) => el('button.btn.square', { type: 'button', title: label, ariaLabel: label, onclick }, icon(path));
  T.status = el('.status', { role: 'status' });
  T.pile = el('button.pile', { type: 'button', onclick: () => finishTurn({ t: 'draw' }) });
  T.sorter = el('button.btn.square.sorter', { type: 'button', onclick: () => { if (T.own) T.own = null; else T.sort = T.sort === 'run' ? 'group' : 'run'; store.set('sort', T.sort); drawTiles(T, state.game); } });
  T.undo = small(UNDO, t('undo'), () => { T.draft = T.past.pop(); T.sel.clear(); shareDraft(); });
  T.reset = small(RESET, t('reset'), () => { T.draft = null; T.past = []; T.sel.clear(); shareDraft(); });
  T.done = el('button.btn.pass', { type: 'button', onclick: () => finishTurn({ t: 'play', ...T.draft }) }, t('done'));
  T.rack = el('.rack', { role: 'group', ariaLabel: t('rack') });
  self.append(T.status, el('.tools', {}, T.sorter, T.undo, T.reset, T.pile, T.done), T.rack);
  T.board = el('.board', { role: 'group', ariaLabel: t('table') });
  T.lines = el('.lines');
  T.slot = el('.aim.slot', { hidden: true }); // where they would go on the rack
  T.aim = el('.aim', { hidden: true }); // where dragged tiles would land
  T.grid = el('.grid', {}, T.lines);
  T.board.append(T.grid);
  const others = T.people.filter(P => !P.mine).sort((a, b) => a.order - b.order);
  T.view = el('.game', {}, el('header.top', {}, T.debug = el('span'), T.match = el('button.link.matchtag', { type: 'button', title: t('match'), onclick: () => dialog(el('h2', {}, T.match.textContent), standings(), close => el('.row', {}, el('button.btn.primary', { onclick: close }, t('close')))) }), tool(BOOK, t('rulesShort'), howTo), settingsButton(), fullButton(), languageButton(), themeButton()),
    el('.others.of' + others.length, {}, others.map(P => P.root)), T.board, self);
  T.view.addEventListener('pointerdown', grab);
  T.view.addEventListener('contextmenu', e => { if (e.target.closest('.tile')) e.preventDefault(); }); // press and hold is ours
  T.view.addEventListener('click', e => { if (e.detail === 0) tapAt(e.target); }); // keyboard; pointers are handled when they lift
  T.tick = setInterval(() => drawClock(T), 250);
  T.stop = () => { clearInterval(T.tick); clearTimeout(T.asking); T.closeTip?.(); drop(); };
  screen(T.view);
  if (barShowing()) T.closeTip = swipeTip();
  return T;
}
// On iPhones only a finger can shrink the address bar. This asks for that swipe when the table opens
// with the bar showing. The swipe goes through to the page, and the window leaves as it starts.
const SWIPE_MS = 4000, SWIPED = 10; // ms, px
function swipeTip() {
  const ring = el('span.countdown', { ariaHidden: 'true' }), hand = el('.swipehand', { ariaHidden: 'true' });
  ring.innerHTML = '<svg><rect pathLength="1"/></svg>';
  ring.style.setProperty('--ms', SWIPE_MS + 'ms');
  hand.innerHTML = SWIPE;
  const tip = el('.swipetip', { role: 'status' }, el('.swipebox', {}, hand, el('h2', {}, t('swipeUp')), el('p.muted', {}, t('swipeWhy')), ring));
  const listening = new AbortController(), { signal } = listening, top = scrollY;
  let touching = false, startY = 0;
  const leave = () => { tip.style.pointerEvents = 'none'; setTimeout(() => tip.remove(), 200); };
  const close = () => {
    if (signal.aborted) return;
    listening.abort();
    clearTimeout(timer);
    tip.classList.add('gone');
    // It must stay under the finger until that lifts. Otherwise the page never hears that it did,
    // and the swipe can land on the table below instead of the page.
    if (!touching) leave();
  };
  const timer = setTimeout(close, SWIPE_MS);
  tip.addEventListener('touchstart', e => { touching = true; startY = e.touches[0].clientY; }, { passive: true });
  tip.addEventListener('touchmove', e => { if (startY - e.touches[0].clientY > SWIPED) close(); }, { passive: true });
  for (const type of ['touchend', 'touchcancel']) tip.addEventListener(type, e => {
    touching = e.touches.length > 0;
    if (signal.aborted && !touching) leave();
  }, { passive: true });
  addEventListener('scroll', () => { if (scrollY - top > SWIPED) close(); }, { signal, passive: true });
  addEventListener('resize', () => { if (!barShowing()) close(); }, { signal });
  document.body.append(tip);
  return close;
}
addEventListener('resize', () => { if (table) drawTiles(table, state.game, true); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && table) { drop(); if (table.sel.size) { table.sel.clear(); drawTiles(table, state.game); } } });

const canMove = () => table?.mine && !table.busy;
// Between turns the tiles on the own rack can still be picked and put in another order.
const canArrange = () => !!table && state.game.phase !== 'over';
const onRack = id => table.hand.includes(id);
const shown = () => (table.mine && table.draft) || (!table.mine && state.game.draft ? { table: state.game.draft, spots: state.game.draftSpots } : { table: state.game.table, spots: state.game.spots });
function finishTurn(msg) {
  const T = table;
  if (!canMove()) return;
  T.busy = true;
  T.sel.clear();
  act(msg);
  drawTable();
  setTimeout(() => { if (table === T && T.busy) { T.busy = false; drawTable(); } }, 3000); // the message was lost
}
function shareDraft() {
  act({ t: 'draft', ...shown() });
  drawTable();
}
// to: { cell }, { set }, or null for the rack.
function place(ids, to) {
  const T = table, g = state.game, before = shown(), fixed = new Set(g.table.flat());
  if (!to) {
    if (ids.some(id => fixed.has(id))) toast(t('stays'));
    ids = ids.filter(id => !fixed.has(id));
  }
  const after = moveTiles(before, ids, to);
  T.sel.clear();
  if (JSON.stringify(after) === JSON.stringify(before)) return drawTable();
  T.past.push(T.draft);
  T.draft = after;
  shareDraft();
}

// ---- Dragging and tapping ----
// A tap picks a tile up or, on a place on the table, puts the picked tiles there. Moving further
// drags. Shift-click, or press and hold, picks up the whole chain.
const HOLD_MS = 380;
let held = null; // { id, ids, x, y, ghost }
function grab(e) {
  if (e.button || held || !canArrange() || e.target.closest('.who2, .tools, .top')) return;
  const id = e.target.closest(canMove() ? '.rack .tile, .board .tile' : '.rack .tile')?.tile;
  held = { id, on: e.target, x: e.clientX, y: e.clientY, pointer: e.pointerId };
  addEventListener('pointermove', drag);
  addEventListener('pointerup', letGo);
  addEventListener('pointercancel', drop);
  if (id === undefined) return;
  if (e.shiftKey) { e.preventDefault(); takeChain(id); }
  else held.wait = setTimeout(() => { takeChain(id); navigator.vibrate?.(12); }, HOLD_MS);
}
function takeChain(id) {
  const T = table, { table: sets, spots } = shown(), at = sets.findIndex(s => s.includes(id));
  let row;
  if (at >= 0) { // everything that touches it, also across two sets
    const cells = new Map(sets.flatMap((s, i) => s.map((x, k) => [spots[i] + k, x])));
    let from = spots[at] + sets[at].indexOf(id), to = from;
    while (from % SIDE && cells.has(from - 1)) from--;
    while ((to + 1) % SIDE && cells.has(to + 1)) to++;
    row = Array.from({ length: to - from + 1 }, (_, i) => cells.get(from + i));
  }
  const meld = at < 0 && T.melds.find(s => s.includes(id));
  T.sel = new Set(meld || chain(at >= 0 ? row : T.own ? strips(T.place, T.across).find(s => s.includes(id)) : T.hand.slice(T.melds.flat().length), id, at < 0 && !T.own));
  if (held) held.chain = true;
  drawTiles(T, state.game);
}
// Picked tiles in the order they are laid: as they stand, or as a set if they make one.
function inHand() {
  const T = table, now = [...shown().table.flat(), ...T.hand], ids = now.filter(id => T.sel.has(id));
  return inOrder(ids) || (held?.chain && !ids.some(id => T.hand.includes(id))) ? ids : arrange(ids).flat();
}
function drag(e) {
  if (e.pointerId !== held?.pointer || held.id === undefined) return;
  const T = table, { w, h } = T.geo;
  if (!held.ghost) {
    if (Math.hypot(e.clientX - held.x, e.clientY - held.y) < 7) return;
    clearTimeout(held.wait);
    if (!T.sel.has(held.id)) T.sel = new Set([held.id]);
    held.ids = inHand();
    held.ghost = el('.ghost', {}, held.ids.map(id => tileEl(id)));
    held.ghost.style.setProperty('--tw', w + 'px');
    held.ghost.style.setProperty('--th', h + 'px');
    held.lead = (held.ids.indexOf(held.id) + .5) * w;
    document.body.append(held.ghost);
    drawTiles(T, state.game);
    held.ids.forEach(id => T.tiles.get(id).classList.add('lifted'));
  }
  const lift = e.pointerType === 'mouse' ? 0 : h * .9; // above the finger, so it can be seen
  const x = e.clientX - held.lead, y = e.clientY - h / 2 - lift;
  held.ghost.style.transform = `translate(${x}px, ${y}px)`;
  held.to = target(x + w / 2, y + h / 2, e.clientX, e.clientY - lift);
  T.view.querySelectorAll('.over').forEach(n => n.classList.remove('over'));
  T.aim.hidden = true;
  held.slot = held.to === null && (T.own || held.ids.every(onRack)) ? slotAt(x + w / 2, y + h / 2) : null;
  T.slot.hidden = held.slot === null;
  if (held.slot !== null) putRack(T, T.slot, held.slot, Math.min(held.ids.length, T.across));
  if (held.to?.set !== undefined) T.boxes[held.to.set].classList.add('over');
  else if (held.to) {
    T.aim.hidden = false;
    put(T, T.aim, Math.min(held.to.cell, held.to.cell - held.to.cell % SIDE + Math.max(0, SIDE - held.ids.length)), Math.min(held.ids.length, SIDE));
  }
}
// The cell of the rack for dragged tiles, from the middle of the first one.
function slotAt(x, y) {
  const T = table, { size, tall, left, rows } = T.rackGeo, box = T.rack.getBoundingClientRect(), clamp = (n, most) => Math.min(Math.max(0, most), Math.max(0, Math.floor(n)));
  return clamp((y - box.top) / tall, rows - 1) * T.across + clamp((x - box.left - left + GAP / 2) / (size + GAP), T.across - held.ids.length);
}
// Puts tiles elsewhere on the rack. From then on it stays as the player left it, until it is sorted again.
function arrangeRack(ids, cell) {
  const T = table, seat = state.game.seats[T.me], next = putOnRack(T.place, ids.filter(id => seat.rack.includes(id)), cell, T.across);
  if ([...next].every(([id, c]) => T.place.get(id) === c)) return;
  T.own = { n: T.across, at: new Map([...(T.own?.at ?? []), ...next]) };
}
// The whole sets among tiles that lie side by side.
function setsIn(ids) {
  const out = [];
  for (let i = 0; i < ids.length;) {
    let end = Math.min(ids.length, i + 13);
    while (end > i + 2 && !inOrder(ids.slice(i, end))) end--;
    if (end > i + 2) out.push(ids.slice(i, i = end)); else i++;
  }
  return out;
}
// The cell under a point of the page, or null outside the grid. near allows for a small miss.
function cellAt(x, y, near = 0) {
  const { w, h, rows } = table.geo, r = table.lines.getBoundingClientRect(), clamp = (n, most) => Math.min(most, Math.max(0, Math.floor(n)));
  if (Math.max(r.left - x, x - r.right, r.top - y, y - r.bottom) > near) return null;
  return clamp((y - r.top) / h, rows - 1) * SIDE + clamp((x - r.left) / w, SIDE - 1);
}
// Where the tiles in hand would go with others, if that is close: further than to a cell, which takes
// what lies over it. Measured in cells, from the middle of the first tile.
const PULL = 1.25;
function pull(x, y) {
  const { w, h } = table.geo, r = table.lines.getBoundingClientRect(), column = (x - r.left) / w - .5, row = (y - r.top) / h - .5;
  const [best] = placesFor(shown(), held.ids).map(p => ({ ...p, off: Math.hypot(p.column - column, p.row - row) })).sort((a, b) => a.off - b.off);
  return best?.off > PULL || !best ? null : best.cell === null ? { set: best.set } : { cell: best.cell };
}
// Where dragged tiles go: first is the middle of the first one, point the one being held.
// undefined: nowhere.
function target(firstX, firstY, x, y) {
  const T = table, b = T.board.getBoundingClientRect();
  if (document.elementFromPoint(x, y)?.closest('.self')) return null;
  if (!canMove()) return undefined;
  if (y < b.top || y > b.bottom) return undefined;
  const near = pull(firstX, firstY);
  if (near) return near;
  const { table: sets, spots } = shown(), under = cellAt(x, y);
  const set = under === null ? -1 : sets.findIndex((s, i) => under >= spots[i] && under < spots[i] + s.length);
  // Dropping on a set joins it, unless it is all on the move or only its own tiles come back.
  if (set >= 0 && !sets[set].every(id => held.ids.includes(id)) && !held.ids.includes(sets[set][under - spots[set]])) return { set };
  const cell = cellAt(firstX, firstY, T.geo.w * SIDE);
  return cell === null ? undefined : { cell };
}
function letGo(e) {
  if (e.pointerId !== held?.pointer) return;
  const h = held;
  // A swipe over the table is not a tap.
  if (!h.ghost) { drop(); return canArrange() && !h.chain && Math.hypot(e.clientX - h.x, e.clientY - h.y) < 12 && tapAt(h.on, e.clientX, e.clientY); }
  const from = new Map([...h.ghost.children].map(c => [c.tile, c.getBoundingClientRect()]));
  drop();
  table.from = from;
  const slotted = h.slot !== null && h.slot !== undefined;
  if (slotted) arrangeRack(h.ids, h.slot);
  if (h.to === undefined || !canMove() || (slotted && h.ids.every(onRack))) { table.sel.clear(); return drawTable(); }
  place(h.ids, h.to);
}
function drop() {
  removeEventListener('pointermove', drag);
  removeEventListener('pointerup', letGo);
  removeEventListener('pointercancel', drop);
  const h = held;
  held = null;
  clearTimeout(h?.wait);
  if (!h?.ghost || !table) return;
  h.ghost.remove();
  table.aim.hidden = table.slot.hidden = true;
  table.view.querySelectorAll('.lifted, .over').forEach(n => n.classList.remove('lifted', 'over'));
}
function tapAt(node, x, y) {
  const T = table;
  if (node.closest('.who2, .tools, .top, .others')) return;
  if (!canMove()) {
    const mine = canArrange() && node.closest('.rack .tile')?.tile;
    if (typeof mine !== 'number') T.sel.clear();
    else T.sel.has(mine) ? T.sel.delete(mine) : T.sel.add(mine);
    return drawTiles(T, state.game);
  }
  const id = node.closest('.tile')?.tile, some = T.sel.size > 0, set = id === undefined ? -1 : shown().table.findIndex(s => s.includes(id));
  if (some && set >= 0 && T.boxes[set].classList.contains('pick')) return place(inHand(), { set });
  if (id !== undefined) T.sel.has(id) ? T.sel.delete(id) : T.sel.add(id);
  else if (some && node.closest('.board')) {
    const cell = cellAt(x, y, 12);
    if (cell !== null) return place(inHand(), { cell });
  } else if (some && node.closest('.rack') && [...T.sel].some(i => !T.hand.includes(i))) return place(inHand(), null);
  else T.sel.clear();
  drawTiles(T, state.game);
}

// ---- Drawing ----
const byRun = (a, b) => isJoker(a) - isJoker(b) || col(a) - col(b) || num(a) - num(b) || a - b;
const FLIP_MS = 420;

function drawTiles(T, g, instant) {
  const { table: sets, spots } = shown(), onTable = new Set(sets.flat()), fixed = new Set(g.table.flat()), seat = g.seats[T.me], quick = instant || still();
  const was = new Map();
  if (T.drawn && !quick) for (const [id, e] of T.tiles) if (e.isConnected) was.set(id, e.getBoundingClientRect());
  for (const [id, r] of T.from ?? []) was.set(id, r);
  T.from = null;
  T.rows = Math.max(T.rows ?? 0, rowsFor(toCells(sets, spots))); // it never shrinks during a game
  const mine = seat.rack.filter(id => !onTable.has(id)), n = T.across = T.rack.clientWidth < 600 ? 10 : 22;
  if (T.own) {
    T.place = ownCells(T.own, mine, n);
    T.own = { n, at: new Map([...(T.own.n === n ? T.own.at : []), ...T.place]) };
    T.melds = strips(T.place, n).flatMap(setsIn);
  } else {
    const { sets, loose } = sortRack(mine, T.sort === 'run', copiesFor(g.seats.length));
    T.place = sortedCells(sets, loose, n);
    T.melds = sets;
  }
  T.hand = [...T.place.keys()].sort((a, b) => T.place.get(a) - T.place.get(b));
  const tile = id => {
    let e = T.tiles.get(id);
    if (!e) T.tiles.set(id, e = tileEl(id, 'button'));
    const chosen = T.sel.has(id);
    if (!onTable.has(id)) e.removeAttribute('style'); // its size and place on the table
    e.classList.toggle('chosen', chosen);
    e.ariaPressed = String(chosen);
    // Tiles laid this turn, or by the last player, stand out until the next move.
    e.classList.toggle('new', onTable.has(id) ? !fixed.has(id) || (g.phase === 'shown' || !T.moved) && !!g.last?.tiles.includes(id) : id === seat.got);
    return e;
  };
  fit(T);
  T.rack.replaceChildren(...T.melds.flatMap(s => strips(new Map(s.map(id => [id, T.place.get(id)])), n)).map(s => putRack(T, el('.meld'), T.place.get(s[0]), s.length)),
    ...T.hand.map(id => putRack(T, tile(id), T.place.get(id))), T.slot);
  const ids = T.mine ? [...T.sel] : [];
  T.boxes = sets.map((s, i) => {
    const e = el('.set' + (readSet(s) ? '' : '.open'));
    if (ids.length && !ids.some(id => s.includes(id)) && arrange([...s, ...ids]).every(readSet)) e.classList.add('pick');
    put(T, e, spots[i], s.length);
    return e;
  });
  sets.forEach((s, i) => s.forEach((id, k) => put(T, tile(id), spots[i] + k)));
  T.grid.replaceChildren(T.lines, ...T.boxes, T.aim, ...sets.flat().map(id => T.tiles.get(id)));
  T.grid.classList.toggle('pick', ids.length > 0);
  if (T.drawn && !quick) {
    const by = T.people[g.last?.by ?? g.turn], pile = T.pile.getBoundingClientRect();
    const mover = g.phase === 'play' && !T.mine && g.draft ? T.people[g.turn] : by;
    for (const id of [...onTable, ...T.hand]) {
      const e = T.tiles.get(id), to = e.getBoundingClientRect(), start = was.get(id) ?? (onTable.has(id) ? mover.avatar.getBoundingClientRect() : pile);
      const dx = start.left + start.width / 2 - to.left - to.width / 2, dy = start.top + start.height / 2 - to.top - to.height / 2, size = start.width / to.width;
      if (Math.abs(dx) + Math.abs(dy) < 2 && Math.abs(size - 1) < .04) continue;
      e.getAnimations().forEach(a => a.cancel());
      e.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${size})`, zIndex: 3 }, { transform: 'none', zIndex: 3 }], { duration: FLIP_MS, easing: 'cubic-bezier(.3, .7, .2, 1)' });
    }
  }
  // Tiles that went back to someone else's rack are no longer ours to show.
  for (const id of T.tiles.keys()) if (!onTable.has(id) && !seat.rack.includes(id)) T.tiles.delete(id);
  T.drawn = true;
  const toRuns = (T.sort === 'run') === !!T.own; // what it does next: sort the other way, or tidy up the player's own arrangement
  T.sorter.title = T.sorter.ariaLabel = t(toRuns ? 'byRun' : 'byGroup');
  T.sorter.replaceChildren(...(toRuns ? [6, 7] : [6, 19]).map(id => tileEl(id)));
  if (held?.ghost) held.ids.forEach(id => T.tiles.get(id)?.classList.add('lifted'));
}
// Puts something on the rack, some cells wide.
const GAP = 4;
function putRack(T, node, cell, wide = 1) {
  const { size, tall, left } = T.rackGeo, pad = node.classList.contains('meld') ? 3 : 0;
  node.style.left = left + cell % T.across * (size + GAP) - pad + 'px';
  node.style.top = Math.floor(cell / T.across) * tall + 5 - pad + 'px';
  if (!node.classList.contains('tile')) {
    node.style.width = wide * (size + GAP) - GAP + pad * 2 + 'px';
    node.style.height = Math.round(size * TALL) + pad * 2 + 'px';
  }
  return node;
}
// Puts something on the grid, some cells wide.
function put(T, node, cell, wide = 1) {
  const { w, h } = T.geo;
  node.style.left = cell % SIDE * w + 'px';
  node.style.top = Math.floor(cell / SIDE) * h + 'px';
  node.style.width = wide * w + 'px';
  node.style.height = h + 'px';
}
const TALL = 1.28; // height of a tile for a width of 1
// The largest tiles that fit without scrolling. Below the smallest size the table scrolls. The own
// rack and buttons are larger too, until the table needs their room.
function fit(T) {
  const phone = innerWidth <= 860, { across, rows } = T, box = T.board;
  for (const roomy of phone ? [true, false] : [rows <= ROWS]) {
    T.view.classList.toggle('roomy', roomy);
    const width = T.rack.clientWidth, size = Math.floor(Math.min(phone ? (roomy ? 34 : 28) : roomy ? 50 : 46, (width + GAP) / across - GAP)), tall = Math.round(size * TALL) + 10;
    const rackRows = Math.max(T.own ? Math.ceil((T.place.size + 2) / across) : 1, ...[...T.place.values()].map(c => Math.floor(c / across) + 1));
    T.rackGeo = { size, tall, rows: rackRows, left: (width - across * (size + GAP) + GAP) / 2 };
    T.rack.style.setProperty('--tw', size + 'px');
    T.rack.style.height = rackRows * tall + 'px';
    const pad = parseFloat(getComputedStyle(box).paddingLeft) * 2, W = (box.clientWidth - pad) / SIDE, H = (box.clientHeight - pad) / rows / TALL;
    const w = Math.floor(Math.min(60, W, Math.max(H, 20)));
    T.geo = { w, h: Math.floor(w * TALL), rows };
    if (w >= Math.floor(W)) break;
  }
  const { w, h } = T.geo;
  T.grid.style.setProperty('--tw', w + 'px');
  T.grid.style.setProperty('--th', h + 'px');
  put(T, T.lines, 0, SIDE);
  T.grid.style.width = SIDE * w + 'px';
  T.grid.style.height = T.lines.style.height = rows * h + 'px';
}

function drawClock(T) {
  const g = state?.game;
  if (!g || table !== T) return;
  T.people.forEach(P => {
    const on = g.phase === 'play' && g.turn === P.i && T.ends !== null;
    P.clock.hidden = !on;
    if (!on) return;
    const s = Math.max(0, Math.ceil(((T.waiting ? T.left : T.ends - Date.now())) / 1000));
    P.clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    P.clock.classList.toggle('low', s <= 10);
  });
  if (g.phase === 'play' && T.ends !== null && !T.waiting && Date.now() > T.ends + 700 && T.asked !== state.step) {
    T.asked = state.step;
    net.send({ t: 'time' });
  }
}

// The host can end the wait. It cannot be closed: it goes away when everyone is back.
function askHost(T, missing) {
  clearTimeout(T.asking);
  if (!missing.length || state.you !== state.host) {
    T.ask?.remove();
    T.ask = null;
    return;
  }
  const show = () => {
    if (table !== T) return;
    T.ask?.remove();
    T.ask = el('.ask', { role: 'alertdialog', ariaLabel: t('waitTitle') }, el('h2', {}, t('waitTitle')),
      el('.missing', {}, missing.map(id => el('.waitfor', {}, face(id), el('span.pname', {}, nameOf(id))))), el('p.muted', {}, t('waitText')),
      el('button.btn.danger', { onclick: () => net.send({ t: 'lobby' }) }, t('backToRoom')));
    T.view.append(T.ask);
  };
  if (T.ask) show();
  else T.asking = setTimeout(show, 1500); // a quick reload should not flash it
}

function statusText(T, g, missing) {
  const name = nameOf(g.seats[g.turn].id), seat = g.seats[T.me];
  if (missing.length) return [t('waiting', { names: missing.map(nameOf).join(t('sep')) })];
  if (g.phase === 'over') return [];
  if (g.phase === 'shown') {
    const { tiles, opened, drew } = g.last, n = tiles.length;
    return [opened && n ? t('opened', { name }) : n ? fill(t('laid')[Math.min(n, 2)], { name, n }) : t(drew ? 'drew' : 'passed', { name })];
  }
  if (!T.mine) return [t('turnOf', { name }), g.draft ? '' : t('thinking')];
  if (!T.moved) return [t('yourTurn'), seat.open ? t(g.pool ? 'playOrDraw' : 'playOrPass') : t('openFirst', { n: OPENING })];
  return [t('yourTurn'), T.check.why && T.check.why !== 'nothing' ? fill(t('why')[T.check.why], { n: T.check.points }) : T.check.why ? t('playOrDraw') : t('ready')];
}

function drawTable() {
  const g = state.game;
  if (table?.no !== g.no) table = buildTable(g);
  const T = table, first = T.step === null, over = g.phase === 'over', seat = g.seats[T.me];
  const missing = over ? [] : g.seats.filter(s => !state.players.find(p => p.id === s.id)?.online).map(s => s.id);
  if (T.step !== state.step) {
    T.step = state.step;
    T.past = [];
    T.busy = false;
    T.draft = g.phase === 'play' && g.turn === T.me && g.draft ? { table: g.draft, spots: g.draftSpots } : null; // a reload finds the tiles where they were
  }
  T.waiting = missing.length > 0;
  T.mine = !over && !T.waiting && g.phase === 'play' && g.turn === T.me;
  // Tiles in hand stay in hand while the others play, as long as they are on the own rack.
  const own = new Set(over ? [] : seat.rack), laid = new Set(shown().table.flat()), loose = id => own.has(id) && !laid.has(id);
  if (first || !T.mine || T.fresh !== state.step) {
    T.fresh = state.step;
    T.sel = new Set([...T.sel].filter(loose));
    if (held && !(held.ids ?? [held.id]).every(loose)) drop();
  }
  const now = shown().table;
  T.check = check(g.table, seat, now);
  T.moved = !sameSets(now, g.table); // tidying up still leaves the choice to draw
  if (T.got !== state) { // a new message, and not just a redraw
    T.got = state;
    T.left = g.left;
    T.ends = g.left === null ? null : Date.now() + g.left;
  }
  T.debug.replaceChildren(debugTools() ?? '');
  const { match } = state;
  T.match.hidden = !match;
  if (match) T.match.textContent = t('gameOf', { n: Math.min(match.of, match.games.length + !over), of: match.of });

  T.people.forEach(P => {
    const s = g.seats[P.i], out = g.turn === P.i && !P.mine && g.phase === 'play' ? now.flat().length - g.table.flat().length : 0;
    paintAvatar(P.avatar, nameOf(P.id), pictureOf(P.id), seedOf(P.id));
    P.name.textContent = nameOf(P.id);
    P.root.classList.toggle('turn', !over && g.turn === P.i);
    P.root.classList.toggle('away', missing.includes(P.id));
    P.frozen.hidden = s.open;
    const n = P.mine ? s.rack.filter(id => !now.flat().includes(id)).length : s.count - out;
    P.count.textContent = n;
    P.count.title = P.count.ariaLabel = t('tilesLeft', { n });
  });
  const free = T.mine && !T.busy;
  T.pile.replaceChildren(el('b', {}, String(g.pool)), el('small', {}, t(g.pool ? 'draw' : 'pass')));
  T.pile.disabled = !free || T.moved;
  T.pile.classList.toggle('pick', free && !T.moved);
  T.done.disabled = !free || !!T.check.why;
  T.undo.disabled = !free || !T.past.length;
  T.reset.disabled = !free || !T.draft;
  drawTiles(T, g);
  drawClock(T);

  const [head, small] = statusText(T, g, missing);
  T.status.replaceChildren(el('b', {}, head ?? ''), small ? el('small', {}, small) : '');
  if (over) T.status.replaceChildren(el('button.btn', { type: 'button', onclick: () => { T.hide = false; T.result.hidden = false; } }, t('result')));
  askHost(T, missing);
  drawResult(T, g, over);
}

// The points of a match: a row for each player, best first, and a column for each game played.
const totalOf = id => state.match.games.reduce((a, game) => a + (game[id] ?? 0), 0);
const signed = n => (n > 0 ? `+${n}` : n < 0 ? `\u2212${-n}` : '0');
function standings() {
  const { games } = state.match, ids = state.game.seats.map(s => s.id).sort((a, b) => totalOf(b) - totalOf(a));
  return el('table.standings', {},
    el('thead', {}, el('tr', {}, el('th'), games.map((_, i) => el('th', { title: t('gameNo', { n: i + 1 }), ariaLabel: t('gameNo', { n: i + 1 }) }, String(i + 1))), el('th', {}, t('total')))),
    el('tbody', {}, ids.map(id => el('tr', {}, el('th', { title: nameOf(id) }, el('span.wperson', {}, face(id), el('span.pname', {}, nameOf(id)))),
      games.map(game => el('td' + (game[id] > 0 ? '.up' : ''), {}, signed(game[id] ?? 0).replace('+', ''))), el('td.sum', {}, signed(totalOf(id)))))));
}

function drawResult(T, g, over) {
  const seen = !!T.result; // only the first showing is animated
  T.result?.remove();
  T.result = null;
  if (!over) return;
  const host = state.you === state.host, enough = state.players.filter(p => p.online).length >= MIN_PLAYERS, w = g.seats[g.winner], empty = !w.rack.length;
  const person = s => el('.wperson', {}, face(s.id), el('span.pname', {}, nameOf(s.id)));
  const tiles = ids => el('.minis', {}, [...ids].sort(byRun).map(id => tileEl(id)));
  const points = i => el('span.points', {}, signed(g.points[i]));
  const { match } = state, going = !!match && match.games.length < match.of, last = !!match && !going;
  const back = () => (going ? endGame() : net.send({ t: 'lobby' }));
  T.result = el('.veil' + (seen ? '.seen' : '') + (match ? '.ofmatch' : ''), { hidden: !!T.hide }, el('.result', { role: 'dialog', ariaLabel: t('result') },
    ...(last ? matchWon(match, person) : [el('.won', {}, person(w), el('.wonwith', {}, tiles(empty ? g.last.tiles : w.rack), points(g.winner))),
    el('div', {}, el('h2', {}, w.id === state.you ? t('youWin') : t('wins', { name: nameOf(w.id) })), el('p.muted', {}, empty ? t('winEmpty') : t('winLow', { n: rackPoints(w.rack) }))),
    el('.losers', {}, g.seats.map((s, i) => s !== w && el('.loser', {}, person(s), tiles(s.rack), points(i))))]),
    match && (going ? el('div.after', {}, el('p.muted', {}, t('standings', { n: match.games.length, of: match.of })), standings()) : standings()),
    host ? el('.row', {}, el('button.btn.primary', { disabled: !enough && !going, onclick: () => net.send({ t: 'start' }) }, t(going ? 'nextGame' : 'again')), el('button.btn', { onclick: back }, t('backToRoom')),
      state.debug && el('button.btn.withicon', { onclick: () => net.send({ t: 'log' }) }, icon(BUG), t('getLog')))
      : el('p.muted', {}, t(going ? 'waitNext' : 'waitAgain')),
    el('.row', {}, el('button.link', { onclick: () => { T.hide = true; T.result.hidden = true; } }, t('seeBoard')), !host && el('button.link', { onclick: leave }, t('leave')))));
  T.view.append(T.result);
}

// The top of the result once the last game of a match is over.
function matchWon(match, person) {
  const { seats } = state.game, top = Math.max(...seats.map(s => totalOf(s.id))), best = seats.filter(s => totalOf(s.id) === top), [w] = best;
  const title = best.length > 1 ? t('tie', { names: best.map(s => nameOf(s.id)).join(t('sep')) }) : w.id === state.you ? t('youWinMatch') : t('winsMatch', { name: nameOf(w.id) });
  return [el('.won', {}, best.map(person), el('span.points', {}, signed(top))), el('div', {}, el('h2', {}, title), el('p.muted', {}, t('mostPoints', { n: match.of })))];
}

function render() {
  if (state.game?.seats.some(s => s.id === state.you)) drawTable();
  else if (!dragging) lobby();
}

// Reloading mid-game drops you straight back into your seat.
keyReady.then(() => {
  if (store.get('name' + mySlot)) Object.assign(me, { name: cleanName(store.get('name' + mySlot)), avatar: store.get('avatar' + mySlot) });
  if (!me.name) saveMe({ ...me, name: randomName() }); // kept until they change it
  const link = codeFromLink();
  if (link && store.get('room' + mySlot) === link) enter(link, false);
  else home();
});
addEventListener('hashchange', () => { const c = codeFromLink(); if (c && c !== code) { net?.close(); net = state = null; home(); } });
