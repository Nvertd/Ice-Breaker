// Where tiles lie on a player's own rack: rows of n cells, numbered from left to right and from the
// top down. Only the page uses this; the server does not care how a rack is arranged.

// A sorted rack: the sets with a free cell between them, then the other tiles.
export function sortedCells(sets, loose, n) {
  const at = new Map();
  let row = 0, column = 0, widest = 0;
  const lay = ids => {
    if (column + ids.length > n) { row++; column = 0; }
    for (const id of ids) at.set(id, row * n + column++);
    widest = Math.max(widest, column);
  };
  for (const s of sets) {
    for (let i = 0; i < s.length; i += n) lay(s.slice(i, i + n));
    if (column < n) column++;
  }
  for (const id of loose) lay([id]);
  const shift = Math.floor((n - widest) / 2); // in the middle
  return new Map([...at].map(([id, c]) => [id, c + shift]));
}

const free = (at, want, n, cells = new Set(at.values())) => {
  const far = c => Math.abs(Math.floor(c / n) - Math.floor(want / n)) * n + Math.abs(c % n - want % n);
  let best = 0;
  for (let c = 0, end = (Math.floor(Math.max(want, ...cells) / n) + 2) * n; c < end; c++) if (!cells.has(c) && (cells.has(best) || far(c) < far(best))) best = c;
  return best;
};

// Lays tiles at a cell. Others in that row move aside, first to the right; what no longer fits in the
// row goes to the nearest free cell.
export function putOnRack(before, ids, cell, n) {
  const at = new Map([...before].filter(([id]) => !ids.includes(id)));
  for (let i = 0; i < ids.length; i += n, cell += n) {
    const piece = ids.slice(i, i + n), first = cell - cell % n, start = Math.min(cell % n, n - piece.length);
    const row = [...at].filter(([, c]) => c >= first && c < first + n).sort((a, b) => a[1] - b[1]).map(([id, c]) => ({ id, c: c - first }));
    const left = row.filter(x => x.c < start), right = row.filter(x => x.c >= start), spill = [];
    while (left.length + right.length + piece.length > n) spill.push(right.pop() ?? left.shift());
    let edge = start + piece.length;
    for (const x of right) { x.to = Math.max(x.c, edge); edge = x.to + 1; }
    edge = n;
    for (const x of right.reverse()) edge = x.to = Math.min(x.to, edge - 1);
    let from = Math.max(left.length, Math.min(start, edge - piece.length));
    piece.forEach((id, k) => at.set(id, first + from + k));
    for (const x of left.reverse()) from = x.to = Math.min(x.c, from - 1);
    for (const x of [...left, ...right]) at.set(x.id, first + x.to);
    for (const x of spill) at.delete(x.id);
    for (const x of spill) at.set(x.id, free(at, first + x.c, n));
  }
  return at;
}

// The player's own arrangement, for the tiles now on the rack. kept: { n, at } as it was left. Tiles
// that are new go behind the others, and tiles that come back go where they were.
export function ownCells({ n: was, at: old }, ids, n) {
  let known = ids.filter(id => old.has(id)).sort((a, b) => old.get(a) - old.get(b));
  const at = new Map();
  if (was !== n) { // the screen was turned: the same order, with single gaps
    let last = -1, before = -1;
    for (const id of known) {
      last += Math.min(2, Math.max(1, old.get(id) - before));
      before = old.get(id);
      at.set(id, last);
    }
  } else for (const id of known) at.set(id, [...at.values()].includes(old.get(id)) ? free(at, old.get(id), n) : old.get(id));
  for (const id of ids) if (!at.has(id)) {
    const taken = new Set(at.values()), next = Math.max(-1, ...taken) + 1, space = Math.max(2, Math.ceil(ids.length / n)) * n;
    let c = next;
    if (next >= space) for (c = space - 1; c >= 0 && taken.has(c); c--);
    at.set(id, c < 0 ? next : c);
  }
  return at;
}
// Tiles side by side, as lists.
export function strips(at, n) {
  const out = [];
  let last = -2;
  for (const [id, c] of [...at].sort((a, b) => a[1] - b[1])) {
    if (c === last + 1 && c % n) out.at(-1).push(id); else out.push([id]);
    last = c;
  }
  return out;
}
