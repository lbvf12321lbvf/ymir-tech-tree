import reference from '../data/reference.json' with { type: 'json' };
import climate from '../data/biomes.json' with { type: 'json' };
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { data, by, nodes, marks } from '../src/catalog.js';
import uses from '../data/uses.json' with { type: 'json' };
import sources from '../data/sources.json' with { type: 'json' };
for (const file of readdirSync('data').filter((name) => name.endsWith('.json'))) {
  const text = readFileSync('data/' + file, 'utf8');
  assert.doesNotMatch(JSON.stringify(JSON.parse(text)), /\uFFFD/, file + ' contains broken text');
}
import consumption from '../data/consumption.json' with { type: 'json' };
import services from '../data/services.json' with { type: 'json' };
assert.equal(services.version, data.settings.version, 'Review services for the new game version');
assert.deepEqual(
  Object.keys(services.items),
  Object.keys(reference.resources).filter((id) => reference.resources[id].category === 8),
  'Every service needs a reference record',
);
for (const [id, service] of Object.entries(services.items)) {
  const item = consumption.items[id] ?? service;
  assert(item.workforce > 0 && item.output > 0, 'Invalid service production ' + id);
  assert(item.need || service.purpose || Object.keys(service.effects).length, 'Missing use ' + id);
  assert(Object.values(service.effects).every(Number.isFinite), 'Invalid service effects ' + id);
  if (service.purpose) assert(service.purpose.length === 2 && service.purpose.every(Boolean));
}
const paths = new Set();
assert.equal(climate.version, data.settings.version, 'Review biomes for the new game version');
const biomeKeys = new Set();
for (const [id, b] of Object.entries(climate.biomes)) {
  bilingual(b, 'biome ' + id);
  assert(b.key && !biomeKeys.has(b.key), 'Duplicate or missing biome key ' + id);
  biomeKeys.add(b.key);
  assert.match(b.color, /^#[0-9a-f]{6}$/i);
  for (const key of ['wild', 'farm', 'terrain', 'bonus']) {
    assert.equal(new Set(b[key]).size, b[key].length, b.key + ' duplicate ' + key);
    for (const rid of b[key]) {
      assert(reference.resources[rid], b.key + ' unknown resource ' + rid);
      assert(!climate.noPreference.includes(rid), 'Contradictory biome data for ' + rid);
    }
  }
}
for (const rid of climate.noPreference) assert(reference.resources[rid], 'Unknown resource ' + rid);
function image(path) {
  assert.match(path, /^assets\/[a-z]+\/[a-z0-9_-]+\.(?:png|webp)$/, String(path));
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
for (const entry of Object.values(consumption.categories)) bilingual(entry, 'need');
for (const [id, row] of Object.entries(consumption.items)) {
  assert(data.resources[id] && consumption.categories[row.need], 'Invalid consumption ' + id);
  assert(
    Number.isInteger(row.rations) &&
      row.rations > 0 &&
      row.quality > 0 &&
      row.output > 0 &&
      row.workforce > 0,
    'Invalid values ' + id,
  );
  for (const slot of row.materials) supplies(slot, 'Recipe ' + id);
  for (const b of row.producers)
    assert(outputs.has('bd-' + b) || consumption.otherProducers[b], 'Unknown producer ' + b);
}
console.log(
  Object.keys(consumption.items).length,
  'consumables in',
  Object.keys(consumption.categories).length,
  'needs',
);
for (const group of [reference.buildings, reference.resources]) {
  for (const row of Object.values(group)) if (row.img) image(row.img);
}
const actual = new Set(
  readdirSync('assets', { recursive: true })
    .filter((p) => /\.(png|webp)$/.test(p))
    .map((p) => 'assets/' + p.replaceAll('\\', '/')),
);
assert.deepEqual(paths, actual, 'Missing, miscapitalized or unused images');
for (const path of paths) {
  const header = readFileSync(path);
  if (path.endsWith('.webp')) {
    assert.equal(header.toString('ascii', 0, 4), 'RIFF', path);
    assert.equal(header.toString('ascii', 8, 12), 'WEBP', path);
  } else assert.equal(header.toString('ascii', 1, 4), 'PNG', path);
}
console.log(
  nodes.length,
  'technologies,',
  nodes.reduce((n, t) => n + t.pre.length, 0),
  'arrows,',
  outputs.size,
  'unlocks,',
  paths.size,
  'images.',
);
