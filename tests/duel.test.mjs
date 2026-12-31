import test from 'node:test';
import assert from 'node:assert/strict';
import { army, data } from '../src/catalog.js';
import { battleOdds, duel, rangeOf, strike } from '../src/warriors/duel.js';

const close = (x, y) => assert(Math.abs(x - y) < 1e-10, x + ' != ' + y);

import prices from '../data/gear-prices.json' with { type: 'json' };

test('Every recruitable unit has a default price for each required item', () => {
  for (const u of data.fighters.filter((u) => u.cost)) {
    for (const [id] of u.gear) assert(Number.isFinite(prices[id]) && prices[id] > 0);
  }
  assert.deepEqual([prices[79], prices[97], prices[103]], [12, 1, 11]);
});

test('Spear reach offsets the heavier cavalry charge in the old comparison formula', () => {
  const spear = army.get(14),
    horse = army.get(16);
  const { hit, pierce, wound, kill } = strike(spear, horse);
  close(hit, 0.302);
  close(pierce, 0.86);
  close(wound, 0.38);
  close(kill, 0.08882424);
  close(strike(horse, spear).kill, 0.71811376);
  const battle = duel(spear, horse);
  assert.deepEqual(battle.counts, [
    [4, 6],
    [1, 2],
  ]);
  close(battle.draw, 0.08583156763611241);
});

test('A ranged attack respects distance, ammunition and ballistic armor', () => {
  const bow = army.get(11),
    spear = army.get(14);
  assert.equal(strike(bow, spear, 21), null);
  assert.equal(strike(spear, bow, 1), null);
  assert.equal(rangeOf({ ...bow, stats: { ...bow.stats, ammo: 0 } }), 0);
  close(strike(bow, spear, 8).pierce, 0.52);
  close(strike(bow, spear, 8).kill, 0.059488);
  const melee = duel(bow, spear);
  const approach = duel(bow, spear, 8);
  assert.equal(approach.rounds.length, 3);
  const misses = approach.rounds.reduce((p, r) => p * (1 - r.shots[0].kill), 1);
  close(approach.win[0], 1 - misses + misses * melee.win[0]);
  assert.equal(duel(bow, spear, spear.stats.reach).rounds.length, 0);
  const flat = duel(bow, spear, 20);
  const high = duel(bow, spear, 20, 2);
  const low = duel(bow, spear, 20, -2);
  assert(high.win[0] > flat.win[0] && flat.win[0] > low.win[0]);
  assert(high.rounds[0].shots[0].hit > flat.rounds[0].shots[0].hit);
  assert(high.rounds[0].shots[0].wound > flat.rounds[0].shots[0].wound);
  const faster = { ...spear, stats: { ...spear.stats, move: 4 } };
  assert(duel(bow, faster, 20).rounds.length < flat.rounds.length);
  assert.equal(duel(bow, spear, 100).rounds[0].distance, 20);
  close(duel(bow, spear, 100).rounds[0].turn, 20);
  assert(duel(bow, faster, 100).rounds[0].turn < 20);
  const limited = { ...bow, stats: { ...bow.stats, ammo: 2 } };
  assert.equal(duel(limited, spear, 20).rounds.length, 2);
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

// Independent check: track the probability that the solo fighter
// eliminates the entire group, including simultaneous deaths.
function groupWins(n, p, q, rounds, side) {
  // Track only the n..n-rounds.length entries needed after opening fire.
  const loss = [1];
  for (let k = 1; k <= n; k++) {
    const miss = (1 - p) ** k;
    loss[k] = (loss[k - 1] * q * (k === 1 ? 1 : miss)) / (1 - (1 - q) * miss);
  }
  for (let t = rounds.length - 1; t >= 0; t--) {
    const x = rounds[t].shots[side]?.kill || 0;
    const y = rounds[t].shots[1 - side]?.kill || 0;
    for (let k = n; k >= Math.max(1, n - t); k--) {
      const miss = (1 - x) ** k;
      loss[k] = miss * (1 - y) * loss[k] + (k === 1 ? 1 : miss) * y * loss[k - 1];
    }
  }
  return 1 - loss[n];
}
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
          const other = 1 - side;
          const win = (n) => groupWins(n, r.melee[side].kill, r.melee[other].kill, r.rounds, side);
          close(win(1), r.win[side]);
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
