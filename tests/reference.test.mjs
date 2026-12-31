import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serve } from '../scripts/serve.mjs';
import { by } from '../src/catalog.js';
import {
  buildings,
  resources,
  policies,
  workers,
  categories,
  effects,
  uses,
  search,
  families,
} from '../src/reference-model.js';

test('Stored wealth is present for each resource and retains fractional precision', () => {
  assert(Object.values(resources).every((r) => Number.isFinite(r.wealth) && r.wealth >= 0));
  assert.equal(resources[65].wealth, 0.11390625);
  assert.equal(resources[8].wealth, 0.01);
});

test('Reference links resolve without changing the tree', () => {
  for (const group of [buildings, resources, policies])
    for (const r of Object.values(group)) {
      assert(r.en && r.ru && categories[r.kind][r.category], r.en);
      for (const id of r.need) assert(by[id], r.en);
    }
  for (const b of Object.values(buildings)) {
    if (b.staff) assert(workers[b.staff[0]], b.en);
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
    await p.fill('#refQuery', 'Merchant');
    assert.deepEqual(
      await p
        .locator('.refCompare tr')
        .filter({ hasText: 'Distribution limit' })
        .locator('td')
        .allTextContents(),
      ['8', '15', '20'],
    );
    await p.click('[data-tab="resource"]');
    await p.fill('#refQuery', 'Бобры');
    assert.equal(await p.locator('.refName h2').innerText(), 'Beavers');
    assert.match(await p.locator('#refCard').innerText(), /Stored wealth per unit/);
    assert.equal(await p.locator('#refCard .refLine strong').innerText(), '0.0375');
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
    await p.fill('#refQuery', 'Code of laws');
    assert.equal(await p.locator('#refCard summary b').innerText(), '-6%');
    await p.click('#refCard summary');
    await p.click('#refCard [data-go="policy"][data-id="35"]');
    assert.equal(await p.locator('.refName h2').innerText(), 'Tribal council');
    await p.click('#refLang');
    await p.setViewportSize({ width: 320, height: 700 });
    await p.click('#refBack');
    await p.click('#refBack');
    await p.click('[data-tab="effect"]');
    await p.fill('#refQuery', 'health');
    await p.locator('.refRow').filter({ hasText: 'Доктор' }).first().click();
    assert.match(await p.locator('#refCard').innerText(), /здоровье/);
    assert(await p.locator('#refCard').evaluate((el) => el.scrollWidth <= el.clientWidth));
    await p.click('#refBack');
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
