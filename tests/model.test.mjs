import test from 'node:test';
import assert from 'node:assert/strict';
import { data, by } from '../src/catalog.js';
import { compileTree } from '../src/tree/model.js';

test('The earliest alternative is enough', () => {
  assert.equal(by[154].age, 0);
  assert.equal(by[91].age, 2);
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
