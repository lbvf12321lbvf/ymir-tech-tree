import test from 'node:test';
import assert from 'node:assert/strict';
import { army, data } from '../src/catalog.js';
import { battleOdds, duel, rangeOf, strike } from '../src/warriors/duel.js';

const close = (x, y) => assert(Math.abs(x - y) < 1e-10, x + ' != ' + y);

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

test('A single opening volley respects distance, ammunition and ballistic armor', () => {
  const bow = army.get(11),
    spear = army.get(14);
  assert.equal(strike(bow, spear, 21), null);
  assert.equal(strike(spear, bow, 1), null);
  assert.equal(rangeOf({ ...bow, stats: { ...bow.stats, ammo: 0 } }), 0);
  close(strike(bow, spear, 8).pierce, 0.52);
  close(strike(bow, spear, 8).kill, 0.059488);
  const melee = duel(bow, spear);
  close(duel(bow, spear, 8).win[0], 0.059488 + (1 - 0.059488) * melee.win[0]);
});

// Independent check: track the probability that the solo fighter
// eliminates the entire group, including simultaneous deaths.
function groupWins(n, p, q, x, y) {
  let loss = 1;
  for (let k = 1; k <= n; k++) {
    const miss = (1 - p) ** k;
    const next = (loss * q * (k === 1 ? 1 : miss)) / (1 - (1 - q) * miss);
    if (k === n)
      return 1 - ((1 - x) ** k * (1 - y) * next + (k === 1 ? 1 : (1 - x) ** k) * y * loss);
    loss = next;
  }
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
          const win = (n) =>
            groupWins(
              n,
              r.melee[side].kill,
              r.melee[other].kill,
              r.volley[side]?.kill || 0,
              r.volley[other]?.kill || 0,
            );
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
  const fair = { melee: [{ kill: 0.5 }, { kill: 0.5 }], volley: [null, null] };
  const two = battleOdds(fair, 2, 2);
  // Of 16 equally likely outcomes, one repeats this state, one is a
  // double wipe, four lead to 1v1 and four lead to 2v1 or 1v2.
  close(two.draw, (1 + 4 / 3 + 4 / 21) / 15);
  close(two.win[0], two.win[1]);
  close(two.win[0] + two.win[1] + two.draw, 1);
  const shots = battleOdds({ ...fair, volley: [{ kill: 1 }, null] }, 2, 2);
  assert.deepEqual(shots, { win: [1, 0], draw: 0 });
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
    assert.deepEqual(battleOdds(combat, 1, 1), { win: combat.win, draw: combat.draw });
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
