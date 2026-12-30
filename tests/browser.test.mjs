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
    await page.click('.node[data-id="21"]');
    assert((await page.locator('#eras span:visible').count()) > 0);
    assert(await page.locator('#direct').isVisible());
    await page.click('#direct');
    assert.equal(await page.locator('#direct').getAttribute('aria-pressed'), 'true');
    await page.click('#back');
    await page.click('#chain');
    await page.keyboard.press('Escape');
    await page.click('#close');
    await page.click('#fit');
    await page.click('#home');
    const position = () =>
      page.locator('#world').evaluate((world) => {
        const { m41, m42 } = new DOMMatrix(world.style.transform);
        return [m41, m42];
      });
    const start = await position();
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
    await page.click('#warriors');
    assert.equal(await page.locator('.portrait').count(), data.fighters.length);
    await page.click('[data-unit="14"].portrait');
    await page.click('#compareStart');
    await page.click('[data-unit="16"].portrait');
    await page.click('[data-compare-view="gear"]');
    assert.deepEqual(await page.locator('tr[data-cost="hire"] td').allTextContents(), [
      '4 + gear',
      '28 + gear',
    ]);
    await page.click('#unitLang');
    for (const id of [97, 110, 103, 114]) await page.fill('[data-price="' + id + '"]', '1,5');
    await page.fill('[data-price="78"]', '8.25');
    await page.click('#compareSwap');
    assert.deepEqual(await page.locator('tr[data-cost="hire"] td').allTextContents(), [
      '42,25',
      '10',
    ]);
    await page.click('[data-unit="62"].portrait');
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
  await page.waitForFunction(
    () => document.querySelector('.portrait[data-unit="37"] img')?.naturalWidth > 0,
    null,
    { timeout: 5000 },
  );
  assert.equal(attempts, 2);
});
