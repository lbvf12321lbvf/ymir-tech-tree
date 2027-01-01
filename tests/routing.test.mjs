import { test } from 'node:test';
import assert from 'node:assert/strict';
import { by, nodes } from '../src/catalog.js';
import { placeNodes, w, h } from '../src/tree/geometry.js';
import { routeEdges } from '../src/tree/routing.js';

function layout(target, near = false) {
  const ids = new Set(target ? [target.id] : []);
  if (near) {
    for (const id of [...target.pre, ...target.next]) ids.add(id);
  } else if (target) {
    for (const id of ids) for (const pre of by[id].pre) ids.add(pre);
  }
  const shown = target ? nodes.filter((t) => ids.has(t.id)) : nodes;
  const { H } = placeNodes({ shown, nodes, by, near, branch: !!target && !near, target });
  const links = [];
  for (const t of shown)
    for (const group of t.requires)
      for (const id of group) {
        if (!near || t === target || id === target.id)
          links.push({ s: by[id], t, alt: group.length > 1 });
      }
  routeEdges({ links, shown, H, near });
  for (const { s, t, points } of links) {
    const dir = Math.sign(t.x - s.x);
    assert.equal(points[0][0], s.x + (dir > 0 ? w : 0));
    assert.equal(points.at(-1)[0], t.x + (dir > 0 ? -2 : w + 2));
    assert(points.length >= 2);
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1],
        [x, y] = points[i];
      assert((x === a) !== (y === b));
      for (const node of shown) {
        if (
          Math.max(x, a) > node.x &&
          Math.min(x, a) < node.x + w &&
          Math.max(y, b) > node.y &&
          Math.min(y, b) < node.y + h
        )
          assert.fail(`${s.en} → ${t.en} crosses ${node.en}`);
      }
    }
  }
  return links;
}

// Count strict intersections of the orthogonal runs, before rounding bends.
function crossings(links) {
  const horizontal = [],
    vertical = [];
  for (const { points } of links)
    for (let j = 1; j < points.length; j++) {
      const [a, b] = points[j - 1],
        [x, y] = points[j];
      if (a === x) vertical.push([x, Math.min(y, b), Math.max(y, b)]);
      else horizontal.push([y, Math.min(x, a), Math.max(x, a)]);
    }
  let count = 0;
  for (const [y, left, right] of horizontal)
    for (const [x, top, bottom] of vertical)
      if (x > left && x < right && y > top && y < bottom) count++;
  return count;
}

test('Separate ports keep the arrows of each technology in order', () => {
  const links = layout();
  assert.equal(
    links.length,
    nodes.reduce((n, t) => n + t.pre.length, 0),
  );
  for (const node of nodes) {
    for (const side of ['s', 't']) {
      const fan = links.filter((l) => l[side] === node);
      const ports = fan.map((l) => l.points.at(side === 's' ? 0 : -1).join(','));
      assert.equal(new Set(ports).size, fan.length, node.en);
      assert.equal(crossings(fan), 0, node.en);
    }
  }
  assert(crossings(links) < 1250); // 1,671 with the former router
});

test('All direct and prerequisite views route clear of the cards', () => {
  for (const t of nodes) {
    layout(t, true);
    layout(t);
  }
});
