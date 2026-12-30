import { w, h, dx, dy } from './geometry.js';
import { colors, $ } from '../ui.js';
import { by, marks } from '../catalog.js';
function rounded(points) {
  let d = 'M' + points[0].join(' ');
  for (let j = 1; j < points.length - 1; j++) {
    const p = points[j],
      prev = points[j - 1],
      next = points[j + 1];
    const clip = (q) => {
      const u = q[0] - p[0],
        v = q[1] - p[1],
        f = Math.min(0.45, 6 / (Math.hypot(u, v) || 1));
      return [p[0] + u * f, p[1] + v * f].join(' ');
    };
    d += ' L' + clip(prev) + ' Q' + p.join(' ') + ' ' + clip(next);
  }
  return d + ' L' + points.at(-1).join(' ');
}
export function drawEdges({ links, shown, near, branch, H, edges }) {
  // Reserve horizontal and vertical tracks for individual connections.
  const horizontal = [],
    vertical = new Map();
  const intervals = (a, b) => [Math.min(a, b), Math.max(a, b)];
  const clash = (a, b) => a[0] <= b[1] + 3 && a[1] + 3 >= b[0];
  for (const l of links) l.vertical = l.s.x === l.t.x && Math.abs(l.t.y - l.s.y) === dy;
  for (const l of links.filter((l) => l.vertical)) {
    const cx = l.s.x + w / 2;
    const yy = l.t.y > l.s.y ? l.t.y - 7 : l.t.y + h + 7;
    horizontal.push({
      span: [cx - 7, cx + 7],
      line: Math.round(yy / dy) * dy + Math.sign(yy - Math.round(yy / dy) * dy) * 21,
    });
  }
  const routed = links.filter((l) => !l.vertical);
  const long = routed
    .filter((l) => l.t.x - l.s.x !== dx)
    .sort((a, b) => b.t.x - b.s.x - (a.t.x - a.s.x));
  for (const l of long) {
    if (near) {
      l.mid = l.t.y + h / 2;
      continue;
    }
    const { s, t } = l,
      span = intervals(s.x + w, t.x),
      m = (s.y + t.y + h) / 2;
    let cost = Infinity;
    for (let j = 0; j <= H / dy; j++)
      for (let k = -3; k <= 3; k++) {
        const line = j * dy + 7 * k;
        if (line < 6 || line > H - 6) continue;
        const c =
          Math.abs(line - s.y - h / 2) +
          Math.abs(line - t.y - h / 2) +
          0.15 * Math.abs(line - m) +
          2 * Math.abs(k);
        if (c >= cost || horizontal.some((a) => a.line === line && clash(span, a.span))) continue;
        l.mid = line;
        cost = c;
      }
    horizontal.push({ span, line: l.mid });
  }
  for (const t of shown) {
    const out = routed
      .filter((l) => l.s === t)
      .sort((a, b) => (a.mid ?? a.t.y + h / 2) - (b.mid ?? b.t.y + h / 2) || a.t.y - b.t.y);
    const inc = routed
      .filter((l) => l.t === t)
      .sort((a, b) => (a.mid ?? a.s.y + h / 2) - (b.mid ?? b.s.y + h / 2) || a.s.y - b.s.y);
    out.forEach(
      (l, i) =>
        (l.start =
          t.y +
          h / 2 +
          (i - (out.length - 1) / 2) * Math.min(12, (h - 10) / Math.max(1, out.length - 1))),
    );
    inc.forEach((l, i) => (l.end = t.y + h / 2 + (i - (inc.length - 1) / 2) * 18));
    if (inc.length === 1 && inc[0].s.y === t.y && inc[0].mid === undefined)
      inc[0].end = inc[0].start;
  }
  for (const l of routed) {
    const add = (col, from, to, key, side) => {
      if (!vertical.has(col)) vertical.set(col, []);
      vertical.get(col).push({ l, span: intervals(from, to), from, to, key, side });
    };
    add(l.s.x, l.start, l.mid ?? l.end, 'first', 1);
    if (l.mid !== undefined) add(l.t.x - dx, l.mid, l.end, 'last', -1);
  }
  for (const [col, parts] of vertical) {
    const placed = [];
    parts.sort((a, b) => a.span[0] - b.span[0] || b.span[1] - a.span[1]);
    const depth = Math.max(
      1,
      ...parts.map(
        (p) => parts.filter((q) => q.span[0] <= p.span[0] && q.span[1] + 3 >= p.span[0]).length,
      ),
    );
    const count = Math.max(15, depth);
    for (const p of parts) {
      const used = placed.filter((t) => clash(t.span, p.span));
      let score = Infinity;
      for (let j = 0; j < count; j++) {
        const xx = col + w + 10 + (j * 90) / (count - 1);
        if (used.some((t) => t.xx === xx)) continue;
        const loss = Math.abs(j - (p.key === 'last' ? count - 1 : 0));
        if (loss < score) {
          score = loss;
          p.xx = xx;
        }
      }
      if (p.xx === undefined) throw Error('No free track');
      placed.push(p);
    }
    // Minimize crossings, keeping a separate channel for each outgoing and incoming port.
    const slots = Array.from({ length: count }, (_, j) => col + w + 10 + (j * 90) / (count - 1));
    function score(p, x, q, y) {
      if (!clash(p.span, q.span)) return 0;
      if (x === y) return 1e7;
      if (x > y) return score(q, y, p, x);
      let n = 0;
      if (p.key === 'last' || p.l.mid === undefined) {
        if (p.to > q.span[0] && p.to < q.span[1]) n += 2;
        if ((q.key === 'first' || q.l.mid === undefined) && Math.abs(p.to - q.from) < 3.4)
          n += 5000;
      }
      if (q.key === 'first' || q.l.mid === undefined) {
        if (q.from > p.span[0] && q.from < p.span[1]) n += 2;
      }
      return n;
    }
    const loss = (p, x, skip) =>
      placed.reduce((v, q) => v + (q === p || q === skip ? 0 : score(p, x, q, q.xx)), 0);
    for (let turn = 0; turn < 4; turn++) {
      for (const p of placed) {
        let best = loss(p, p.xx);
        if (!best) continue;
        for (const xx of slots) {
          const v = loss(p, xx);
          if (v < best) {
            best = v;
            p.xx = xx;
          }
        }
        if (!best) continue;
        for (const q of placed) {
          if (q === p || q.xx === p.xx || !clash(p.span, q.span)) continue;
          const diff =
            loss(p, q.xx, q) +
            loss(q, p.xx, p) +
            score(p, q.xx, q, p.xx) -
            loss(p, p.xx) -
            loss(q, q.xx, p);
          if (diff < 0) [p.xx, q.xx] = [q.xx, p.xx];
        }
      }
    }
    for (const p of placed) p.l[p.key] = p.xx;
  }
  const palette = ['#a7bbc0', '#6bdfc8', '#ffcd74', ...colors];
  // Use stroke/fill alpha directly. A separate opacity group per connection
  // can turn a wide tree into hundreds of overlapping compositor surfaces.
  const fades = [1, 0.74, 0.48, 0.31];
  const markers = new Set();
  function marker(index, fade = 0) {
    const id = 'tip' + index + (fade ? '-' + fade : '');
    const alpha = index < 3 ? '1' : 'calc(var(--fade) * ' + fades[fade] + ')';
    markers.add(
      '<marker id="' +
        id +
        '" markerWidth="11" markerHeight="11" refX="10" refY="5.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0 11 5.5 0 11 2 5.5Z" fill="' +
        palette[index] +
        '" fill-opacity="' +
        alpha +
        '" stroke="none"/></marker>',
    );
    return 'url(#' + id + ')';
  }
  marker(1);
  marker(2);
  const guides =
    branch || near
      ? ''
      : marks
          .slice(1)
          .map(
            (i) =>
              '<path stroke="#dfbb76" stroke-width="1.6" stroke-opacity=".62" stroke-dasharray="8 9" d="M' +
              (by[i].x - 9) +
              ' -8000V10000"/>',
          )
          .join('');
  let paths = '',
    hits = '';
  links.sort((a, b) => Number(a.vertical) - Number(b.vertical));
  links.forEach((l, i) => {
    const { s, t, start, end, first, last, mid } = l;
    l.points = [
      [s.x + w, start],
      [first, start],
      ...(mid === undefined
        ? []
        : [
            [first, mid],
            [last, mid],
          ]),
      [last ?? first, end],
      [t.x - 2, end],
    ];
    if (near && mid !== undefined)
      l.points = [
        [s.x + w, start],
        [first, start],
        [first, end],
        [t.x - 2, end],
      ];
    if (l.vertical) {
      const down = t.y > s.y;
      l.points = [
        [s.x + w / 2, s.y + (down ? h : 0)],
        [t.x + w / 2, t.y + (down ? -2 : h + 2)],
      ];
    }
    const d = rounded(l.points);
    const distance = Math.hypot((s.x - t.x) / dx, (s.y - t.y) / dy);
    const fade = branch || near || distance < 1.6 ? 0 : distance < 3.1 ? 1 : distance < 6 ? 2 : 3;
    paths +=
      '<g stroke-opacity="calc(var(--fade) * ' +
      fades[fade] +
      ')" data-pair="' +
      s.id +
      '-' +
      t.id +
      '"><path stroke="#102128" stroke-width="4.7" d="' +
      d +
      '"/><path stroke="' +
      colors[s.category] +
      '" stroke-width="1.9" marker-end="' +
      marker(s.category + 3, fade) +
      '" d="' +
      d +
      '" ' +
      (l.alt ? 'stroke-dasharray="6 5"' : '') +
      '/></g>';
    hits +=
      '<path class="hit" data-line="' +
      i +
      '" d="' +
      d +
      '" stroke="transparent" stroke-width="6"/>';
  });
  edges.innerHTML =
    '<defs>' +
    [...markers].join('') +
    '</defs>' +
    guides +
    '<g id="normal">' +
    paths +
    '</g><g id="lit"></g><g>' +
    hits +
    '</g>';
  const items = Array.from($('normal').children);
  links.forEach((l, i) => (l.el = items[i]));
}
