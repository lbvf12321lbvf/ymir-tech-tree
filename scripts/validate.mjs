import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { data, by, nodes, marks } from '../src/catalog.js';
import uses from '../data/uses.json' with { type: 'json' };
import sources from '../data/sources.json' with { type: 'json' };
for (const file of readdirSync('data').filter((name) => name.endsWith('.json'))) {
  const text = readFileSync('data/' + file, 'utf8');
  assert.doesNotMatch(JSON.stringify(JSON.parse(text)), /\uFFFD/, file + ' contains broken text');
}
const paths = new Set();
function image(path) {
  assert.match(path, /^assets\/[a-z]+\/[a-z0-9_-]+\.png$/, String(path));
  paths.add(path);
}
function bilingual(record, label) {
  for (const lang of ['en', 'ru']) assert(record?.[lang]?.trim(), label + ' missing ' + lang);
}
function supplies(items, label) {
  for (const [id, count] of items) {
    assert(data.resources[id], label + ' unknown material ' + id);
    assert(Number.isFinite(count) && count > 0, label + ' invalid count ' + count);
  }
}
const usedSlots = new Set(),
  keys = new Set();
const boundaries = marks.map((id) => by[id].xy[0]);
assert(
  boundaries.every((x, i) => !i || x > boundaries[i - 1]),
  'Age markers must be in order',
);
for (const t of nodes) {
  const label = t.key;
  assert(!keys.has(label), 'Repeated key ' + label);
  keys.add(label);
  bilingual(t, label);
  assert(Number.isInteger(t.knowledgeSpace) && t.knowledgeSpace >= 0, label + ' knowledge space');
  bilingual(uses[label], label + ' use');
  const source = sources[label];
  assert(
    source?.game || (source?.article && Number.isInteger(source.revision)),
    label + ' needs a source',
  );
  assert(
    data.settings.categories.en[t.category] && data.settings.categories.ru[t.category],
    label + ' category',
  );
  assert(
    t.xy.length === 2 && t.xy.every((v) => Number.isInteger(v) && v >= 0),
    label + ' invalid position',
  );
  assert(!usedSlots.has(t.xy.join()), label + ' position occupied ' + t.xy);
  usedSlots.add(t.xy.join());
  assert.equal(t.pre.length, new Set(t.pre).size, label + ' duplicate arrow');
  if (t.age !== null) {
    const expected = boundaries.findLastIndex((x) => x <= t.xy[0]);
    assert.equal(expected, t.age, label + ' move the card in data/layout.json to age ' + t.age);
  }
  for (const group of t.requires)
    assert(
      group.some((id) => by[id].xy[0] < t.xy[0]),
      label + ' move after a prerequisite',
    );
  for (const p of data.projects[t.id] ?? []) {
    assert(data.workers[p.role], label + ' unknown worker');
    for (const key of ['count', 'work', 'base', 'difficulty', 'upkeep'])
      assert(Number.isFinite(p[key]) && p[key] >= 0, label + ' invalid ' + key);
    supplies(p.items, label);
  }
}
for (const file of [uses, sources])
  for (const key of Object.keys(file)) assert(keys.has(key), 'Unknown technology ' + key);
for (const file of [data.projects, data.layout])
  for (const id of Object.keys(file)) assert(by[id], 'Unknown technology ' + id);
const outputs = new Set();
for (const u of data.outputs) {
  const label = u.type + '-' + u.id;
  assert(!outputs.has(label), 'Duplicate ' + label);
  outputs.add(label);
  bilingual(u, label);
  if (u.type === 'bd') {
    supplies(u.materials, label);
    image(u.img);
    if (u.tier) assert([1, 2, 3, 4].includes(u.tier), label + ' tier');
  }
}
for (const [id, r] of Object.entries(data.resources)) {
  bilingual(r, 'resource ' + id);
  image(r.img);
}
for (const w of Object.values(data.workers)) {
  bilingual(w, w.icon);
  image(data.icons[w.icon]);
  for (const id of w.workplaces) assert(outputs.has('bd-' + id), 'Missing workplace ' + id);
}
for (const path of Object.values(data.icons)) image(path);
const fighters = new Set();
for (const f of data.fighters) {
  assert(!fighters.has(f.id), 'Duplicate fighter ' + f.id);
  fighters.add(f.id);
  bilingual(f, f.id);
  image(f.img);
  supplies(f.gear, f.en);
  if (f.tech > 0) assert(by[f.tech], f.en + ' unknown research');
}
const actual = new Set(
  readdirSync('assets', { recursive: true })
    .filter((p) => p.endsWith('.png'))
    .map((p) => 'assets/' + p.replaceAll('\\', '/')),
);
assert.deepEqual(paths, actual, 'Missing, miscapitalized or unused PNGs');
for (const path of paths) assert.equal(readFileSync(path).subarray(1, 4).toString(), 'PNG', path);
console.log(
  nodes.length,
  'technologies,',
  nodes.reduce((n, t) => n + t.pre.length, 0),
  'arrows,',
  outputs.size,
  'unlocks,',
  paths.size,
  'PNGs.',
);
