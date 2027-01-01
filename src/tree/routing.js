import { dx, dy, w, h } from './geometry.js';
const midY = (t) => t.y + h / 2;
const between = (y, a, b) => (y - a) * (y - b) < 0;
const clash = (a, b) => a.lo <= b.hi + 3 && b.lo <= a.hi + 3;

function tracks(links, H) {
  const long = links
    .filter((l) => Math.abs(l.t.x - l.s.x) > dx)
    .sort((a, b) => Math.abs(a.t.x - a.s.x) - Math.abs(b.t.x - b.s.x));
  const options = [];
  for (let y = 0; y <= H; y += dy)
    for (let k = -3; k <= 3; k++) {
      const track = y + k * 7;
      if (track >= 7 && track <= H - 7) options.push(track);
    }
  // A long connection has two bends in separate column gaps. Count
  // unavoidable crossings with existing runs for each candidate track.
  for (const l of links) {
    l.mid = undefined;
    l.left = Math.min(l.t.x, l.s.x);
    l.right = Math.max(l.t.x, l.s.x) - dx;
    l.y0 = midY(l.s.x < l.t.x ? l.s : l.t);
    l.y1 = midY(l.s.x < l.t.x ? l.t : l.s);
  }
  for (const l of long) {
    l.neighbors = links.filter((q) => q !== l && l.left <= q.right && q.left <= l.right);
  }
  function change(l) {
    let best = Infinity,
      track = l.mid;
    for (const y of options) {
      const offset = Math.abs(y - l.y0) + Math.abs(y - l.y1) - Math.abs(l.y1 - l.y0);
      // Allow one row of detour; expand only if all nearby tracks are full.
      if (offset > dy * 2) continue;
      let value = offset * 0.7 + Math.abs(y - (l.y0 + l.y1) / 2) * 0.07;
      for (const q of l.neighbors) {
        if (y === q.mid) {
          value = Infinity;
          break;
        }
        let hits = 0;
        if (l.left < q.left && q.left < l.right && between(y, q.y0, q.mid ?? q.y1)) hits++;
        if (l.left < q.right && q.right < l.right && q.mid !== undefined && between(y, q.mid, q.y1))
          hits++;
        if (q.left < l.left && l.left < q.right && between(q.mid, l.y0, y)) hits++;
        if (q.left < l.right && l.right < q.right && between(q.mid, l.y1, y)) hits++;
        if (q.mid !== undefined && q.right === l.right && (l.y1 - q.y1) * (y - q.mid) < 0) hits++;
        if (q.mid !== undefined && q.left === l.left && (l.y0 - q.y0) * (y - q.mid) < 0) hits++;
        if (hits) value += hits * (q.s === l.s || q.t === l.t ? 600 : 65);
        if (value >= best) break;
      }
      if (value < best) {
        best = value;
        track = y;
      }
    }
    l.mid = track ?? options.find((y) => !l.neighbors.some((q) => q.mid === y));
  }
  // Alternate long-first and short-first passes to avoid fixing early choices.
  for (let i = 0; i < 6; i++) long.reverse().forEach(change);
  for (const l of long) delete l.neighbors;
}
function order(parts) {
  // Cost of placing p to the left of q. Their two horizontal stubs
  // cross a vertical run only if they end inside its span.
  const penalty = (p, q) => {
    if (!clash(p, q)) return 0;
    const crosses = Number(between(p.to, q.from, q.to)) + Number(between(q.from, p.from, p.to));
    return (
      crosses * (p.l.s === q.l.s || p.l.t === q.l.t ? 50 : 1) +
      (Math.abs(p.to - q.from) < 3.5 ? 1e5 : 0)
    );
  };
  const list = [];
  parts.sort((p, q) => q.hi - q.lo - (p.hi - p.lo));
  parts.forEach((p, index) => {
    p.scores = parts.map((q) => penalty(p, q));
    p.index = index;
  });
  // Insertion local search. Passing one other lane changes just that pair's cost.
  for (let turn = 0; turn < 6; turn++)
    for (const p of parts) {
      if (turn) list.splice(list.indexOf(p), 1);
      let best = 0,
        loss = 0,
        pos = 0;
      for (const [i, q] of list.entries()) {
        loss += q.scores[p.index] - p.scores[q.index];
        if (loss < best || (loss === best && p.key === 'last')) {
          pos = i + 1;
          best = loss;
        }
      }
      list.splice(pos, 0, p);
    }
  // Disjoint runs can reuse a lane without changing the order of overlapping runs.
  const placed = [];
  let count = 0;
  for (const p of list) {
    p.slot = 0;
    for (const q of placed) if (clash(p, q)) p.slot = Math.max(p.slot, q.slot + 1);
    count = Math.max(count, p.slot + 1);
    placed.push(p);
  }
  const pitch = Math.min(7, 84 / Math.max(1, count - 1));
  for (const p of placed) p.l[p.key] = p.col + w + 56 + pitch * (p.slot - (count - 1) / 2);
}
export function routeEdges({ links, shown, H, near }) {
  // In direct mode the staggered target rows are already open channels.
  if (!near) tracks(links, H);
  else for (const l of links) l.mid = undefined;
  for (const t of shown) {
    const out = links
      .filter((l) => l.s === t && l.s.x < l.t.x)
      .sort((a, b) => (a.mid ?? midY(a.t)) - (b.mid ?? midY(b.t)));
    const inc = links
      .filter((l) => l.t === t && l.s.x < l.t.x)
      .sort((a, b) => (a.mid ?? midY(a.s)) - (b.mid ?? midY(b.s)));
    out.forEach(
      (l, i) =>
        (l.start =
          midY(t) +
          (i - (out.length - 1) / 2) * Math.min(12, (h - 12) / Math.max(1, out.length - 1))),
    );
    inc.forEach((l, i) => (l.end = midY(t) + (i - (inc.length - 1) / 2) * 18));
  }
  const columns = new Map();
  for (const l of links) {
    const add = (col, from, to, key) => {
      if (!columns.has(col)) columns.set(col, []);
      columns
        .get(col)
        .push({ l, col, from, to, lo: Math.min(from, to), hi: Math.max(from, to), key });
    };
    const { s, t } = l;
    if (s.x > t.x) {
      // Backward alternatives use the free side, clear of the normal fan.
      l.start = s.y + 6;
      l.end = t.y + 6;
      add(t.x, l.end, l.mid, 'last');
      add(s.x - dx, l.mid, l.start, 'first');
    } else {
      if (l.mid === undefined && s.y === t.y && t.pre.length === 1) l.end = l.start;
      // In a compact prerequisite view two neighboring rows can swap
      // positions. Offset the receiving port to avoid collinear stubs.
      if (
        !near &&
        Math.abs(t.x - s.x) === dx &&
        s.y !== t.y &&
        links.some(
          (q) =>
            q.s.x === s.x && Math.abs(q.start - l.end) < 3.5 && Math.abs(q.end - l.start) < 3.5,
        )
      )
        l.end += Math.sign(s.y - t.y) * 5;
      add(s.x, l.start, l.mid ?? l.end, 'first');
      if (l.mid !== undefined) add(t.x - dx, l.mid, l.end, 'last');
    }
  }
  for (const parts of columns.values()) order(parts);
  for (const l of links) {
    const { s, t, start, end, first, mid, last } = l;
    l.points = [
      [s.x + (s.x > t.x ? 0 : w), start],
      [first, start],
      ...(mid === undefined
        ? []
        : [
            [first, mid],
            [last, mid],
          ]),
      [last ?? first, end],
      [t.x + (s.x > t.x ? w + 2 : -2), end],
    ];
    if (start === end && mid === undefined) l.points = [l.points[0], l.points.at(-1)];
  }
}
