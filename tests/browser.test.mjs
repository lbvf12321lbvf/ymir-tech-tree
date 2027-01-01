import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { serve } from '../scripts/serve.mjs';
import { nodes, data } from '../src/catalog.js';

test('Site and standalone file', async (t) => {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined });
  t.after(() => browser.close());
  const { server, url } = await serve();
  t.after(() => server.close());
  for (const address of [url, new URL('../dist/Ymir-Tech-Tree.html', import.meta.url).href]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, hasTouch: true });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    page.on('request', (r) => {
      if (/^https?:/.test(r.url()) && !r.url().startsWith(url)) errors.push(r.url());
    });
    page.setDefaultTimeout(5000);
    await page.goto(address);
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    const links = page.locator('footer nav a');
    assert.deepEqual(await links.evaluateAll((anchors) => anchors.map((a) => a.href)), [
      'https://github.com/lbvf12321lbvf/ymir-tech-tree',
      'https://discord.gg/cwJD5Ds',
      'https://ymir-online.com/',
      'https://store.steampowered.com/app/378360/Ymir/',
    ]);
    assert(
      await links.evaluateAll(async (anchors) => {
        for (const a of anchors) {
          if (
            !a.getAttribute('aria-label') ||
            a.target !== '_blank' ||
            !a.relList.contains('noopener')
          )
            return false;
          const img = a.querySelector('img');
          if (img) await img.decode();
          else if (!a.querySelector('svg')?.getBBox().width) return false;
        }
        return true;
      }),
    );
    const release = page.locator('footer small');
    assert((await release.innerText()).includes('Ymir ' + data.settings.version + ' · Updated'));
    assert.equal(
      await page.locator('#releaseDate').getAttribute('datetime'),
      data.settings.updated,
    );
    for (const width of [320, 390, 486, 621, 851, 941, 1161, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert(
        await page.locator('footer').evaluate((f) => {
          const mini = f.querySelector('canvas').getBoundingClientRect();
          const stamp = f.querySelector('small').getBoundingClientRect();
          return (
            f.scrollWidth <= f.clientWidth &&
            stamp.height > 0 &&
            (stamp.right <= mini.left || stamp.top >= mini.bottom) &&
            mini.width > 0 &&
            [...f.querySelectorAll('a')].every((link) => {
              const r = link.getBoundingClientRect();
              return (
                r.width >= 32 && r.height >= 32 && (r.right <= mini.left || r.top >= mini.bottom)
              );
            })
          );
        }),
        'footer width ' + width,
      );
    }
    assert.equal(await page.locator('.node').count(), nodes.length);
    const pairs = nodes.flatMap((n) => n.pre.map((id) => id + '-' + n.id)).sort();
    assert.deepEqual(
      await page.locator('#normal [data-pair]').evaluateAll((es) =>
        es
          .filter((el) => el.querySelector('[marker-end]'))
          .map((e) => e.dataset.pair)
          .sort(),
      ),
      pairs,
    );
    // Crossing an arrow must not dim other links or paint a hover overlay.
    await page
      .locator('#edges .hit')
      .first()
      .dispatchEvent('pointermove', { pointerType: 'mouse' });
    assert.equal(await page.locator('#lit > *').count(), 0);
    assert.equal(await page.locator('#normal g[opacity]').count(), 0);
    const category = page.locator('#cat');
    const checkCategory = async () => {
      assert.equal(await category.inputValue(), '5');
      assert.equal(await page.locator('.node[data-id="108"]:not(.dim)').count(), 1);
      assert.equal(await page.locator('.node[data-id="74"].dim').count(), 1);
    };
    await category.selectOption('5');
    await page.click('.node[data-id="21"]');
    await checkCategory();
    assert.equal(await page.locator('.node.before[data-id="2"]').count(), 1);
    assert((await page.locator('#lit > *').count()) > 0);
    assert((await page.locator('#eras span:visible').count()) > 0);
    assert(await page.locator('#direct').isVisible());
    await page.click('#direct');
    assert.equal(await page.locator('#direct').getAttribute('aria-pressed'), 'true');
    await page.click('#back');
    await page.click('#chain');
    await page.keyboard.press('Escape');
    await checkCategory();
    await page.click('#details [data-target="2"]');
    await checkCategory();
    await page.click('#close');
    await checkCategory();
    await page.fill('#q', 'Diagnosis');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#details h2').innerText(), 'Diagnosis');
    await checkCategory();
    await page.click('#lang');
    assert((await release.innerText()).includes('Обновлено'));
    assert.equal(
      await page.locator('#releaseDate').innerText(),
      data.settings.updated.split('-').reverse().join('.'),
    );
    await checkCategory();
    await page.click('#lang');
    await page.click('#close');
    await checkCategory();
    await page.click('#reference');
    await page.fill('#refQuery', 'Large house');
    await page.click('#refCard [data-tier="12"]');
    await page.click('#refCard [data-go="tech"][data-id="74"]');
    assert.equal(await category.inputValue(), '5');
    assert.equal(await page.locator('.node.chosen[data-id="74"]').count(), 1);
    await page.click('#close');
    await checkCategory();
    await page.click('#fit');
    await page.click('#home');
    assert.equal(await category.inputValue(), '-1');
    const position = () =>
      page.locator('#world').evaluate(async (world) => {
        await new Promise(requestAnimationFrame);
        const { m41, m42 } = new DOMMatrix(world.style.transform);
        return [m41, m42];
      });
    const start = await position();
    const motion = await page.locator('#world').evaluate(async (world) => {
      const node = world.querySelector('.node');
      const before = node.style.width;
      const frame = () => new Promise(requestAnimationFrame);
      const start = new DOMMatrix(world.style.transform);
      const rect = world.parentElement.getBoundingClientRect();
      for (let i = 0; i < 4; i++) {
        world.parentElement.dispatchEvent(
          new WheelEvent('wheel', {
            ctrlKey: true,
            deltaY: 8,
            clientX: rect.left + 510,
            clientY: rect.top + 300,
            cancelable: true,
          }),
        );
        await frame();
      }
      const now = new DOMMatrix(world.style.transform);
      return {
        before,
        during: node.style.width,
        scale: now.a,
        dx: now.m41 - (510 + (start.m41 - 510) * now.a),
        dy: now.m42 - (300 + (start.m42 - 300) * now.a),
      };
    });
    assert.equal(motion.before, motion.during);
    assert(Math.abs(motion.scale - Math.exp(-0.32)) < 0.00001);
    assert(Math.abs(motion.dx) <= 1 && Math.abs(motion.dy) <= 1);
    await page.waitForFunction(
      () => new DOMMatrix(document.querySelector('#world').style.transform).a === 1,
    );
    assert.notEqual(
      await page
        .locator('.node')
        .first()
        .evaluate((el) => el.style.width),
      motion.before,
    );
    await page.click('#home');
    const bounds = await page.locator('#view').boundingBox();
    const drag = async (dx, dy) => {
      const [x, y] = await position();
      const cx = bounds.x + bounds.width / 2;
      const cy = bounds.y + bounds.height / 2;
      await page.mouse.move(cx - dx / 2, cy - dy / 2);
      await page.mouse.down();
      await page.mouse.move(cx + dx / 2, cy + dy / 2, { steps: 4 });
      await page.mouse.up();
      assert.deepEqual(await position(), [x + dx, y + dy]);
    };
    await drag(410, 210);
    await page.click('#fit');
    const fitted = await position();
    assert.deepEqual(
      await page.locator('#eras span:visible').allTextContents(),
      data.settings.ages.en,
    );
    for (const direction of [1, -1]) {
      for (let i = 0; i < 3; i++) await drag(direction * 600, direction * 320);
      await page.click('#fit');
      assert.deepEqual(await position(), fitted);
    }
    await drag(0, -360);
    await drag(0, 360);
    await page.keyboard.press('ArrowDown');
    assert.deepEqual(await position(), [fitted[0], fitted[1] - 80]);
    await page.keyboard.press('ArrowUp');
    assert.deepEqual(await position(), fitted);
    await page.mouse.move(515, 415);
    await page.mouse.wheel(0, 26);
    await page.waitForFunction(
      (y) => new DOMMatrix(document.querySelector('#world').style.transform).m42 === y,
      fitted[1] - 26,
    );
    await page.click('#fit');
    const client = await page.context().newCDPSession(page);
    const touch = (type, y, count) =>
      client.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: Array.from({ length: count }, (_, id) => ({ x: 510 + id * 95, y, id })),
      });
    for (const count of [1, 2]) {
      await touch('touchStart', 310, count);
      for (let y = 340; y <= 550; y += 30) await touch('touchMove', y, count);
      await touch('touchEnd', 0, 0);
      assert.deepEqual(await position(), [fitted[0], fitted[1] + 240]);
      await page.click('#fit');
    }
    await client.detach();
    await page.click('#home');
    assert.deepEqual(await position(), start);
    await page.fill('#q', 'Flying shuttle loom');
    await page.keyboard.press('Enter');
    assert.match(await page.locator('#outputs').innerText(), /arm’s length/);
    await page.click('#close');
    await page.fill('#q', 'Diagnosis');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#details h2').textContent(), 'Diagnosis');
    await page.click('#lang');
    assert.equal(await page.locator('.projectTeam strong').textContent(), 'Врачи ×5');
    await page.locator('.usage').scrollIntoViewIfNeeded();
    assert.equal(await page.locator('.usage h3').textContent(), 'Применение');
    if (process.env.SCREENSHOTS) {
      await mkdir('test-results', { recursive: true });
      await page.locator('#side').screenshot({ path: 'test-results/diagnosis.png' });
    }
    await page.click('#close');
    await page.click('#lang');
    if (address === url) {
      for (const lang of ['en', 'ru']) {
        if (lang === 'ru') await page.click('#lang');
        const checked = await page.evaluate(async () => {
          const { nodes } = await import('./src/catalog.js');
          const { renderDetails } = await import('./src/tree/details.js');
          const side = document.getElementById('side');
          const paths = new Set();
          for (const t of nodes) {
            renderDetails(t.id, side, () => {});
            const el = side.querySelector('.usage');
            if (
              !el?.querySelector('p').textContent.trim() ||
              el.querySelector('a') ||
              el !== side.querySelector('#details').lastElementChild
            )
              throw Error('Use ' + t.key);
            if (
              Number(side.querySelector('.knowledgeSpace b').textContent.replace(/[^0-9]/g, '')) !==
                t.knowledgeSpace ||
              side.querySelectorAll('[data-unlock]').length !== t.gives.length ||
              side.querySelector('.projectCost input')
            )
              throw Error('Details ' + t.key);
            for (const img of side.querySelectorAll('img')) paths.add(img.src);
          }
          await Promise.all(
            [...paths].map(async (path) => {
              const img = new Image();
              img.src = path;
              await img.decode();
            }),
          );
          return nodes.length;
        });
        assert.equal(checked, nodes.length);
      }
      await page.click('#lang');
    }
    await page.click('#needs');
    await page.waitForSelector('.good');
    assert.equal(await page.locator('.good').count(), 45);
    await page.click('[data-sort="quality"]');
    assert.equal(await page.locator('.good').first().getAttribute('data-good'), '117');
    await page.fill('#goodsSearch', 'Пирожные');
    assert.equal(await page.locator('.good').count(), 1);
    await page.click('[data-need="2"]');
    assert.deepEqual(
      await page.locator('.good').evaluateAll((els) => els.map((el) => el.dataset.good).sort()),
      ['132', '167'],
    );
    await page.click('[data-need="3"]');
    await page.click('[data-good="168"]');
    assert.equal(await page.locator('.goodsTitle h2').innerText(), 'Cakes');
    assert.equal(await page.locator('[data-rations]').innerText(), '30');
    assert.equal(await page.locator('[data-quality]').innerText(), '2');
    assert.equal(await page.locator('#goodsCard li').count(), 5);
    assert.equal(await page.locator('.producers span').count(), 2);
    assert.equal(await page.locator('#quantity, #served').count(), 0);
    await page.click('#needsLang');
    assert.equal(await page.locator('.goodsTitle h2').innerText(), 'Пирожные');
    await page.click('#needsLang');
    await page.click('#goodsCard [data-tech="130"]');
    assert.equal(await page.locator('#details h2').innerText(), 'Bread leavening');
    await page.click('#close');
    await page.click('#warriors');
    assert.equal(await page.locator('.portrait').count(), data.fighters.length);
    await page.click('[data-unit="14"].portrait');
    await page.click('#compareStart');
    await page.click('[data-unit="16"].portrait');
    const odds = page.locator('[data-duel="win"] td');
    const counts = page.locator('.battleCount');
    assert.deepEqual(await odds.allTextContents(), ['32.4%', '50.6%']);
    await counts.first().fill('4');
    assert.deepEqual(await odds.allTextContents(), ['99.7%', '0.2%']);
    await counts.last().fill('2');
    assert.deepEqual(await odds.allTextContents(), ['92.8%', '6%']);
    const totals = (key) => page.locator('tr[data-cost="' + key + '"] td').allTextContents();
    assert.deepEqual(await totals('hire'), ['150.6', '145.3']);
    assert.deepEqual(await totals('army'), ['2.8', '6.2']);
    assert.deepEqual(await totals('militia'), ['1.6', '5.6']);
    await page.click('#compareSwap');
    assert.equal(await counts.first().inputValue(), '2');
    assert.equal(await counts.last().inputValue(), '4');
    assert.deepEqual(await odds.allTextContents(), ['6%', '92.8%']);
    await page.click('[data-compare-view="duel"]');
    const lossCells = page.locator('[data-duel="losses"] td');
    const before = await lossCells.allTextContents();
    assert.equal(before.length, 2);
    await counts.first().fill('7');
    assert.notDeepEqual(await lossCells.allTextContents(), before);
    await counts.first().fill('2');
    await page.click('#compareSwap');
    assert.deepEqual(await page.locator('[data-duel="half"] td').allTextContents(), ['2', '1']);
    assert.deepEqual(await page.locator('[data-duel="likely"] td').allTextContents(), ['3', '2']);
    await page.click('#compareSwap');
    await page.click('[data-compare-view="stats"]');
    assert.deepEqual(await odds.allTextContents(), ['6%', '92.8%']);
    await counts.first().fill('0');
    assert.equal(await odds.count(), 0);
    await counts.first().fill('1');
    await counts.last().fill('1');
    assert.deepEqual(await odds.allTextContents(), ['50.6%', '32.4%']);
    await page.click('#compareSwap');
    await page.click('[data-unit="11"].portrait');
    assert.equal(await page.locator('#duelRange').count(), 0);
    assert.equal(await page.locator('#heightGap').count(), 1);
    assert.equal(await page.locator('#movementCost').getAttribute('placeholder'), '20');
    await page.fill('#movementCost', '40');
    await page.click('[data-compare-view="duel"]');
    assert.equal(await page.locator('[data-compare-view="duel"]').innerText(), 'Battle');
    assert.deepEqual(await page.locator('[data-duel="turns"] td').allTextContents(), ['—', '35']);
    const slow = await odds.allTextContents();
    await page.fill('#movementCost', '');
    assert.deepEqual(await page.locator('[data-duel="turns"] td').allTextContents(), ['—', '18']);
    const flat = await odds.allTextContents();
    assert.notDeepEqual(slow, flat);
    await page.fill('#heightGap', '');
    assert.equal(await odds.count(), 0);
    await page.fill('#heightGap', '-12');
    assert.deepEqual(await page.locator('[data-duel="elevation"] td').allTextContents(), [
      '—',
      '+2 / +2.4',
    ]);
    assert.notDeepEqual(await odds.allTextContents(), flat);
    const elevated = await odds.allTextContents();
    await page.click('#compareSwap');
    assert.deepEqual(await odds.allTextContents(), elevated.reverse());
    assert.equal(await page.locator('#heightGap').inputValue(), '12');
    await page.click('#compareSwap');
    await page.click('#unitLang');
    assert.equal(await page.locator('#heightGap').inputValue(), '-12');
    await page.fill('#heightGap', '0');
    assert.match(await page.locator('.duelResult').innerText(), /Копьесвин/);
    await page.setViewportSize({ width: 320, height: 700 });
    assert(await page.locator('#unitCard').evaluate((el) => el.scrollWidth <= el.clientWidth));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.click('#unitLang');
    await page.click('[data-unit="16"].portrait');
    assert.equal(await page.locator('#heightGap, #movementCost').count(), 0);
    await page.click('[data-compare-view="gear"]');
    assert.deepEqual(await page.locator('tr[data-cost="hire"] td').allTextContents(), [
      '37.65',
      '72.65',
    ]);
    await page.click('#unitLang');
    await page.fill('[data-price="97"]', '0');
    assert.deepEqual(await totals('hire'), ['36,65', '71,65']);
    await page.fill('[data-price="97"]', '');
    assert.deepEqual(await totals('hire'), ['37,65', '72,65']);
    for (const id of [97, 110, 103, 114]) await page.fill('[data-price="' + id + '"]', '1,5');
    await page.fill('[data-price="78"]', '8.25');
    await page.click('#compareSwap');
    assert.deepEqual(await page.locator('tr[data-cost="hire"] td').allTextContents(), [
      '42,25',
      '10',
    ]);
    await counts.first().fill('2');
    await counts.last().fill('3');
    assert.deepEqual(await totals('hire'), ['84,5', '30']);
    assert.deepEqual(await page.locator('[data-gear="97"] td').allTextContents(), ['×2', '×3']);
    assert.deepEqual(await page.locator('[data-total="population"] td').allTextContents(), [
      '2',
      '3',
    ]);
    await page.fill('[data-price="78"]', '9');
    assert.deepEqual(await totals('hire'), ['86', '30']);
    await page.click('[data-compare-view="stats"]');
    assert.deepEqual(await totals('hire'), ['86', '30']);
    await page.click('#compareSwap');
    await page.click('[data-class="7"]');
    assert.equal(await page.locator('.portrait').count(), 8);
    await page.fill('#unitSearch', 'крокодил');
    await page.click('[data-unit="89"].portrait');
    assert.deepEqual(await odds.allTextContents(), ['99,4%', '0,6%']);
    assert.deepEqual(await totals('hire'), ['30', '—']);
    await page.fill('#unitSearch', '');
    await page.click('#compareSwap');
    await page.click('[data-unit="17"].portrait');
    assert.equal(await page.locator('[data-compare-view="gear"]').count(), 0);
    assert.equal(await page.locator('tr[data-cost]').count(), 0);
    assert.equal(await odds.count(), 2);
    await page.click('[data-class="0"]');
    await page.click('[data-unit="62"].portrait');
    await page.click('[data-compare-view="gear"]');
    assert.deepEqual(await page.locator('[data-gear="109"] td').allTextContents(), ['—', '×12']);
    await counts.last().fill('5');
    assert.deepEqual(await page.locator('[data-gear="109"] td').allTextContents(), ['—', '×20']);
    assert.deepEqual(await page.locator('[data-total="population"] td').allTextContents(), [
      '—',
      '20',
    ]);
    await page.setViewportSize({ width: 360, height: 820 });
    await page.click('[data-gear="109"] [data-target="164"]');
    assert.equal(await page.locator('#details h2').textContent(), 'Латные доспехи');
    await page.locator('.usage').scrollIntoViewIfNeeded();
    await page.click('#fit');
    assert.deepEqual(
      await page.locator('#eras span:visible').allTextContents(),
      data.settings.shortAges.ru,
    );
    assert(await page.locator('#side').evaluate((el) => el.scrollWidth <= el.clientWidth));
    await page.click('#needs');
    await page.click('[data-need="2"]');
    await page.click('[data-good="132"]');
    assert.equal(await page.locator('[data-rations]').innerText(), '60');
    assert(await page.locator('#goodsCard').evaluate((el) => el.scrollWidth <= el.clientWidth));
    await page.click('#needsBack');
    await page.click('#needsClose');
    assert.deepEqual(errors, []);
    await page.close();
  }
});

test('Portrait recovers after an interrupted request', async (t) => {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined });
  t.after(() => browser.close());
  const { server, url } = await serve();
  t.after(() => server.close());
  const page = await browser.newPage();
  let attempts = 0;
  const fighter = data.fighters.find((unit) => unit.id === 37);
  await page.route(url + fighter.img, (route) => {
    attempts++;
    return attempts === 1 ? route.abort('connectionclosed') : route.continue();
  });
  await page.goto(url);
  await page.click('#warriors');
  await page.locator('.portrait[data-unit="37"]').scrollIntoViewIfNeeded();
  await page.waitForFunction(
    () => document.querySelector('.portrait[data-unit="37"] img')?.naturalWidth > 0,
    null,
    { timeout: 5000 },
  );
  assert.equal(attempts, 2);
});

test('Preload likely artwork and fetch the roster a screen at a time', async (t) => {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined });
  t.after(() => browser.close());
  const { server, url } = await serve();
  t.after(() => server.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(6000);
  const requested = new Set();
  page.on('request', (r) => requested.add(r.url()));
  await page.goto(url);
  await page.waitForFunction(() =>
    performance.getEntriesByType('resource').some((r) => r.name.includes('stats/price.')),
  );
  const portraits = () => data.fighters.filter((u) => requested.has(url + u.img)).length;
  assert.equal(portraits(), 0);
  await page.hover('#warriors');
  await page.waitForFunction(() =>
    performance.getEntriesByType('resource').some((r) => r.name.includes('assets/warriors/')),
  );
  assert(portraits() >= 1 && portraits() <= 6);
  await page.click('#warriors');
  await page.waitForFunction(() => document.querySelector('.portrait img')?.naturalWidth > 0);
  assert(portraits() < data.fighters.length);
  const grid = page.locator('#unitGrid');
  const count = await grid.evaluate((el) => Math.ceil(el.scrollHeight / el.clientHeight));
  for (let i = 0; i <= count; i++) {
    await grid.evaluate((el, i) => (el.scrollTop = i * el.clientHeight), i);
    await page.waitForFunction(() => {
      const { top, bottom } = document.querySelector('#unitGrid').getBoundingClientRect();
      return Array.from(document.querySelectorAll('.portrait img')).every((img) => {
        const r = img.getBoundingClientRect();
        return r.bottom <= top || r.top >= bottom || img.naturalWidth > 0;
      });
    });
  }
  assert.equal(portraits(), data.fighters.length);
  assert.equal(await page.locator('.portrait img[data-src]').count(), 0);
  await page.click('#unitClose');
  assert(!requested.has(url + 'data/consumption.json'));
  await page.hover('#needs');
  await page.waitForFunction(() =>
    performance.getEntriesByType('resource').some((r) => r.name.endsWith('data/consumption.json')),
  );
  await page.click('#needs');
  await page.waitForSelector('.good');
  assert((await page.locator('.good img[data-src]').count()) > 0);
  for (const row of await page.locator('.good').all()) {
    await row.click();
    await page
      .locator('#goodsCard img')
      .evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())));
  }
  assert.equal(await page.locator('.good img[data-src]').count(), 0);
});
