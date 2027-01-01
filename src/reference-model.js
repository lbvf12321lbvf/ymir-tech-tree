import { data, nodes } from './catalog.js';
import extra from '../data/reference.json' with { type: 'json' };
import climate from '../data/biomes.json' with { type: 'json' };

export const { categories, effects } = extra;
export const workers = { ...data.workers, ...extra.workers };

function entries(kind, rows, existing) {
  return Object.fromEntries(
    Object.entries(rows).map(([id, row]) => [
      id,
      { ...existing[id], ...row, id: Number(id), kind },
    ]),
  );
}
const indexed = (list) => Object.fromEntries(list.map((x) => [x.id, x]));
export const buildings = entries('building', extra.buildings, indexed(data.buildings));
export const resources = entries('resource', extra.resources, data.resources);
export const biomes = entries('biome', climate.biomes, {});
export const biomeGroups = ['wild', 'farm', 'terrain', 'bonus'];
for (const r of Object.values(resources)) {
  r.biomes = Object.fromEntries(biomeGroups.map((key) => [key, []]));
  r.noPreference = climate.noPreference.includes(r.id);
}
for (const b of Object.values(biomes)) {
  for (const key of biomeGroups) {
    for (const id of b[key]) resources[id].biomes[key].push(b);
  }
}
export const policies = entries(
  'policy',
  extra.policies,
  indexed(data.outputs.filter((u) => u.type === 'civ')),
);

export const families = new Map();
for (const b of Object.values(buildings)) {
  if (!families.has(b.family)) families.set(b.family, []);
  families.get(b.family).push(b);
}
for (const group of families.values()) group.sort((a, b) => (a.tier || 0) - (b.tier || 0));
export const catalog = {
  building: [...families.values()].map((group) => group[0]),
  resource: Object.values(resources),
  biome: Object.values(biomes),
  policy: Object.values(policies),
};

// Keep reverse uses derived from the same quantities shown on the original cards.
export const uses = Object.fromEntries(
  catalog.resource.map((r) => [
    r.id,
    {
      products: [],
      construction: [],
      projects: [],
      gear: [],
      sources: [],
      animals: [],
    },
  ]),
);
for (const b of Object.values(buildings)) {
  for (const [id, n] of b.materials) uses[id].construction.push([b, n]);
  for (const id of b.products || []) uses[id].sources.push(b);
}
for (const r of catalog.resource)
  for (const slot of r.recipe || [])
    for (const [id, n] of slot) uses[id].products.push([r, n, slot.length > 1]);
// Butchering yields several products from a single input. Keep these
// separate from normal recipes, whose quantities describe inputs.
export const butcher = families.get('txt_butcher_n')[0];
for (const animal of catalog.resource)
  for (const [id, qty] of animal.butchery || []) uses[id].animals.push([animal, qty]);
export const butcherProducts = catalog.resource.filter((r) => uses[r.id].animals.length);
for (const b of families.get(butcher.family))
  for (const product of butcherProducts) {
    const sources = uses[product.id].sources;
    if (!sources.includes(b)) sources.push(b);
  }
for (const t of nodes) {
  const variants = data.projects[t.id] || [];
  for (const p of variants)
    for (const [id, n] of p.items) {
      const links = uses[id].projects;
      if (!links.some(([tech, amount]) => tech === t && amount === n))
        links.push([
          t,
          n,
          !variants.every((v) => v.items.some(([item, amount]) => item === id && amount === n)),
        ]);
    }
}
for (const f of data.fighters) for (const [id, n] of f.gear) uses[id].gear.push([f, n]);

export const clean = (value) =>
  value.toLowerCase().replaceAll('ё', 'е').replaceAll('ï', 'i').trim();
const index = new Map();
function add(row, words) {
  index.set(row, clean([row.en, row.ru, ...words.flat(Infinity)].filter(Boolean).join(' ')));
}
for (const row of catalog.building) {
  const group = families.get(row.family);
  add(
    row,
    group.map((b) => [
      b.en,
      b.ru,
      b.about,
      b.health && 'health здоровье life quality качество жизни',
      b.slots && 'storage capacity хранение вместимость',
      b.households && 'households семьи жилье',
      (b.rate || b.bonus) &&
        'efficiency эффективность productivity производительность workforce трудозатраты',
      b.distribution && 'distribution capacity объём продаж распределение',
      b.desirability && 'desirability привлекательность радиус',
      b.orc && 'orc орки',
    ]),
  );
}
for (const row of catalog.resource)
  add(
    row,
    Object.values(row.biomes)
      .flat()
      .map((b) => [b.en, b.ru]),
  );
for (const b of catalog.biome)
  add(
    b,
    biomeGroups.flatMap((key) => b[key].map((id) => [resources[id].en, resources[id].ru])),
  );
for (const p of catalog.policy)
  add(p, [
    p.about,
    p.effects.map(([id]) => {
      const fx = effects[id];
      return [fx.en, fx.ru, fx.about];
    }),
  ]);
const techEffects = nodes
  .filter((t) => t.effects.length || t.expand)
  .map((t) => ({ ...t, kind: 'tech' }));
for (const t of techEffects) add(t, [t.effects, t.expand && 'expansion points очки расширения']);
catalog.effect = [...catalog.building, ...catalog.policy, ...techEffects];
export function search(kind, category, query, language) {
  const q = clean(query);
  const words = q.split(/\s+/).filter(Boolean);
  const rank = (r) =>
    [r.en, r.ru].some((name) => clean(name) === q)
      ? 0
      : [r.en, r.ru].some((name) => clean(name).startsWith(q))
        ? 1
        : 2;
  const candidates = catalog[kind].filter(
    (row) => category === '' || String(kind === 'effect' ? row.kind : row.category) === category,
  );
  const matches = candidates.filter((r) =>
    words.every((w) => clean(r.en + ' ' + r.ru).includes(w)),
  );
  const result =
    kind === 'effect' || !matches.length
      ? candidates.filter((r) => words.every((w) => index.get(r).includes(w)))
      : matches;
  return result.sort(
    (a, b) => rank(a) - rank(b) || a[language].localeCompare(b[language], language),
  );
}
