import { data, by, nodes, marks } from './catalog.js';
import {
  $,
  colors,
  esc,
  cats,
  eras,
  shortAges,
  medal,
  tr,
  translate,
  toggleLanguage,
  localName,
} from './ui.js';
import { w, h, dx, dy, pad, placeNodes } from './tree/geometry.js';
import { drawEdges } from './tree/edges.js';
import { renderDetails } from './tree/details.js';
import { setupSearch } from './tree/search.js';
import { createRoster } from './warriors/roster.js';

import { retryArtwork, warmImages, onIntent } from './artwork.js';

retryArtwork();
const view = $('view'),
  world = $('world'),
  edges = $('edges'),
  side = $('side'),
  mini = $('mini');
let selected = null,
  hover = null,
  near = false,
  branch = false,
  filter = -1,
  shown = nodes,
  links = [],
  W = 0,
  H = 0,
  x = 0,
  y = 0,
  z = 1;

let savedView = null;
function detail() {
  renderDetails(selected, side, clear);
}
function jumpToTech(id) {
  moved = false;
  pick(id, false);
}
function switchLanguage() {
  toggleLanguage();
  translate(filter);
  labelReference();
  layout();
  detail();
  apply();
  refreshSearch();
}
const refreshSearch = setupSearch(jumpToTech);
let needsView;
async function prepareNeeds() {
  needsView ??= import('./needs.js').then(({ createNeeds }) =>
    createNeeds({ onResearch: jumpToTech, onLanguage: switchLanguage }),
  );
  return needsView;
}
onIntent($('needs'), async () => (await prepareNeeds()).preload());
$('needs').onclick = async () => (await prepareNeeds()).open();
const openRoster = createRoster({ onResearch: jumpToTech, onLanguage: switchLanguage });
function labelReference() {
  const button = $('reference');
  button.title = button.lastElementChild.textContent = tr('Reference', 'Справочник');
  button.setAttribute('aria-label', button.title);
}
let reference;
function prepareReference() {
  return (reference ??= import('./reference.js').then(({ createReference }) =>
    createReference({ onResearch: jumpToTech, onWarrior: openRoster, onLanguage: switchLanguage }),
  ));
}
onIntent($('reference'), prepareReference);
$('reference').onclick = async () => (await prepareReference()).open();
function ancestry(id) {
  const set = new Set();
  function add(i) {
    if (set.has(i)) return;
    set.add(i);
    by[i].pre.forEach(add);
  }
  add(id);
  return set;
}
let prepareTimer;
function prepareCard(t) {
  clearTimeout(prepareTimer);
  prepareTimer = setTimeout(() => {
    if (drag || !t.el.isConnected || selected === t.id) return;
    const project = data.projects[t.id]?.[0];
    const worker = data.workers[project?.role];
    warmImages([
      data.icons[worker?.icon],
      ...t.gives.slice(0, 4).map((item) => item.img),
      ...(project?.items || []).map(([id]) => data.resources[id].img),
      ...(t.gives[0]?.materials?.map(([id]) => data.resources[id].img) || []),
    ]);
  }, 140);
}
let lastScale = 0,
  preview = null;
function peek(t) {
  preview = t;
  const box = $('peek');
  box.hidden = !t || z >= 0.7;
  if (box.hidden) return;
  box.innerHTML = esc(localName(t)) + '<small>' + esc(cats[t.category]) + '</small>';
  const mid = x + (t.x + w / 2) * z,
    top = y + t.y * z;
  box.style.left =
    Math.max(4, Math.min(vw() - box.offsetWidth - 4, mid - box.offsetWidth / 2)) + 'px';
  box.style.top =
    Math.max(4, top - box.offsetHeight < 12 ? top + h * z + 7 : top - box.offsetHeight - 7) + 'px';
}
function layout() {
  miniBase.width = 0;
  lastScale = 0;
  peek(null);
  world.querySelectorAll('.node,.zone').forEach((b) => b.remove());
  const target = by[selected];
  if (branch) near = false;
  const set = branch
    ? ancestry(selected)
    : near
      ? new Set([selected, ...target.pre, ...target.next])
      : null;
  shown = set ? nodes.filter((t) => set.has(t.id)) : nodes;
  W = 0;
  H = 0;
  links = [];

  ({ W, H } = placeNodes({ near, branch, shown, by, target, nodes }));
  drawMode();
  edges.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  edges.setAttribute('preserveAspectRatio', 'none');
  for (const t of shown) {
    let el = document.createElement('button');
    el.className = 'node';
    el.dataset.id = t.id;
    el.style.cssText =
      '--co:' +
      colors[t.category] +
      ';left:' +
      t.x +
      'px;top:' +
      t.y +
      'px;width:' +
      w +
      'px;height:' +
      h +
      'px';

    el.innerHTML = medal(t.category) + '<span class="name">' + esc(localName(t)) + '</span>';

    el.setAttribute('aria-label', localName(t) + ' · ' + cats[t.category]);
    world.append(el);
    t.el = el;
    el.onpointerenter = el.onpointermove = (e) => {
      if (e.pointerType === 'mouse' && !drag && !moving && preview !== t) {
        peek(t);
        prepareCard(t);
        if (!selected) {
          hover = t.id;
          paint();
        }
      }
    };
    el.onpointerleave = () => {
      clearTimeout(prepareTimer);
      if (preview === t) peek(null);
      if (hover === t.id) {
        hover = null;
        paint();
      }
    };
    el.onclick = () => {
      if (!moved) pick(t.id);
    };
    el.onfocus = () => {
      if (el.matches(':focus-visible')) {
        reveal(t);
        prepareCard(t);
        peek(t);
      }
    };
    el.onblur = () => {
      clearTimeout(prepareTimer);
      if (preview === t) peek(null);
    };
    t.requires.forEach((group) =>
      group.forEach((i) => {
        if (!near || t.id === selected || i === selected)
          links.push({ s: by[i], t, alt: group.length > 1 });
      }),
    );
  }
  drawEdges({ links, shown, near, branch, H, edges });
  paint();
}

function paint() {
  const focus = hover || selected,
    t = by[focus];
  for (const q of shown) {
    const pre = t?.pre.includes(q.id),
      post = t?.next.includes(q.id);
    const className =
      'node' +
      (q === t
        ? ' chosen'
        : pre
          ? ' before'
          : post
            ? ' after'
            : (selected && !branch) || (filter >= 0 && filter !== q.category)
              ? ' dim'
              : '');
    if (q.el.className !== className) q.el.className = className;
    const pressed = String(q.id === selected);
    if (q.el.getAttribute('aria-pressed') !== pressed) q.el.setAttribute('aria-pressed', pressed);
  }
  const hi = $('lit');
  hi.replaceChildren();
  edges.style.setProperty('--fade', selected && !branch ? 0.2 : hover ? 0.33 : 0.84);
  for (const l of links) {
    const on = l.t === t ? 1 : l.s === t ? 2 : 0;
    if (on) {
      const group = l.el.cloneNode(true),
        p = group.lastElementChild;
      group.removeAttribute('stroke-opacity');
      p.setAttribute('stroke', on === 1 ? '#77e3ca' : '#f7cb7d');
      p.setAttribute('stroke-width', '2.9');
      p.setAttribute('marker-end', 'url(#tip' + on + ')');
      hi.append(group);
    }
  }
}
const vw = () =>
    view.clientWidth -
    (!side.hidden && innerWidth <= 850 && innerWidth > 620 ? side.offsetWidth : 0),
  vh = () => view.clientHeight - (!side.hidden && innerWidth <= 620 ? side.offsetHeight : 0);
function scaleTree() {
  if (lastScale === z) return;
  lastScale = z;
  const style = world.style;
  style.width = W * z + 'px';
  style.height = H * z + 'px';
  edges.setAttribute('width', W * z);
  edges.setAttribute('height', H * z);
  world.className =
    z < 0.115 ? 'dot' : z < 0.22 ? 'symbol' : z < 0.39 ? 'badge' : z < 0.7 ? 'compact' : '';
  const fs = z < 0.7 ? Math.max(10, Math.round(z * 17)) : 15 * z;
  style.setProperty('--fs', fs + 'px');
  style.setProperty('--lines', Math.max(1, Math.floor((Math.round(h * z) - 3) / (fs * 1.1))));
  style.setProperty('--gap', Math.round(8 * z) + 'px');
  style.setProperty('--radius', Math.max(2, Math.round(8 * z)) + 'px');
  style.setProperty(
    '--disc',
    Math.max(1, Math.round(z < 0.22 ? h * z - 2 : z < 0.39 ? h * z * 0.76 : 36 * z)) + 'px',
  );
  style.setProperty('--line', Math.max(1.9, 0.65 / z));
  style.setProperty('--lit-line', Math.max(2.9, 1.55 / z));
  for (const t of shown) {
    const b = t.el.style;
    b.left = Math.round(t.x * z) + 'px';
    b.top = Math.round(t.y * z) + 'px';
    b.width = Math.round(w * z) + 'px';
    b.height = Math.round(h * z) + 'px';
    if (z >= 0.7) t.el.title = cats[t.category];
    else t.el.removeAttribute('title');
  }
}
// While input is continuous, transform the whole tree once per frame.
let pendingFrame = 0,
  settleTimer = 0,
  moving = false;
function requestPaint() {
  if (!moving) {
    moving = true;
    clearTimeout(prepareTimer);
    peek(null);
    if (hover) {
      hover = null;
      paint();
    }
  }
  clearTimeout(settleTimer);
  settleTimer = setTimeout(() => {
    moving = false;
    // Snap back to pixel-aligned labels and the right level of detail.
    if (lastScale !== z) apply();
  }, 125);
  if (!pendingFrame)
    pendingFrame = requestAnimationFrame(() => {
      pendingFrame = 0;
      // Swap text and icons during a long gesture, with a small buffer
      // so a pinch near the boundary doesn't keep toggling the labels.
      if (z > 3 * lastScale || (z < 0.34 && lastScale >= 0.39) || (z > 0.43 && lastScale < 0.39))
        scaleTree();
      renderView();
    });
}
function apply() {
  clearTimeout(settleTimer);
  moving = false;
  if (pendingFrame) cancelAnimationFrame(pendingFrame);
  pendingFrame = 0;
  scaleTree();
  renderView();
}
function renderView() {
  const factor = z / lastScale;
  world.style.transform =
    'translate(' +
    Math.round(x) +
    'px,' +
    Math.round(y) +
    'px)' +
    (factor === 1 ? '' : ' scale(' + factor + ')');
  if (preview) peek(preview);
  const scale = $('scale'),
    percent = Math.round(z * 100) + '%';
  if (scale.textContent !== percent) scale.textContent = percent;
  if (!branch && !near) positionAges();
  map();
}
function clampZoom(to) {
  return Math.max(Math.min(0.09, vw() / W, (vh() - 12) / H), Math.min(2.1, to));
}
function zoom(to, cx = vw() / 2, cy = vh() / 2) {
  const v = clampZoom(to);
  x = cx + ((x - cx) * v) / z;
  y = cy + ((y - cy) * v) / z;
  z = v;
  requestPaint();
}
function home() {
  side.hidden = true;
  selected = hover = null;
  filter = -1;
  $('cat').value = -1;
  savedView = null;
  if (branch || near) {
    near = branch = false;
    layout();
  } else {
    paint();
    drawMode();
  }
  z = Math.max(0.8, Math.min(0.99, vw() / 1500));
  x = 0;
  y = vh() / 2 - (by[marks[0]].y + h / 2) * z;
  apply();
}
function center(t) {
  x = vw() / 2 - (t.x + w / 2) * z;
  y = vh() / 2 - (t.y + h / 2) * z;
  apply();
}
function reveal(t) {
  const left = t.x * z + x,
    top = t.y * z + y,
    A = vw(),
    B = vh();
  if (left >= A || top >= B || left + w * z <= 0 || top + h * z <= 0) return center(t);
  // Only shift a visible card enough to clear the details panel.
  const adjust = (start, size, limit) =>
    size + 16 > limit
      ? (limit - size) / 2 - start
      : Math.max(8 - start, Math.min(0, limit - 8 - start - size));
  x += adjust(left, w * z, A);
  y += adjust(top, h * z, B);
  apply();
}
function fit() {
  z = Math.min(vw() / W, (vh() - 12) / H, 1.25);
  x = (vw() - W * z) / 2;
  y = (vh() - H * z) / 2;
  apply();
}
const miniBase = document.createElement('canvas');
let miniSelection;
function map() {
  let a = mini.clientWidth,
    b = mini.clientHeight;
  if (a < 1 || b < 1) return;
  if (miniBase.width !== a * 2 || miniBase.height !== b * 2 || selected !== miniSelection) {
    miniSelection = selected;
    miniBase.width = mini.width = a * 2;
    miniBase.height = mini.height = b * 2;
    const c = miniBase.getContext('2d');
    c.scale((2 * a) / W, (2 * b) / H);
    c.fillStyle = '#0c1b21';
    c.fillRect(0, 0, W, H);
    if (!branch && !near) {
      c.fillStyle = '#ebc781';
      for (const id of marks.slice(1)) c.fillRect(by[id].x - 18, 0, (W / a) * 0.65, H);
    }
    for (const t of shown) {
      c.fillStyle = t.id === selected ? '#fff6aa' : colors[t.category];
      c.globalAlpha = t.id === selected ? 1 : 0.63;
      c.fillRect(t.x, t.y, w - 14, h - 7);
    }
  }
  const c = mini.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(miniBase, 0, 0);
  c.scale((2 * a) / W, (2 * b) / H);
  c.globalAlpha = 0.13;
  c.fillStyle = '#ffdb91';
  c.fillRect(-x / z, -y / z, vw() / z, vh() / z);
  c.globalAlpha = 1;
  c.strokeStyle = '#ffdc98';
  c.lineWidth = 1.4;
  c.setTransform(2, 0, 0, 2, 0, 0);
  const l = Math.max(1, (-x / z / W) * a),
    r = Math.min(a - 1, ((vw() - x) / z / W) * a),
    u = Math.max(1, (-y / z / H) * b),
    v = Math.min(b - 1, ((vh() - y) / z / H) * b);
  if (r > l && v > u) c.strokeRect(l, u, r - l, v - u);
}
function mapMove(e) {
  const r = mini.getBoundingClientRect();
  x = vw() / 2 - ((e.clientX - r.left) * W * z) / r.width;
  y = vh() / 2 - ((e.clientY - r.top) * H * z) / r.height;
  requestPaint();
}
mini.onpointerdown = (e) => {
  mini.setPointerCapture(e.pointerId);
  mapMove(e);
};
mini.onpointermove = (e) => {
  if (mini.hasPointerCapture(e.pointerId)) mapMove(e);
};
function positionAges() {
  const bar = $('eras');
  const width = bar.clientWidth;
  const visibleWidth = Math.min(width, x + W * z) - Math.max(0, x);
  const overview = visibleWidth < 65 || (W * z <= width && W * z < 650);
  bar.classList.toggle('overview', overview);
  const starts = marks.map((id) => (by[id].x - 9) * z + x);
  const labels = Array.from(bar.children);
  const spans = labels.map((label, i) => {
    const left = Math.max(0, starts[i]);
    const right = Math.min(width, starts[i + 1] ?? W * z + x);
    const span = overview ? width / marks.length : right - left;
    const short = span < 120;
    const name = short ? shortAges[i] : eras[i];
    if (label.textContent !== name) label.textContent = name;
    label.classList.toggle('short', short);
    label.style.transform = overview ? '' : 'translateX(' + Math.round(left) + 'px)';
    return span;
  });
  const visible = labels.map((label, i) => overview || spans[i] >= label.offsetWidth + 2);
  labels.forEach((label, i) => {
    label.style.visibility = visible[i] ? 'visible' : 'hidden';
  });
}
function drawMode() {
  const bar = $('eras');
  bar.hidden = branch || near;
  if (!bar.hidden)
    bar.innerHTML = eras
      .map((age) => '<span title="' + esc(age) + '">' + esc(age) + '</span>')
      .join('');
  const el = $('modes');
  el.hidden = !selected;
  if (!selected) {
    el.replaceChildren();
    return;
  }
  const options = [
    ['back', tr('Full tree', 'Всё дерево'), !branch && !near],
    ['direct', tr('Direct links', 'Связи'), near],
    ['chain', tr('Prerequisites', 'Вся цепочка'), branch],
  ];
  el.innerHTML = options
    .map(
      ([id, label, on]) =>
        '<button id="' +
        id +
        '" aria-pressed="' +
        on +
        '" ' +
        (id === 'chain' && !by[selected].pre.length ? 'disabled' : '') +
        '>' +
        label +
        '</button>',
    )
    .join('');
  $('back').onclick = () => mode('full');
  $('direct').onclick = () => mode('direct');
  $('chain').onclick = () => mode('chain');
}
function mode(to) {
  if (!near && !branch) {
    if (to === 'full') return reveal(by[selected]);
    savedView = { x, y, z };
  }
  near = to === 'direct';
  branch = to === 'chain';
  layout();
  detail();
  if (near) {
    z = Math.max(0.72, Math.min(1.12, vw() / W, (vh() - 6) / H));
    if (vw() >= W * z) center(by[selected]);
    else if (vw() > 700) {
      x = (vw() - W * z) / 2;
      y = (vh() - H * z) / 2;
      apply();
    } else center(by[selected]);
  } else if (branch) {
    fit();
    if (z < 0.69) {
      z = 0.78;
      center(by[selected]);
    }
  } else {
    if (savedView) ({ x, y, z } = savedView);
    savedView = null;
    reveal(by[selected]);
  }
}
function pick(id, toggle = true) {
  if (selected === id && toggle) {
    clear();
    return;
  }
  hover = null;
  peek(null);
  selected = id;
  side.hidden = false;
  filter = -1;
  $('cat').value = '-1';
  if (near || branch) return mode(near ? 'direct' : 'chain');
  drawMode();
  detail();
  paint();
  reveal(by[id]);
}
function clear() {
  const t = by[selected];
  hover = selected = null;
  side.hidden = true;
  const was = branch || near;
  branch = near = false;
  if (was) {
    layout();
    if (savedView) ({ x, y, z } = savedView);
    else if (t) center(t);
  } else {
    paint();
    drawMode();
  }
  savedView = null;
  apply();
}
$('fit').onclick = fit;
$('plus').onclick = () => zoom(z * 1.24);
$('minus').onclick = () => zoom(z / 1.24);
$('scale').onclick = () => zoom(1);
$('home').onclick = home;
$('lang').onclick = switchLanguage;
$('cat').onchange = (e) => {
  if (selected) clear();
  filter = +e.target.value;
  paint();
  if (filter >= 0) {
    const n = nodes
      .filter((t) => t.category === filter)
      .sort((a, b) => Math.abs(a.x * z + x - vw() / 2) - Math.abs(b.x * z + x - vw() / 2))[0];
    if (n) center(n);
  }
};
$('info').onclick = () => $('help').showModal();
$('dismiss').onclick = () => $('help').close();
$('details').onclick = async (e) => {
  const toggle = e.target.closest('.entryToggle');
  if (toggle) {
    const panel = $(toggle.getAttribute('aria-controls'));
    const expanding = panel.hidden;
    if (expanding && !panel.hasChildNodes()) {
      const entry = toggle.previousElementSibling.dataset;
      const library = await prepareReference();
      if (!toggle.isConnected) return;
      library.preview(panel, entry.go, Number(entry.id));
    }
    panel.hidden = !expanding;
    toggle.setAttribute('aria-expanded', String(expanding));
    if (expanding) {
      const row = toggle.closest('.req');
      row.scrollIntoView({ block: row.offsetHeight > side.clientHeight ? 'start' : 'nearest' });
    }
    return;
  }
  const link = e.target.closest('[data-go]');
  if (link) {
    const { go, id } = link.dataset;
    if (go === 'tech') jumpToTech(+id);
    else {
      const library = await prepareReference();
      if (link.isConnected) library.open(go, +id);
    }
    return;
  }
  const unit = e.target.closest('[data-unit]');
  if (unit) {
    openRoster(+unit.dataset.unit);
    return;
  }
  const b = e.target.closest('[data-target]');
  if (b) pick(+b.dataset.target);
};
document.addEventListener('keydown', (e) => {
  if ($('help').open || $('roster').open || $('consumption').open || $('library').open) return;
  if (e.key === 'Escape') {
    if (!$('results').hidden) {
      $('results').hidden = true;
      $('q').blur();
    } else if (branch || near) mode('full');
    else clear();
    return;
  }
  if (e.target.matches('input,select')) return;
  if (!e.altKey && !e.ctrlKey && !e.metaKey && !e.target.closest('#side')) {
    const step = e.shiftKey ? 240 : 80;
    const arrow = {
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
    }[e.key];
    if (arrow) {
      e.preventDefault();
      panBy(...arrow);
      return;
    }
  }
  if (e.key === '/') {
    e.preventDefault();
    $('q').focus();
  }
  if (e.key === '+' || e.key === '=') zoom(z * 1.2);
  if (e.key === '-') zoom(z / 1.2);
  moved = false;
});
function panBy(dx, dy) {
  x += dx;
  y += dy;
  requestPaint();
}
let drag = null,
  moved = false,
  pinch = null;
const touches = new Map();
let lastWheel = -Infinity,
  scrollGesture = false;
view.onwheel = (e) => {
  e.preventDefault();
  // WheelEvent has no device field. Keep a continuous pixel scroll in pan
  // mode even when a fast trackpad swipe starts sending larger deltas.
  const pixels = e.deltaMode === WheelEvent.DOM_DELTA_PIXEL;
  if (e.timeStamp - lastWheel > 180) scrollGesture = false;
  lastWheel = e.timeStamp;
  if (
    pixels &&
    !e.ctrlKey &&
    !e.shiftKey &&
    (e.deltaX || Math.abs(e.deltaY) < 50 || !Number.isInteger(e.deltaY))
  )
    scrollGesture = true;
  if (!e.ctrlKey && e.shiftKey) {
    const unit = pixels ? 1 : e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 24 : vh();
    return panBy(0, -(e.deltaY || e.deltaX) * unit);
  }
  if (!e.ctrlKey && pixels && scrollGesture) return panBy(-e.deltaX, -e.deltaY);
  const r = view.getBoundingClientRect();
  const amount = e.ctrlKey && pixels ? e.deltaY * 0.01 : Math.sign(e.deltaY) * 0.12;
  zoom(z * Math.exp(-amount), e.clientX - r.left, e.clientY - r.top);
};
function fingerPair() {
  const [a, b] = touches.values();
  const r = view.getBoundingClientRect();
  return {
    cx: (a[0] + b[0]) / 2 - r.left,
    cy: (a[1] + b[1]) / 2 - r.top,
    distance: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])),
  };
}
view.onpointerdown = (e) => {
  if (e.button !== 0 && e.button !== 1) return;
  if (e.button === 1) e.preventDefault();
  if (touches.size >= 2) return;
  peek(null);
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  moved = touches.size === 2;
  drag = { x: e.clientX, y: e.clientY, l: x, t: y };
  if (touches.size === 2) pinch = { ...fingerPair(), x, y, z };
};
window.addEventListener('pointermove', (e) => {
  if (!drag || !touches.has(e.pointerId)) return;
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  const u = e.clientX - drag.x,
    v = e.clientY - drag.y;
  if (touches.size === 2) {
    // Keep the world point under the initial midpoint between the fingers.
    const { cx, cy, distance } = fingerPair();
    z = clampZoom((pinch.z * distance) / pinch.distance);
    x = cx + ((pinch.x - pinch.cx) * z) / pinch.z;
    y = cy + ((pinch.y - pinch.cy) * z) / pinch.z;
    requestPaint();
    return;
  }
  if (!moved && Math.abs(u) + Math.abs(v) < 5) return;
  if (!view.hasPointerCapture(e.pointerId)) view.setPointerCapture(e.pointerId);
  moved = true;
  view.classList.add('grabbing');
  x = drag.l + u;
  y = drag.t + v;
  requestPaint();
});
function release(e) {
  if (!touches.delete(e.pointerId)) return;
  pinch = null;
  if (touches.size) {
    const a = [...touches.values()][0];
    drag = { x: a[0], y: a[1], l: x, t: y };
    return;
  }
  drag = null;
  view.classList.remove('grabbing');
}
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);
view.addEventListener('click', (e) => {
  if (!moved && e.target.dataset.line !== undefined) pick(links[e.target.dataset.line].t.id);
  else if (!moved && !e.target.closest('button') && selected) clear();
});
window.addEventListener('resize', () => {
  if (near) {
    z = Math.max(0.72, Math.min(1.12, vw() / W, (vh() - 6) / H));
    center(by[selected]);
  } else if (selected) center(by[selected]);
  else apply();
});

translate(filter);
layout();
home();
const warmCommon = () => warmImages([data.icons.rsrch, data.icons.price, data.icons.upkeep]);
if ('requestIdleCallback' in window) requestIdleCallback(warmCommon);
else setTimeout(warmCommon, 250);
