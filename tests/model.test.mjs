import test from 'node:test';
import assert from 'node:assert/strict';
import { data, by } from '../src/catalog.js';
import { compileTree } from '../src/tree/model.js';

test('The earliest alternative is enough', () => {
  assert.equal(by[154].age, 0);
  assert.equal(by[91].age, 2);
});
test('Council precedes the Scribe and Coinage precedes iron building upgrades', () => {
  assert.equal(by[15].age, 1); // Transaction tracking leads to Council.
  assert.equal(by[184].age, 1);
  assert.equal(by[189].age, 1); // Tributaries follows Council.
  assert.equal(by[198].age, 2); // The Treasury building needs shovels and planks.
  assert.equal(by[13].age, 2);
  assert.equal(by[38].researchAge, 1);
  assert.equal(by[38].age, 2); // Both Storage hauling buildings require planks.
});
test('The first usable building sets the map age without changing the research cost', () => {
  assert.equal(by[17].researchAge, 0);
  assert.equal(by[17].age, 2); // Magistrate requires shovels, planks and stoneblocks.
  assert.equal(by[182].researchAge, 0);
  assert.equal(by[182].age, 1); // Town Hall requires axes.
  assert.deepEqual(data.projects[182][0].items, [[18, 50]]);
  assert.equal(by[114].age, 2); // Axes alone are not enough for a tannery with planks.
  assert.equal(by[116].age, 2); // The first carpet maker needs shovels, later ones need saws.
  assert.equal(by[22].age, 1); // The only farm unlocked also requires Metallurgy.
});
test('A later joint unlock does not block an earlier independent use', () => {
  assert.equal(by[9].age, 0); // Tributes works before the bronze Tax collector.
  assert.equal(by[167].age, 0); // Fermentation unlocks crops before the Tavern.
  assert.equal(by[144].age, 1); // Spears are available before the iron Hunter.
  assert.equal(by[29].age, 1);
  assert.equal(by[153].age, 1);
  assert.equal(by[172].age, 1);
});
test('Research, available buildings and their tools have different constraints', () => {
  assert.equal(by[46].researchAge, 2); // Scribes require bronze.
  assert.deepEqual(data.projects[46][0].items, []);
  assert.equal(by[10].age, 0); // The first Large house does not need late tools.
  assert.equal(by[10].gives.filter((u) => u.type === 'bd').length, 4);
  assert.equal(by[131].age, 3); // A bakery can be built before the mill.
  assert.equal(by[95].age, 4);
  assert.equal(by[78].age, 4);
  assert.equal(by[111].age, 4);
  assert.equal(by[175].age, null);
});
test('Horseback riding keeps two independent projects', () => {
  assert.deepEqual(
    data.projects[29].map((v) => [v.difficulty, v.items.at(-1)]),
    [
      [80, [78, 8]],
      [85, [79, 8]],
    ],
  );
});
test('Circular research references are rejected', () => {
  const technologies = data.technologies.map((t) => (t.id === 2 ? { ...t, requires: [[1]] } : t));
  assert.throws(() => compileTree({ ...data, technologies }), /Circular prerequisite/);
});
