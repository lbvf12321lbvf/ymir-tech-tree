import test from 'node:test';
import assert from 'node:assert/strict';
import { army, data } from '../src/catalog.js';
import { battleOdds, duel, elevation, rangeOf, strike } from '../src/warriors/duel.js';

const close = (x, y) => assert(Math.abs(x - y) < 1e-10, x + ' != ' + y);

import prices from '../data/gear-prices.json' with { type: 'json' };

test('Every recruitable unit has a default price for each required item', () => {
  for (const u of data.fighters.filter((u) => u.cost)) {
    for (const [id] of u.gear) assert(Number.isFinite(prices[id]) && prices[id] > 0);
  }
  assert.deepEqual([prices[79], prices[97], prices[103]], [12, 1, 11]);
});

test('Ordinary melee accounts for reach and rounded mass difference', () => {
  const spear = army.get(14),
    horse = army.get(16);
  const { hit, pierce, wound, kill } = strike(spear, horse);
  close(hit, 0.9);
  close(pierce, 0.868125);
  close(wound, 0.7175);
  close(kill, 0.56059171875);
  close(strike(horse, spear).kill, 0.49284);
  const battle = duel(spear, horse);
  assert.deepEqual(battle.counts, [
    [2, 3],
    [1, 2],
  ]);
  close(battle.draw, 0.1705693815900307);
});

test('A ranged attack respects distance, ammunition and ballistic armor', () => {
  const bow = army.get(11),
    spear = army.get(14);
  assert.equal(strike(bow, spear, 21), null);
  assert.equal(strike(spear, bow, 1), null);
  assert.equal(rangeOf({ ...bow, stats: { ...bow.stats, ammo: 0 } }), 0);
  close(strike(bow, spear, 8).pierce, 0.52);
  close(strike(bow, spear, 8).kill, 0.0616512);
  const melee = duel(bow, spear, 0);
  const approach = duel(bow, spear, 8);
  assert.equal(approach.rounds.length, 7);
  const misses = approach.rounds.reduce((p, r) => p * (1 - r.shots[0].small[1] * 0.5), 1);
  close(approach.win[0], 1 - misses + misses * melee.win[0]);
  assert.equal(melee.rounds.length, 0);
  const flat = duel(bow, spear, 20);
  const high = duel(bow, spear, 20, 2);
  const low = duel(bow, spear, 20, -2);
  assert(high.win[0] > flat.win[0] && flat.win[0] > low.win[0]);
  assert(high.rounds[0].shots[0].hit > flat.rounds[0].shots[0].hit);
  assert(high.rounds[0].shots[0].wound > flat.rounds[0].shots[0].wound);
  const faster = { ...spear, stats: { ...spear.stats, move: 4 } };
  assert(duel(bow, faster, 20).rounds.length < flat.rounds.length);
  assert.equal(duel(bow, spear, 100).rounds[0].distance, 20);
  close(duel(bow, spear, 100).rounds[0].turn, 0);
  const limited = { ...bow, stats: { ...bow.stats, ammo: 2 } };
  assert.equal(duel(limited, spear, 20).rounds.length, 4);
  const cross = army.get(47);
  const both = duel(bow, cross, 20, 1);
  assert.equal(both.rounds[0].shots[1], null);
  assert(both.rounds.some((r) => r.shots.every(Boolean)));
  for (const { shots, distance } of both.rounds) {
    if (shots[1]) assert(distance <= cross.stats.range);
  }
  const reverse = duel(cross, bow, 20, -1);
  const result = battleOdds(both, 13, 9),
    swapped = battleOdds(reverse, 9, 13);
  close(result.losses[0].mean, swapped.losses[1].mean);
  close(result.win[0], swapped.win[1]);
});

test('Movement cost changes approach time, never the opening range or initial height', () => {
  const a = army.get(11),
    b = army.get(14);
  const cheap = duel(a, b, 20, 2),
    costly = duel(a, b, 40, 2);
  assert.equal(cheap.rounds.length, 18);
  assert.equal(costly.rounds.length, 35);
  close(costly.rounds[0].shots[0].kill, cheap.rounds[0].shots[0].kill);
  assert(costly.win[0] > cheap.win[0]);
  assert.equal(duel(a, b, 20, 20).rounds.length, cheap.rounds.length);
  assert.equal(duel(a, b, 0).rounds.length, 0);
  assert.deepEqual(duel(a, b).rounds, duel(a, b, 20).rounds);
});

test('Height follows closing distance and stays fixed when both units fire', () => {
  const long = army.get(11),
    short = army.get(47);
  const { rounds } = duel(long, short, 20, 12);
  const first = rounds.find((r) => r.shots[1]);
  assert.equal(rounds[0].height, 12);
  assert.equal(rounds[0].distance, 20);
  assert(first.turn > 0 && first.distance <= 16 && first.height < 12);
  close(first.height, (12 * first.distance) / 20);
  close(first.shots[1].kill, strike(short, long, first.distance, -first.height).kill);
  close(rounds[first.turn + 1].height, first.height);
  assert.deepEqual(
    duel(short, long, 20, -12).rounds.map((r) => -r.height),
    rounds.map((r) => r.height),
  );
});

test('Map heights are unrestricted. Only their effects are capped', () => {
  assert.deepEqual(elevation(2), { aim: 0.4, damage: 0.4 });
  assert.deepEqual(elevation(12), { aim: 2, damage: 2.4 });
  assert.deepEqual(elevation(57), { aim: 2, damage: 3 });
  assert.deepEqual(elevation(-57), { aim: -5, damage: -3 });
  const a = army.get(11),
    b = army.get(14);
  // At >80% range the distance modifier halves Bowpig's base aim (3).
  close(strike(a, b, 20).hit, (10 * 1.5 + 15 * (1.5 / 2) ** 2) / 100);
  close(strike(a, b, 16.01).hit, strike(a, b, 20).hit);
  assert(strike(a, b, 16).hit > strike(a, b, 20).hit);
  close(strike(a, b, 10).hit, 0.45);
  close(strike(a, b, 10.01).hit, 0.435);
  close(strike(a, b, 20, 0, true).hit, 0.05);
  close(strike(a, b, 10, 15).kill, strike(a, b, 10, 100).kill);
  close(strike(a, b, 10, 10).hit, strike(a, b, 10, 15).hit);
  assert(strike(a, b, 10, 10).wound < strike(a, b, 10, 15).wound);
});

test('A high attack rate permits several kills per turn, with fractional attacks rounded probabilistically', () => {
  const attack = (rate) =>
    battleOdds(
      { melee: [{ kill: 1 }, { kill: 1 }], rounds: [{ shots: [{ kill: 1, rate }, null] }] },
      1,
      2,
    );
  close(attack(2).win[0], 1);
  close(attack(1.25).win[0], 0.25);
  close(attack(1.25).draw, 0.75);
});

test('Duel results and minimum counts agree across all roster pairings', () => {
  for (const [i, a] of data.fighters.entries()) {
    for (const b of data.fighters.slice(i)) {
      const max = Math.max(rangeOf(a), rangeOf(b));
      for (const d of max ? [0, 1, max] : [0]) {
        const r = duel(a, b, d);
        const reverse = duel(b, a, d);
        close(r.win[0] + r.win[1] + r.draw, 1);
        close(r.win[0], reverse.win[1]);
        close(r.draw, reverse.draw);
        assert.deepEqual(r.counts[0], reverse.counts[1]);
        for (const side of [0, 1]) {
          // The general joint distribution is independent of the fast
          // threshold recurrence. Compare both around each boundary.
          const win = (n) => battleOdds(r, side === 0 ? n : 1, side === 0 ? 1 : n).win[side];
          for (const [index, threshold] of [0.5, 0.9].entries()) {
            const n = r.counts[side][index];
            assert(Number.isInteger(n) && n > 0);
            assert(win(n) >= threshold - 1e-10);
            if (n > 1) assert(win(n - 1) <= threshold + 1e-10);
          }
        }
      }
    }
  }
});

test('Two groups take simultaneous losses and may eliminate each other', () => {
  const fair = { melee: [{ kill: 0.5 }, { kill: 0.5 }], rounds: [] };
  const two = battleOdds(fair, 2, 2);
  // Of 16 equally likely outcomes, one repeats this state, one is a
  // double wipe, four lead to 1v1 and four lead to 2v1 or 1v2.
  close(two.draw, (1 + 4 / 3 + 4 / 21) / 15);
  close(two.win[0], two.win[1]);
  close(two.win[0] + two.win[1] + two.draw, 1);
  const shots = battleOdds({ ...fair, rounds: [{ shots: [{ kill: 1 }, null] }] }, 2, 2);
  assert.deepEqual(shots.win, [1, 0]);
  assert.equal(shots.draw, 0);
  assert.deepEqual(shots.losses, [
    { mean: 0, survivors: 2, low: 0, high: 0 },
    { mean: 2, survivors: 0, low: 2, high: 2 },
  ]);
  const one = battleOdds(fair, 1, 1);
  close(one.losses[0].mean, 2 / 3);
  close(one.losses[0].survivors, 1 / 3);
  assert.equal(one.losses[0].low, 0);
  assert.equal(one.losses[0].high, 1);
  assert.throws(() => battleOdds(fair, 0, 1), RangeError);
  assert.throws(() => battleOdds(fair, 2.5, 1), RangeError);
  assert.throws(() => battleOdds(fair, 100000, 100000), RangeError);
});

test('Counts preserve single combat, one-versus-many thresholds and side symmetry', () => {
  for (const [a, b, d] of [
    [59, 70, 0],
    [14, 16, 0],
    [11, 47, 9],
    [61, 73, 14],
    [37, 62, 0],
  ]) {
    const combat = duel(army.get(a), army.get(b), d);
    const swapped = duel(army.get(b), army.get(a), d);
    assert.deepEqual(battleOdds(combat, 1, 1).win, combat.win);
    for (const [i, min] of combat.counts[0].entries()) {
      const threshold = i === 0 ? 0.5 : 0.9;
      assert(battleOdds(combat, min, 1).win[0] >= threshold);
      if (min > 1) assert(battleOdds(combat, min - 1, 1).win[0] < threshold);
    }
    const result = battleOdds(combat, 7, 12);
    const reverse = battleOdds(swapped, 12, 7);
    close(result.win[0] + result.win[1] + result.draw, 1);
    close(result.win[0], reverse.win[1]);
    close(result.draw, reverse.draw);
  }
});
