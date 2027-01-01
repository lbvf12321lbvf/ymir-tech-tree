import { data, nodes } from './catalog.js';
import extra from '../data/reference.json' with { type: 'json' };
import climate from '../data/biomes.json' with { type: 'json' };
import consumption from '../data/consumption.json' with { type: 'json' };
import services from '../data/services.json' with { type: 'json' };
import details from '../data/building-details.json' with { type: 'json' };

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
export const fish = 30;
export const biomeGroups = ['wild', 'farm', 'terrain', 'bonus'];
for (const r of Object.values(resources)) {
  const item = consumption.items[r.id];
  if (item) r.consumption = { ...item, category: consumption.categories[item.need] };
  const service = services.items[r.id];
  if (service) r.service = { ...service, ...item };
  r.biomes = Object.fromEntries(biomeGroups.map((key) => [key, []]));
  r.noPreference = climate.noPreference.includes(r.id);
}
for (const b of Object.values(biomes)) {
  // The climate table omits common shoreline fish, which spawn independently of climate.
  if (!b.wild.includes(fish)) b.wild = [...b.wild, fish];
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
  Object.assign(b, details.buildings[b.id]);
  if (!families.has(b.family)) families.set(b.family, []);
  families.get(b.family).push(b);
}
for (const group of families.values()) group.sort((a, b) => (a.tier || 0) - (b.tier || 0));
export const catalog = {
  building: [...families.values()].map((group) => group[0]),
  resource: Object.values(resources),
  biome: Object.values(biomes),
  policy: Object.values(policies),
  tech: nodes.map((t) => ({ ...t, kind: 'tech' })),
  warrior: data.fighters.map((f) => ({ ...f, kind: 'warrior' })),
};
catalog.all = Object.values(catalog).flat();
catalog.effect = [
  ...catalog.building,
  ...catalog.resource.filter((r) => r.service),
  ...catalog.policy,
  ...catalog.tech.filter((t) => t.effects.length || t.expand),
];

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

// Compare one production option at a time. A building's workforce is shared
// across all its recipes. Sites and annexes can further limit extraction.
export function productionOptions(b) {
  if (!b.rate) return [];
  if (b.family === butcher.family) return catalog.resource.filter((r) => r.butchery);
  return [...(b.products || []), ...(details.productGroups[b.productGroup] || [])].map(
    (id) => resources[id],
  );
}

export function productionCycle(b, option) {
  const labor = b.rate * (b.staff?.[1] ?? 1);
  if (b.family === butcher.family) {
    const animals = (labor / resources[31].consumption.workforce) * details.animalsPerBatch;
    return {
      inputs: [[[option, animals]]],
      outputs: option.butchery.map(([id, yieldPerAnimal]) => [
        resources[id],
        animals * yieldPerAnimal,
      ]),
    };
  }
  const recipe = option.service || option.consumption || details.recipes[option.id];
  const batches = labor / recipe.workforce;
  // A soil miner gathers existing charcoal. Only a kiln or clamp burns wood.
  const slots = b.siteDependent ? [] : option.recipe || [];
  return {
    inputs: slots.map((slot) => slot.map(([id, amount]) => [resources[id], amount * batches])),
    outputs: [[option, batches * recipe.output]],
  };
}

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
export const buildingEffects = {
  health: ['Health', 'Здоровье'],
  desirability: ['Desirability', 'Привлекательность'],
  distribution: ['Distribution limit per cycle', 'Лимит продаж за цикл'],
  rate: ['Base efficiency', 'Базовая эффективность'],
  bonus: ['Efficiency bonus', 'Бонус эффективности'],
  life: ['Life quality', 'Качество жизни'],
  slots: ['Storage', 'Хранилище'],
  households: ['Households', 'Семьи'],
};
const policyLabel = (id) => [effects[id].en, effects[id].ru];
const serviceEffects = {
  culture: ['Culture', 'Культура'],
  education: ['Education', 'Образование'],
  research: ['Research points', 'Очки исследования'],
  conflict: policyLabel(6),
  waste: policyLabel(66),
  administration: policyLabel(20),
  authority: policyLabel(70),
  statePower: policyLabel(48),
};
export const effectLabels = new Map([
  ...Object.entries(buildingEffects),
  ...Object.entries(serviceEffects),
  ...Object.keys(effects).map((id) => [id, policyLabel(id)]),
  ...[8, 9].map((id) => {
    const { en, ru } = consumption.categories[id];
    return ['need-' + id, [en, ru]];
  }),
  ...catalog.tech.flatMap((t) => t.effects.map((pair, i) => [`tech-${t.id}-${i}`, pair])),
]);
// The service describes one unit of output, independent of the producer's tier and staff.
export function serviceKeys(r) {
  const keys = Object.keys(r.service.effects);
  if (r.consumption) keys.push('need-' + r.consumption.need);
  return keys;
}
export function providedServices(row) {
  if (row.kind === 'resource') return row.service ? [row] : [];
  if (row.kind !== 'building') return [];
  const ids = families.get(row.family).flatMap((b) => b.products || []);
  return [...new Set(ids)].map((id) => resources[id]).filter((r) => r.service);
}
const serviceTerms = (row) =>
  providedServices(row).flatMap((r) => [
    r.en,
    r.ru,
    r.service.purpose,
    serviceKeys(r).map((key) => effectLabels.get(key)),
  ]);
const index = new Map();
function add(row, words, extraWords = []) {
  const names = [row.en, row.ru].map(clean);
  const text = clean([names, words].flat(Infinity).filter(Boolean).join(' '));
  const details = [categories[row.kind]?.[row.category], extraWords].flat(Infinity).filter(Boolean);
  index.set(row, { names, text, all: text + ' ' + clean(details.join(' ')) });
}
for (const row of catalog.building) {
  const group = families.get(row.family);
  add(row, [
    serviceTerms(row),
    group.map((b) => [
      b.en,
      b.ru,
      b.about,
      Object.entries(buildingEffects)
        .filter(([key]) => b[key] != null)
        .map(([, pair]) => pair),
      b.slots && 'storage capacity хранение вместимость',
      b.households && 'households семьи жилье',
      (b.rate || b.bonus) &&
        'efficiency эффективность productivity производительность workforce трудозатраты',
      b.distribution && 'distribution capacity объём продаж распределение',
      b.desirability && 'desirability привлекательность радиус',
      b.orc && 'orc орки',
    ]),
  ]);
}
for (const row of catalog.resource)
  add(row, [
    serviceTerms(row),
    row.consumption?.category.en,
    row.consumption?.category.ru,
    Object.values(row.biomes)
      .flat()
      .map((b) => [b.en, b.ru]),
  ]);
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
for (const t of catalog.tech)
  add(t, [t.effects, t.expand && effectLabels.get('74')], [t.descriptionEn, t.descriptionRu]);
for (const f of catalog.warrior) add(f, [f.aliases]);

// A picked effect must be granted by the entry. Free text also searches descriptions.
function grants(row, q) {
  const matches = (pair) => pair.some((name) => clean(name) === q);
  if (row.kind === 'policy')
    return row.effects.some(([id]) => matches(effectLabels.get(String(id))));
  if (row.kind === 'tech')
    return (row.expand && matches(effectLabels.get('74'))) || row.effects.some(matches);
  if (
    providedServices(row).some((r) => serviceKeys(r).some((key) => matches(effectLabels.get(key))))
  )
    return true;
  if (row.kind !== 'building') return false;
  return Object.entries(buildingEffects).some(
    ([key, pair]) => matches(pair) && families.get(row.family).some((b) => b[key] != null),
  );
}

export function search(kind, category, query, language, pickedEffect = false) {
  const q = clean(query);
  const words = q.split(/\s+/).filter(Boolean);
  const mixed = kind === 'all' || kind === 'effect';
  const exact = [],
    prefixes = [],
    titles = [],
    related = [];
  for (const row of catalog[kind]) {
    if (category && String(mixed ? row.kind : row.category) !== category) continue;
    if (kind === 'effect' && pickedEffect && !grants(row, q)) continue;
    const { names, text, all } = index.get(row);
    if (!q || names.includes(q)) exact.push(row);
    else if (names.some((name) => name.startsWith(q))) prefixes.push(row);
    else if (words.every((w) => names.some((name) => name.includes(w)))) titles.push(row);
    else if (words.every((w) => (kind === 'all' ? all : text).includes(w))) related.push(row);
  }
  // Dedicated tabs prefer names. Mixed searches also keep effects and other related entries.
  const groups = [exact, prefixes, titles];
  if (mixed || !groups.some((group) => group.length)) groups.push(related);
  return groups.flatMap((group) =>
    group.sort((a, b) => a[language].localeCompare(b[language], language)),
  );
}
