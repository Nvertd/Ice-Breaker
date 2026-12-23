// Labels on hover. Browsers wait about a second before they show a title, so this shows it instead,
// almost at once and in the page's own style. Elements keep using title as usual. Only for a mouse:
// fingers don't hover. Nothing here is about one game in particular; the look is .tooltip in style.css.
const DELAY_MS = 80, GAP = 8, EDGE = 8;
let over = null; // { node, text }: what the mouse is on
let timer, tip;

const words = s => s.replace(/\s+/g, ' ').trim().toLowerCase();
function show() {
  const { node, text } = over;
  if (words(node.innerText ?? '') === words(text)) return; // it already says so
  tip ??= Object.assign(document.createElement('div'), { className: 'tooltip', popover: 'manual', role: 'tooltip' });
  tip.textContent = text;
  if (!tip.isConnected) document.body.append(tip);
  if (tip.matches(':popover-open')) tip.hidePopover(); // shown again, it lies above a dialog opened since
  tip.showPopover();
  const r = node.getBoundingClientRect(), { offsetWidth: w, offsetHeight: h } = tip;
  const below = r.bottom + GAP + h + EDGE <= innerHeight;
  tip.style.left = Math.max(EDGE, Math.min(innerWidth - w - EDGE, r.left + r.width / 2 - w / 2)) + 'px';
  tip.style.top = (below ? r.bottom + GAP : Math.max(EDGE, r.top - GAP - h)) + 'px';
}
function hide() {
  clearTimeout(timer);
  if (tip?.matches(':popover-open')) tip.hidePopover();
}
function leave() {
  hide();
  changes.disconnect();
  if (over && !over.node.title) over.node.title = over.text;
  over = null;
}
// The title is taken away while the mouse is there, or the browser would show it as well.
function take() {
  over.text = over.node.title;
  over.node.removeAttribute('title');
}
const changes = new MutationObserver(() => {
  if (!over) return;
  if (!over.node.isConnected) return leave();
  if (!over.node.title) return;
  take();
  if (tip?.matches(':popover-open')) show();
});

if ('popover' in HTMLElement.prototype) {
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse') return;
    if (over?.node.contains(e.target) && !e.target.closest('[title]')) return;
    const node = e.target.closest('[title]:not([title=""])');
    leave();
    if (!node || e.buttons) return;
    over = { node };
    take();
    changes.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });
    timer = setTimeout(show, DELAY_MS);
  });
  document.documentElement.addEventListener('pointerleave', leave);
  addEventListener('blur', leave);
  for (const type of ['pointerdown', 'keydown', 'wheel']) addEventListener(type, hide, { capture: true, passive: true });
}
