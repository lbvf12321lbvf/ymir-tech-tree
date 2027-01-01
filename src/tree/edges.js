import { dx, dy } from './geometry.js';
import { routeEdges } from './routing.js';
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
  routeEdges({ links, shown, near, H });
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
  links.forEach((l, i) => {
    const { s, t } = l;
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
