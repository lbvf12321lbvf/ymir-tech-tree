import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serve } from '../scripts/serve.mjs';
import { by, data } from '../src/catalog.js';
import consumption from '../data/consumption.json' with { type: 'json' };
import {
  catalog,
  buildings,
  biomes,
  biomeGroups,
  resources,
  policies,
  workers,
  categories,
  effects,
  effectLabels,
  serviceKeys,
  productionOptions,
  productionCycle,
  uses,
  search,
  families,
} from '../src/reference-model.js';

test('All includes every reference entry once and ranks names ahead of related results', () => {
  const rows = search('all', '', '', 'en');
  assert.equal(new Set(rows.map((r) => r.kind + ':' + r.id)).size, rows.length);
  for (const kind of ['building', 'resource', 'biome', 'policy', 'tech', 'warrior']) {
    const entries = search('all', kind, '', 'ru');
    assert.equal(entries.length, catalog[kind].length);
    assert(entries.every((r) => r.kind === kind && rows.includes(r)));
  }
  assert.equal(catalog.tech.length, data.nodes.length);
  assert.equal(catalog.warrior.length, data.fighters.length);
  for (const word of ['Coinage', 'Чеканка']) {
    assert.deepEqual(
      search('all', '', word, 'en')
        .slice(0, 2)
        .map((r) => r.kind),
      ['policy', 'tech'],
    );
  }
  for (const word of ['health', 'здоровье']) {
    for (const r of search('effect', '', word, 'en'))
      assert(search('all', '', word, 'ru').includes(r));
  }
  assert.equal(search('all', '', 'крокодил', 'en')[0].en, 'Alligator');
  assert.equal(search('all', '', 'taiga', 'ru')[0].kind, 'biome');
  const rice = search('all', '', 'рис', 'en');
  assert.equal(rice[0], resources[53]);
  assert(rice.includes(biomes[7]));
});

test('Biome links preserve separate natural, farming and deposit records', () => {
  assert.equal(Object.keys(biomes).length, 14);
  for (const b of Object.values(biomes)) {
    assert.equal(b.wild.filter((id) => id === 30).length, 1);
    for (const key of biomeGroups) {
      for (const id of b[key]) assert(resources[id].biomes[key].includes(b));
    }
  }
  assert.equal(resources[30].biomes.wild.length, Object.keys(biomes).length);
  const ids = (rows) => rows.map((b) => b.id).sort((a, b) => a - b);
  assert.deepEqual(ids(resources[81].biomes.wild), [13]);
  assert.deepEqual(ids(resources[81].biomes.farm), [12]);
  assert.deepEqual(ids(resources[32].biomes.wild), [3, 5]);
  assert.deepEqual(ids(resources[32].biomes.farm), [3, 4, 5, 9, 11]);
  assert.deepEqual(ids(resources[57].biomes.bonus), [9, 10]);
  assert.deepEqual(ids(search('biome', '', 'мамонты', 'en')), [12, 13]);
  assert.deepEqual(ids(search('biome', '', 'taiga', 'ru')), [12]);
  assert.deepEqual(ids(search('biome', '', 'рис', 'ru')), [7]);
  assert(resources[54].noPreference);
  assert(Object.values(resources[42].biomes).every((rows) => !rows.length));
});

test('Building upkeep separates coins and administration for every tier and infrastructure entry', () => {
  const rows = Object.values(buildings);
  for (const row of rows) {
    assert(Number.isFinite(row.upkeep) && row.upkeep >= 0, row.en);
    if (row.adminCost != null) assert(Number.isFinite(row.adminCost) && row.adminCost > 0, row.en);
  }
  assert.equal(rows.filter((b) => b.upkeep > 0).length, 96);
  assert.equal(rows.filter((b) => b.adminCost).length, 32);
  assert.equal(buildings[235].upkeep, 15);
  assert.equal(buildings[220].upkeep, 5);
  assert.equal(buildings[86].upkeep, 0.1);
  assert.equal(buildings[196].adminCost, 0.5);
  assert.equal(buildings[171].upkeep, 0);
  for (const b of data.buildings) {
    assert.equal(b.upkeep, buildings[b.id].upkeep);
    assert.equal(b.adminCost, buildings[b.id].adminCost);
  }
});

test('Fences, landscaping and paving contribute tile desirability to effect search', () => {
  const found = search('effect', 'building', 'Desirability', 'en', true);
  for (const [id, value, radius] of [
    [190, 0.25, 3],
    [191, 0.35, 3],
    [214, 0.25, 3],
    [269, 0.3, 3],
    [270, 0.25, 3],
    [187, 1, 4],
    [186, 3.5, 2],
    [268, 0.1, 2],
  ]) {
    assert.deepEqual(buildings[id].desirability, [value, radius]);
    assert(found.includes(buildings[id]), buildings[id].en);
  }
  assert.equal(buildings[249].desirability, undefined);
});

test('Siting, builders, fortifications and policy dependencies are tier-specific', () => {
  assert.deepEqual(
    [33, 145, 178].map((id) => buildings[id].shore),
    ['shore', 'shore', 'fresh'],
  );
  assert.deepEqual(
    [116, 161, 178].map((id) => buildings[id].spacing),
    [15, 8, 25],
  );
  assert.equal(buildings[245].capitalOnly, true);
  assert.equal(buildings[245].territoryLimit, undefined);
  assert.equal(buildings[235].territoryLimit, 1);
  assert.equal(buildings[235].capitalOnly, undefined);
  assert.deepEqual(
    [5, 6, 7, 8].map((id) => buildings[id].builders),
    [false, false, true, true],
  );
  assert.deepEqual(
    [78, 79, 80].map((id) => buildings[id].policy),
    [7, 8, undefined],
  );
  assert.deepEqual(buildings[243].lockedBy, [20, 5]);
  assert.equal(buildings[218].fortification.hp, 12);
  assert.equal(buildings[112].fortification.factor, 20);
  assert.deepEqual(buildings[255].fortification, { height: 16, hp: null });
  for (const b of Object.values(buildings)) {
    if (b.policy) assert(policies[b.policy]);
    for (const id of b.lockedBy || []) assert(policies[id]);
  }
});

test('Per-cycle base rates preserve recipe slots, alternatives, animal yields and product groups', () => {
  for (const b of Object.values(buildings)) {
    const options = productionOptions(b);
    assert.equal(!!options.length, !!b.rate, b.en);
    assert.equal(new Set(options).size, options.length, b.en);
    for (const option of options) {
      const { inputs, outputs } = productionCycle(b, option);
      assert(outputs.length);
      for (const [r, n] of [...outputs, ...inputs.flat()]) {
        assert.equal(resources[r.id], r);
        assert(Number.isFinite(n) && n > 0, b.en + ' / ' + r.en);
      }
    }
  }
  const cycle = (id, r) => productionCycle(buildings[id], resources[r]);
  assert.deepEqual(cycle(203, 42), {
    outputs: [[resources[42], 5]],
    inputs: [
      [
        [resources[60], 0.25],
        [resources[8], 1.5],
      ],
      [[resources[41], 1.25]],
      [[resources[132], 0.5]],
    ],
  });
  assert.equal(cycle(204, 42).outputs[0][1], 7.5);
  assert.equal(cycle(196, 123).outputs[0][1], 6);
  assert.equal(cycle(171, 130).inputs[0].length, 4);
  assert.equal(cycle(130, 70).inputs[0][0][1], 0.4);
  assert.equal(cycle(130, 70).outputs[0][1], 1.6);
  assert.equal(cycle(127, 60).inputs.length, 0);
  assert.equal(cycle(141, 60).inputs.length, 2);
  assert(productionOptions(buildings[123]).includes(resources[65]));
  assert(productionOptions(buildings[137]).includes(resources[167]));
  assert(!productionOptions(buildings[137]).includes(resources[158]));
});

test('Combat stats belong to the six defensive tower profiles', () => {
  const towers = [210, 100, 101, 102, 103, 222].map((id) => buildings[id].combat);
  assert.deepEqual(
    towers.map((t) => t.range),
    [12, 20, 23, 26, 28, 32],
  );
  assert.deepEqual(
    towers.map((t) => t.strength),
    [28, 31, 50, 80, 102, 117],
  );
  assert.deepEqual(
    towers.map((t) => t.tough),
    [18, 25, 40, 65, 80, 80],
  );
  assert(towers.every((t) => t.ammo === 100 && t.mass === 500));
  assert.equal(buildings[221].combat, undefined); // The monument shares a translation key.
});

test('All effect picker labels have results in either language', () => {
  for (const pair of effectLabels.values()) {
    for (const term of pair) assert(search('effect', '', term, 'en', true).length, term);
  }
  const direct = search('effect', '', 'building efficiency', 'en', true);
  assert.equal(direct.length, 5);
  assert(direct.every((row) => row.effects.some(([id]) => id === 5)));
});

test('Consumption and services share their values and link effects to providers', () => {
  const services = catalog.resource.filter((r) => r.category === 8);
  assert.equal(services.length, 21);
  for (const [id, item] of Object.entries(consumption.items)) {
    const { category, ...stats } = resources[id].consumption;
    assert.deepEqual(stats, item);
    assert.equal(category, consumption.categories[item.need]);
  }
  for (const r of services) {
    assert(uses[r.id].sources.length, r.en);
    assert(r.service.purpose || serviceKeys(r).length, r.en);
    for (const key of serviceKeys(r)) {
      for (const term of effectLabels.get(key)) {
        assert(search('effect', 'resource', term, 'en', true).includes(r), term);
        const providers = search('effect', 'building', term, 'ru', true);
        for (const b of uses[r.id].sources)
          assert(
            providers.some((p) => p.family === b.family),
            b.en,
          );
      }
    }
  }
  assert.deepEqual(resources[138].service.effects, { culture: 4, education: 8, research: 2 });
  assert.equal(resources[153].service.effects.culture, -1);
  assert(!search('effect', 'building', 'Social', 'en', true).includes(buildings[210]));
  assert(search('effect', 'building', 'Social', 'en', true).includes(buildings[221]));
});

test('Stored wealth is present for each resource and retains fractional precision', () => {
  assert(Object.values(resources).every((r) => Number.isFinite(r.wealth) && r.wealth >= 0));
  assert.equal(resources[65].wealth, 0.11390625);
  assert.equal(resources[8].wealth, 0.01);
});

test('Each linked unlock and research ingredient has an entry in the reference', () => {
  const tables = { bd: buildings, res: resources, civ: policies };
  for (const item of data.outputs) {
    const table = tables[item.type];
    if (!table) continue;
    const row = table[item.id];
    assert.equal(row?.id, item.id);
    for (const language of ['en', 'ru']) assert.equal(row[language], item[language]);
  }
  for (const projects of Object.values(data.projects)) {
    for (const project of projects) for (const [id] of project.items) assert(resources[id]);
  }
});

test('Reference links resolve without changing the tree', () => {
  for (const group of [buildings, resources, policies])
    for (const r of Object.values(group)) {
      assert(r.en && r.ru && categories[r.kind][r.category], r.en);
      for (const id of r.need) assert(by[id], r.en);
    }
  for (const b of Object.values(buildings)) {
    if (b.staff) assert(data.icons[workers[b.staff[0]].icon], b.en);
    for (const product of b.products || []) assert(resources[product], b.en);
    for (const [id, n] of b.materials)
      assert(uses[id].construction.some(([row, qty]) => row === b && qty === n));
  }
  for (const p of Object.values(policies)) {
    for (const id of p.policies || []) assert(policies[id], p.en);
    if (p.replaces) assert(policies[p.replaces], p.en);
    if (p.capital) assert(buildings[p.capital], p.en);
    for (const [id] of p.effects) assert(effects[id]?.en && effects[id].ru, p.en);
  }
  assert.deepEqual(
    families.get(buildings[9].family).map((r) => r.tier),
    [1, 2, 3, 4],
  );
  assert(uses[65].products.some(([r, n, alt]) => r.en === 'Saws' && n === 1.2 && alt));
  assert(uses[65].products.some(([r, n, alt]) => r.en === 'Crossbows' && n === 0.5 && !alt));
  assert(uses[56].projects.some(([t, n]) => t.id === 83 && n === 40));
  assert(uses[92].gear.length);
  const animals = Object.values(resources).filter((r) => r.category === 10);
  assert.equal(animals.length, 26);
  for (const animal of animals) {
    assert(animal.butchery.length);
    for (const [id, qty] of animal.butchery) {
      assert(qty > 0);
      assert(uses[id].animals.some(([a, n]) => a === animal && n === qty));
      assert(uses[id].sources.includes(buildings[130]));
    }
  }
  assert.deepEqual(resources[158].butchery, [
    [31, 2],
    [29, 3],
  ]);
  assert.deepEqual(resources[75].butchery, [[31, 5]]);
  assert.deepEqual(resources[69].butchery, [
    [31, 3],
    [29, 1.6],
    [27, 0.6],
  ]);
  for (const word of ['health', 'здоровье']) {
    const rows = search('effect', '', word, 'en');
    for (const name of ['Doctor', 'Large house', 'Public baths'])
      assert(
        rows.some((r) => r.en === name),
        name,
      );
  }
});
test('Reference search, tiers, links and mobile layout on both builds', async (t) => {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined });
  t.after(() => browser.close());
  const { server, url } = await serve();
  t.after(() => server.close());
  for (const address of [url, new URL('../dist/Ymir-Tech-Tree.html', import.meta.url).href]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    p.setDefaultTimeout(6000);
    await p.goto(address);
    assert.equal(await p.locator('#library[open]').count(), 0);
    await p.click('#reference');
    const activeTab = p.locator('#refTabs [aria-pressed=true]');
    assert.equal(await activeTab.innerText(), 'All');
    await p.fill('#refQuery', 'Чеканка');
    assert.match(await p.locator('#refList').innerText(), /Policy/);
    assert.match(await p.locator('#refList').innerText(), /Technology/);
    await p.selectOption('#refCategory', 'tech');
    assert.equal(await p.locator('#refCard h2').innerText(), 'Coinage');
    await p.click('#refCard [data-go="tech"]');
    assert.equal(await p.locator('#details h2').innerText(), 'Coinage');
    await p.click('#reference');
    assert.equal(await p.locator('#refCategory').inputValue(), '');
    await p.fill('#refQuery', 'Bowpig');
    assert.equal(await p.locator('#refCard h2').innerText(), 'Bowpig');
    await p.click('#refCard [data-go="warrior"]');
    assert.equal(await p.locator('#unitCard h2').innerText(), 'Bowpig');
    await p.click('#unitClose');
    await p.click('#reference');
    await p.click('[data-tab="biome"]');
    assert.equal(await p.locator('.biomeRow').count(), 14);
    assert(await p.locator('#refCategory').isHidden());
    await p.fill('#refQuery', 'Fish');
    assert.equal(await p.locator('.biomePreview img').count(), 0);
    await p.locator('.biomeRow').filter({ hasText: 'Savanna' }).click();
    assert.match(
      await p.locator('#refCard [data-id="30"][data-go="resource"]').innerText(),
      /Fish.*shores/,
    );
    await p.click('#refCard [data-go="resource"][data-id="30"]');
    assert.equal(await p.locator('.biomeTags [data-id="9"]').count(), 1);
    await p.click('#refBack');
    assert.equal(await p.locator('#refCard [data-go="resource"][data-id="30"]').count(), 1);
    await p.fill('#refQuery', 'mammoths');
    assert.equal(await p.locator('.biomeRow').count(), 2);
    await p.locator('.biomeRow').filter({ hasText: 'Tundra' }).click();
    await p.click('#refCard [data-go="resource"][data-id="81"]');
    assert.equal(await p.locator('.refName h2').innerText(), 'Mammoths');
    assert.equal(await p.locator('.biomeTags button').count(), 2);
    await p.click('#refCard [data-go="biome"][data-id="12"]');
    assert.equal(await p.locator('.refName h2').innerText(), 'Taïga');
    await p.click('#refBack');
    assert.equal(await p.locator('.refName h2').innerText(), 'Mammoths');
    await p.click('#refBack');
    assert.equal(await p.locator('.refName h2').innerText(), 'Tundra');
    assert.equal(await p.locator('#refQuery').inputValue(), 'mammoths');
    await p.click('[data-tab="building"]');
    assert(await p.locator('#refCategory').isVisible());
    const costRow = (label) =>
      p.locator('#refCard .refCompare tr').filter({ hasText: label }).locator('td');
    await p.fill('#refQuery', 'Library');
    assert.deepEqual(await costRow('Base upkeep').allTextContents(), ['15', '25']);
    assert.deepEqual(await costRow('Administration cost').allTextContents(), ['4', '6']);
    await p.click('#refCard [data-tier="158"]');
    assert.equal(
      await p
        .locator('#refCard .refCompare tr')
        .filter({ hasText: 'Base upkeep' })
        .locator('td.active')
        .innerText(),
      '25',
    );
    await p.fill('#refQuery', 'Paved road');
    assert.equal(await costRow('Movement cost').innerText(), '40');
    assert.equal(await costRow('Traffic capacity').innerText(), '80');
    await p.fill('#refQuery', 'Wooden stairs');
    await p.click('#refCard [data-go="building"][data-id="219"]');
    assert.equal(await p.locator('#refCard h2').innerText(), 'Stone stairs');
    assert.equal(
      await p.locator('#refCard [data-go="resource"][data-id="10"] b').innerText(),
      '×3',
    );
    await p.click('#refBack');
    await p.fill('#refQuery', 'Wooden fence');
    const attraction = p.locator('#refCard .desirabilityIcon');
    await attraction.evaluate((img) => img.decode());
    assert.equal(await attraction.locator('xpath=../../td').innerText(), '+0.25');
    assert.equal(await costRow('Desirability radius').innerText(), '3');
    await p.fill('#refQuery', 'Rope ferry');
    assert.equal(await costRow('Base upkeep').innerText(), '0.1');
    assert.equal(await costRow('Movement cost').innerText(), '120');
    assert.equal(await costRow('Max. water depth').innerText(), '15 m');
    await p.click('#refLang');
    assert.equal(await costRow('Базовое содержание').innerText(), '0,1');
    assert.equal(await costRow('Макс. глубина воды').innerText(), '15 м');
    await p.click('#refLang');
    for (const [name, movement, depth, height] of [
      ['Wooden bridge', '90', '8 m', '8'],
      ['Stone bridge', '80', '15 m', '8'],
      ['Pontoon', '90', '2 m', '2'],
    ]) {
      await p.fill('#refQuery', name);
      assert.equal(await costRow('Movement cost').innerText(), movement);
      assert.equal(await costRow('Max. water depth').innerText(), depth);
      assert.equal(await costRow('Crossing height').innerText(), height);
      assert.equal(await costRow('Traffic capacity').count(), 0);
    }
    await p.fill('#refQuery', 'Merchant');
    assert.equal(await p.locator('#refCard [data-go="policy"][data-id="7"]').count(), 1);
    await p.click('#refCard [data-tier="79"]');
    assert.equal(await p.locator('#refCard [data-go="policy"][data-id="8"]').count(), 1);
    await p.click('#refCard [data-tier="80"]');
    assert.equal(await p.locator('#refCard [data-go="policy"]').count(), 0);
    assert.deepEqual(await costRow('Base upkeep').allTextContents(), ['0', '0', '0']);
    assert.equal(await costRow('Administration cost').count(), 0);
    assert.deepEqual(
      await p
        .locator('.refCompare tr')
        .filter({ hasText: 'Distribution limit' })
        .locator('td')
        .allTextContents(),
      ['8', '15', '20'],
    );
    await p.fill('#refQuery', 'Bakery');
    const portrait = p.locator('#refCard .refCompare .workerPortrait');
    assert.equal(await portrait.getAttribute('title'), 'Artisans');
    await portrait.evaluate((img) => img.decode());
    const cakes = p.locator('#refCard .cycleRows').last().locator('b');
    assert.deepEqual(await cakes.allTextContents(), [
      '×1.33',
      '×0.0667',
      ...Array(4).fill('×0.267'),
    ]);
    await p.click('#refLang');
    assert.equal(await portrait.getAttribute('title'), 'Ремесленники');
    assert.deepEqual(await cakes.allTextContents(), [
      '×1,33',
      '×0,0667',
      ...Array(4).fill('×0,267'),
    ]);
    await p.click('#refLang');
    await p.fill('#refQuery', 'Foundry');
    await p.selectOption('#refCard [data-production]', '65');
    const output = p.locator('#refCard .cycleRows .refLink b');
    assert.equal(await output.innerText(), '×0.36');
    await p.click('#refCard [data-tier="124"]');
    assert.equal(await output.innerText(), '×0.9');
    await p.click('#refCard .cycleInputs [data-id="56"]');
    assert.equal(await p.locator('#refCard h2').innerText(), 'Iron ore');
    await p.click('#refBack');
    assert.equal(await output.innerText(), '×0.9');
    await p.click('[data-tab="resource"]');
    await p.fill('#refQuery', 'Tavern');
    const card = p.locator('#refCard');
    assert.match(
      await card.innerText(),
      /Entertainment\s+People per unit\s+40\s+Satisfaction quality\s+1/,
    );
    await p.click('#refCard [data-go="building"][data-id="171"]');
    assert.match(await card.innerText(), /Entertainment\s+People per unit\s+40/);
    await p.click('#refCard [data-id="need-8"]');
    assert.equal(await p.locator('#refQuery').inputValue(), 'Entertainment');
    await p.selectOption('#refCategory', 'resource');
    assert.equal(await p.locator('.refRow').count(), 2);
    await p.click('[data-tab="resource"]');
    await p.selectOption('#refCategory', '8');
    assert.equal(await p.locator('.refRow').count(), 21);
    for (const button of await p.locator('.refRow').all()) {
      await button.click();
      assert.doesNotMatch(await card.innerText(), /No direct uses|undefined|NaN/);
      assert.match(await card.innerText(), /Workforce/);
    }
    await p.fill('#refQuery', 'Академия');
    assert.deepEqual(await card.locator('.policyEffect b').allTextContents(), ['+4', '+8', '+2']);
    await p.click('#refCard [data-go="building"][data-id="209"]');
    assert.match(await card.innerText(), /Research points\s+\+2/);
    await p.selectOption('#refCategory', '');
    await p.fill('#refQuery', 'Бобры');
    assert.equal(await p.locator('.refName h2').innerText(), 'Beavers');
    assert.doesNotMatch(await p.locator('#refCard').innerText(), /Stored wealth per unit/);
    assert.equal(await p.locator('.refWealth img').getAttribute('alt'), 'Stored wealth per unit');
    assert.equal(await p.locator('.refWealth').innerText(), '0.038');
    await p.locator('.refWealth img').evaluate((img) => img.decode());
    assert.deepEqual(await p.locator('#refCard .refLink b').allTextContents(), ['×2', '×3']);
    await p.click('#refCard [data-go="building"][data-id="130"]');
    assert.deepEqual(
      await p
        .locator('.refCompare tr')
        .filter({ hasText: 'Base efficiency' })
        .locator('td')
        .allTextContents(),
      ['80%', '150%', '200%', '300%'],
    );
    await p.click('#refCard [data-go="resource"][data-id="29"]');
    assert.equal(
      await p.locator('#refCard [data-id="158"][data-go="resource"] b').textContent(),
      '×3',
    );
    await p.click('[data-tab="building"]');
    await p.fill('#refQuery', 'Большой дом');
    await p.click('[data-tier="12"]');
    assert.equal(await p.locator('.refCompare button').count(), 4);
    assert.equal(await p.locator('#refCard [data-go="tech"][data-id="74"]').count(), 1);
    await p.click('#refCard [data-go="resource"][data-id="9"]');
    assert.equal(await p.locator('.refName h2').innerText(), 'Planks');
    await p.click('#refBack');
    assert.equal(await p.locator('[data-tier="12"]').getAttribute('aria-pressed'), 'true');
    await p.click('[data-tab="resource"]');
    await p.fill('#refQuery', 'Iron');
    assert.equal(await p.locator('.refName h2').innerText(), 'Iron');
    await p.click('#refCard [data-go="resource"][data-id="3"]');
    assert.equal(await p.locator('.refName h2').innerText(), 'Saws');
    await p.click('[data-tab="policy"]');
    await p.fill('#refQuery', 'Coinage');
    const scores = p.locator('#refCard .policyEffect b');
    assert.deepEqual(await scores.allTextContents(), [
      '+10%',
      '-10%',
      '+5',
      '-10%',
      '-30%',
      '-30%',
      '+1',
    ]);
    assert.equal(await p.locator('#refCard details, #refCard summary').count(), 0);
    await p.fill('#refQuery', 'Regional Administration');
    await p.click('#refCard [data-go="effect"][data-id="74"] span');
    assert.equal(await activeTab.innerText(), 'Effects');
    assert.equal(await p.locator('#refQuery').inputValue(), 'Expansion Points');
    assert.equal(await p.locator('#refEffect').inputValue(), 'Expansion Points');
    await p.selectOption('#refCategory', 'tech');
    assert.equal(await p.locator('#refList .refRow').count(), 8);
    assert(
      (await p.locator('#refList small').allTextContents()).every((s) =>
        /Expansion Points \+[12]/.test(s),
      ),
    );
    await p.click('#refCard [data-go="effect"]');
    assert.equal(await p.locator('#refCategory').inputValue(), '');
    await p.selectOption('#refEffect', "Oligarchy's support");
    assert.equal(await p.locator('#refQuery').inputValue(), "Oligarchy's support");
    await p.click('#refLang');
    assert.equal(await p.locator('#refQuery').inputValue(), 'Поддержка олигархии');
    await p.click('#refLang');
    await p.click('[data-tab="policy"]');
    assert(await p.locator('#refEffect').isHidden());
    await p.fill('#refQuery', 'Code of laws');
    assert.equal(await scores.innerText(), '-6%');
    await p.click('#refCard [data-go="policy"][data-id="35"]');
    assert.equal(await p.locator('.refName h2').innerText(), 'Tribal council');
    await p.click('#refLang');
    await p.setViewportSize({ width: 320, height: 700 });
    await p.click('#refBack');
    await p.click('#refBack');
    await p.click('[data-tab="effect"]');
    await p.selectOption('#refEffect', 'Очки расширения');
    await p.locator('.refRow').first().click();
    await p.click('#refCard [data-go="effect"][data-id="74"]');
    assert(await p.locator('#refList').isVisible());
    assert.equal(await p.locator('#refQuery').inputValue(), 'Очки расширения');
    assert(await p.locator('#refShelf').evaluate((el) => el.scrollWidth <= el.clientWidth));
    await p.fill('#refQuery', 'health');
    assert.equal(await p.locator('#refEffect').inputValue(), '');
    await p.locator('.refRow').filter({ hasText: 'Доктор' }).first().click();
    assert.match(await p.locator('#refCard').innerText(), /здоровье/);
    assert(await p.locator('#refCard').evaluate((el) => el.scrollWidth <= el.clientWidth));
    await p.click('#refBack');
    await p.click('[data-tab="biome"]');
    assert(await p.locator('#refTabs').evaluate((el) => el.scrollWidth <= el.clientWidth));
    await p.fill('#refQuery', 'рис');
    await p.click('.biomeRow');
    assert.equal(await p.locator('.refName h2').innerText(), 'Муссонный');
    assert(await p.locator('#refCard').evaluate((el) => el.scrollWidth <= el.clientWidth));
    await p.click('#refCard [data-go="resource"][data-id="53"]');
    assert.equal(await p.locator('.refName h2').innerText(), 'Рис');
    assert.equal(await p.locator('.biomeTags button').count(), 1);
    await p.click('#refClose');
    await p.click('#reference');
    assert.equal(await activeTab.innerText(), 'Всё');
    await p.fill('#refQuery', 'Rice');
    await p.locator('.refRow').first().click();
    assert.equal(await p.locator('#refCard h2').innerText(), 'Рис');
    assert(await p.locator('#refCard').evaluate((el) => el.scrollWidth <= el.clientWidth));
    await p.click('#refBack');
    await p.fill('#refQuery', 'Cement');
    await p.locator('.refRow').first().click();
    assert.equal(await p.locator('.refWealth').innerText(), '0,096');
    assert(await p.locator('#refCard').evaluate((el) => el.scrollWidth <= el.clientWidth));
    await p.click('#refClose');
    await p.click('#needs');
    await p.fill('#population', '150');
    const check = (id) => p.locator('[data-plan="' + id + '"]').check();
    const units = (id) => p.locator('[data-quantity="' + id + '"]').textContent();
    await check(42);
    assert.equal(await units(42), '10');
    await check(32);
    assert.equal(await units(42), '5');
    assert.equal(await units(32), '8');
    await p.click('[data-need="2"]');
    await check(132);
    assert.equal(await units(132), '3');
    await p.click('[data-need="0"]');
    assert.equal(await units(42), '5');
    await p.click('#needsLang');
    assert.equal(await units(32), '8');
    await p.fill('#population', '300');
    assert.equal(await units(132), '5');
    await p.uncheck('[data-plan="32"]');
    assert.equal(await units(32), '');
    assert.equal(await units(42), '20');
    assert(await p.locator('#goodsShelf').evaluate((el) => el.scrollWidth <= el.clientWidth));
    await p.click('#clearPlan');
    assert(await p.locator('#clearPlan').isHidden());
    assert.equal(await units(42), '');
    await p.click('#needsClose');
    assert.equal(await p.locator('.node').count(), 198);
    assert.deepEqual(errors, []);
    await p.close();
  }
});

test('Tree links, policy effects and building previews on desktop and mobile', async (t) => {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined });
  t.after(() => browser.close());
  const { server, url } = await serve();
  t.after(() => server.close());
  for (const address of [url, new URL('../dist/Ymir-Tech-Tree.html', import.meta.url).href]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(6000);
    await page.goto(address);
    const find = async (name) => {
      await page.fill('#q', name);
      await page.keyboard.press('Enter');
    };
    const checkTarget = async (selector, kind, name) => {
      await page.click(selector);
      await page.waitForSelector('#library[open] #refCard h2');
      assert.equal(await page.locator('#refCard h2').innerText(), name);
      assert.equal(
        await page.locator('#refTabs [aria-pressed=true]').getAttribute('data-tab'),
        kind,
      );
      assert.equal(await page.locator('#refList [aria-pressed=true]').count(), 1);
      assert.equal(await page.locator('#refQuery').inputValue(), '');
    };
    await find('Academia');
    const academy = '[data-unlock="bd-209"]';
    assert.deepEqual(await page.locator(academy + ' .buildingCost').allTextContents(), [
      'Base upkeep 20',
      'Administration cost 10',
    ]);
    await page.click(academy + ' .entryToggle');
    const stats = page.locator(academy + ' .entryPreview .refCompare');
    await stats.waitFor();
    assert.equal(await stats.locator('.buildingStatIcon').count(), 2);
    for (const icon of await stats.locator('.buildingStatIcon').all())
      await icon.evaluate((img) => img.decode());
    assert.equal(await stats.locator('.workerPortrait').getAttribute('title'), 'Philosophers');
    assert.match(await stats.innerText(), /Base upkeep\s+20\s+Administration cost\s+10/);
    for (const img of await stats.locator('.buildingCostIcon').all())
      await img.evaluate((el) => el.decode());
    await find('Guards');
    const tower = '[data-unlock="bd-103"]';
    await page.click(tower + ' .entryToggle');
    const combat = page.locator(tower + ' .entryPreview .refCompare');
    await combat.waitFor();
    assert.equal(await combat.locator('.statArt').count(), 9);
    assert.match(await combat.innerText(), /Range\s+28/);
    await checkTarget(tower + ' .entryLink', 'building', 'Heavy tower');
    assert.match(await page.locator('#refCard .refCompare').innerText(), /Strength\s+102/);
    await page.click('#refClose');
    await find('Pottery');
    await checkTarget('.projectItems .supply[data-id="8"] img', 'resource', 'Wood');
    await page.fill('#refQuery', 'Iron');
    await page.click('#refClose');
    await checkTarget('[data-unlock="res-18"] .entryLink span', 'resource', 'Clay');
    await page.click('#refClose');
    await find('Code of laws');
    const policy = '[data-unlock="civ-36"]';
    await page.click(policy + ' .entryToggle');
    assert.equal(await page.locator(policy + ' .policyEffect b').innerText(), '-6%');
    assert.equal(await page.locator(policy + ' details').count(), 0);
    await page.click(policy + ' .policyEffect b');
    assert.equal(await page.locator('#refQuery').inputValue(), 'population conflict');
    await page.click('#refClose');
    await checkTarget(policy + ' [data-go="policy"][data-id="35"]', 'policy', 'Tribal council');
    await page.click('#refClose');
    assert(await page.locator(policy + ' .policyEffect').isVisible());
    await page.click(policy + ' .entryToggle');
    assert(await page.locator(policy + ' .entryPreview').isHidden());
    await checkTarget(policy + ' .entryLink', 'policy', 'Code of Laws');
    await page.click('#refClose');
    await find('Irrigation');
    await page.click('#outputs .effect');
    assert.equal(await page.locator('#refQuery').inputValue(), 'Fields efficiency +0.1');
    assert.equal(await page.locator('#refList .refRow').count(), 2);
    await page.click('#refClose');
    await find('Coke');
    assert.match(await page.locator('.projectItems [data-id="59"]').innerText(), /60/);
    assert.match(
      await page.locator('[data-unlock="res-59"]').innerText(),
      /required for this research/,
    );
    await checkTarget('.projectItems [data-id="59"]', 'resource', 'Coal');
    assert.equal(await page.locator('.refWealth').innerText(), '0.0056');
    assert.match(await page.locator('#refCard').innerText(), /Production technology/i);
    await page.click('#refClose');
    await find('Arch building');
    const house = '[data-unlock="bd-12"]';
    await page.click(house + ' .entryToggle');
    assert.match(await page.locator(house + ' .entryPreview').innerText(), /Life quality/);
    await checkTarget(house + ' .buildingArt', 'building', 'Large house');
    assert.equal(
      await page.locator('#refCard [data-tier="12"]').getAttribute('aria-pressed'),
      'true',
    );
    await page.click('#refCard [data-go="resource"][data-id="9"]');
    await page.click('#refBack');
    assert.equal(
      await page.locator('#refCard [data-tier="12"]').getAttribute('aria-pressed'),
      'true',
    );
    await page.click('#refClose');
    assert.equal(await page.locator('#details h2').innerText(), 'Arch building');
    await page.click('#lang');
    await page.setViewportSize({ width: 320, height: 700 });
    await page.click(house + ' .entryToggle');
    assert(await page.locator('#side').evaluate((el) => el.scrollWidth <= el.clientWidth));
    await checkTarget(house + ' .material .supply[data-id="9"]', 'resource', resources[9].ru);
    await page.click('#refBack');
    assert(await page.locator('#refList [aria-pressed=true]').isVisible());
    await page.click('#refClose');
    await checkTarget(house + ' .tier', 'building', buildings[12].ru);
    await page.click('#refClose');
    await checkTarget(
      house + ' .materialResearch [data-go="resource"]',
      'resource',
      resources[4].ru,
    );
    await page.click('#refClose');
    await find('Стража');
    await page.click(tower + ' .entryToggle');
    await combat.waitFor();
    assert.match(await combat.innerText(), /Дальность\s+28/);
    assert(await page.locator('#side').evaluate((el) => el.scrollWidth <= el.clientWidth));
    assert.deepEqual(errors, []);
    await page.close();
  }
});
