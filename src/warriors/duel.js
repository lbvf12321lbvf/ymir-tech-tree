// Attack probabilities from Battle Calculator 0.6 with roster ballistic armor.
const chance = (delta) => Math.max(0.01, Math.min(0.98, 0.5 + 0.12 * delta));
const momentum = (stats) => Math.min(4, (stats.mass * stats.move) / 500);
// The old calculator groups mounts, large units and wild animals as type 2.
const mobileTarget = (unit) => [4, 5, 6].includes(unit.cat);

function weightBonus(heavier, lighter) {
  if (heavier.stats.mass <= lighter.stats.mass) return 0;
  // A long weapon on foot cancels the heavier opponent's momentum bonus.
  if (lighter.stats.reach > 2 && !mobileTarget(lighter)) return 0;
  return momentum(heavier.stats);
}

export function rangeOf({ stats }) {
  return stats.shot > 0 && stats.fire > 0 && stats.ammo > 0 ? stats.range : 0;
}

export function strike(
  attacker,
  target,
  distance = 0,
  height = 0,
  moving = false,
  fire = attacker.stats.fire,
) {
  const a = attacker.stats,
    b = target.stats;
  const ranged = distance > 0;
  if (ranged && distance > rangeOf(attacker) + 1e-9) return null;
  const skill = ranged
    ? a.aim -
      b.defense +
      2 -
      (5 * distance) / a.range +
      height -
      (moving || mobileTarget(target) ? b.move : 0)
    : a.attack -
      b.defense +
      (a.reach - b.reach) / 2 +
      weightBonus(attacker, target) -
      weightBonus(target, attacker);
  const damage = ranged ? a.shot + height : a.damage;
  const armor = ranged ? b.protection : b.armor;
  const hit = chance(skill);
  const wound = chance(damage - b.tough);
  const pierce =
    1 - Math.min(0.98, Math.max(0, armor - Math.max(0, damage - 5)) * (ranged ? 0.16 : 0.14));
  const kill = Math.min(0.99, hit * pierce * wound * (ranged ? fire : a.rate));
  return { hit, pierce, wound, kill };
}

// Above both ranges the two sides advance to first contact. Thereafter
// shooters hold and spend ammo at their average rate, other units close.
// Each entry is a simultaneous exchange, conditional on both sides surviving.
function approach(a, b, distance, height) {
  const units = [a, b],
    ranges = units.map(rangeOf);
  const ammo = units.map((u) => u.stats.ammo);
  const contact = Math.max(a.stats.reach, b.stats.reach);
  const rounds = [];
  const firstRange = Math.max(...ranges);
  // While both are out of range they close continuously. No ammo is spent.
  let turn = Math.max(0, distance - firstRange) / (a.stats.move + b.stats.move);
  distance = Math.min(distance, firstRange);
  while (distance > contact + 1e-9) {
    const firing = ranges.map((range, i) => distance <= range + 1e-9 && ammo[i] > 1e-9);
    if (!firing.some(Boolean)) break;
    const shots = units.map((unit, i) => {
      if (!firing[i]) return null;
      const rate = Math.min(unit.stats.fire, ammo[i]);
      ammo[i] -= rate;
      return strike(unit, units[1 - i], distance, i ? -height : height, !firing[1 - i], rate);
    });
    rounds.push({ distance, shots, turn });
    turn++;
    distance -= (firing[0] ? 0 : a.stats.move) + (firing[1] ? 0 : b.stats.move);
  }
  return rounds;
}

export function duel(a, b, distance = 0, height = 0) {
  const melee = [strike(a, b), strike(b, a)];
  const rounds = approach(a, b, distance, height);
  const exchanges = [melee, ...rounds.map((r) => r.shots).reverse()];
  const [p, q] = melee.map((s) => s.kill);
  if (![p, q].every((v) => v > Number.EPSILON && v < 1))
    throw new RangeError('Invalid attack probabilities');
  const one = battleOdds({ melee, rounds }, 1, 1);
  return { melee, rounds, ...one, counts: [thresholds(exchanges, 0), thresholds(exchanges, 1)] };
}

// Compute n vs one backwards from melee through all ranged turns. If only
// the lone opponent hits, use the n-1 result for the following turn.
function thresholds(exchanges, side) {
  const stages = exchanges.map((pair) => ({
    miss: 1,
    fail: 1 - (pair[side]?.kill ?? 0),
    reply: pair[1 - side]?.kill ?? 0,
    previous: 0,
  }));
  let half = null;
  const limit =
    exchanges.length + 1 + Math.ceil(Math.log(0.1) / Math.log1p(-exchanges[0][side].kill));
  for (let n = 1; n <= limit; n++) {
    let win = 0;
    for (const [i, stage] of stages.entries()) {
      const { reply, previous } = stage;
      stage.miss *= stage.fail;
      const hit = 1 - stage.miss;
      const decisive = hit * (n === 1 ? 1 - reply : 1) + stage.miss * reply * previous;
      if (i === 0) {
        win = decisive / (hit + stage.miss * reply);
        stage.previous = win;
      } else {
        stage.previous = win;
        win = decisive + stage.miss * (1 - reply) * win;
      }
    }
    if (!half && win > 0.5) half = n;
    if (win >= 0.9) return [half, n];
  }
  throw new RangeError('Unreachable group threshold');
}

// Each pair of surviving headcounts is a state. Bound the work for an
// interactive calculation even when a very large number is pasted.
export const maxStates = 25000;

// Binomial kill counts for 0..n attackers, merging all overkill into cap.
function killCounts(n, cap, p) {
  const rows = [Float64Array.of(1)];
  if (!p) return Array(n + 1).fill(rows[0]);
  for (let i = 1; i <= n; i++) {
    const prev = rows[i - 1],
      row = new Float64Array(Math.min(i, cap) + 1);
    for (let k = 0; k < prev.length; k++) {
      row[k] += prev[k] * (1 - p);
      row[Math.min(k + 1, cap)] += prev[k] * p;
    }
    // Trim negligible upper tails before using these rows in the joint
    // distribution. Keep at least the mode, even for very small rates.
    let end = row.length;
    while (end > 1 && row[end - 1] < 1e-19) end--;
    rows.push(end === row.length ? row : row.subarray(0, end));
  }
  return rows;
}

// Probability mass travels to smaller survivor counts. In melee we can
// resolve all non-empty exchanges in descending order in the same array.
// For a ranged turn a second array keeps each group from firing twice.
export function battleOdds(combat, left, right) {
  if (![left, right].every((n) => Number.isInteger(n) && n > 0) || left * right > maxStates)
    throw new RangeError('Invalid battle size');
  const stride = right + 1;
  const size = (left + 1) * stride;
  let states = new Float64Array(size);
  states[size - 1] = 1;
  const terminal = new Float64Array(size);
  // Reuse binomial tables throughout a stationary exchange of fire.
  const last = [];
  function distribution(i, n, cap, p) {
    if (last[i]?.p !== p) last[i] = { p, rows: killCounts(n, cap, p) };
    return last[i].rows;
  }
  function exchange(pair, melee) {
    const a = distribution(0, left, right, pair[0]?.kill ?? 0);
    const b = distribution(1, right, left, pair[1]?.kill ?? 0);
    const next = melee ? states : new Float64Array(size);
    for (let i = left; i > 0; i--) {
      const attack = a[i];
      for (let j = right; j > 0; j--) {
        const mass = states[i * stride + j];
        if (mass < 1e-16) continue;
        const reply = b[j];
        const weight = melee ? mass / (1 - attack[0] * reply[0]) : mass;
        for (let y = 0; y < reply.length; y++) {
          const part = weight * reply[y];
          if (part < 1e-18) continue;
          const row = Math.max(0, i - y) * stride;
          for (let x = melee && y === 0 ? 1 : 0; x < attack.length; x++) {
            const dest = row + Math.max(0, j - x);
            const bucket = y >= i || x >= j ? terminal : next;
            bucket[dest] += part * attack[x];
          }
        }
      }
    }
    states = next;
  }
  for (const { shots } of combat.rounds) exchange(shots, false);
  exchange(combat.melee, true);
  const leftAlive = Array.from({ length: left }, (_, i) => terminal[(i + 1) * stride]);
  const rightAlive = Array.from({ length: right }, (_, j) => terminal[j + 1]);
  const wins = [leftAlive, rightAlive].map((dist) => dist.reduce((s, v) => s + v, 0));
  const total = wins[0] + wins[1] + terminal[0];
  const win = wins.map((v) => v / total);
  const draw = terminal[0] / total;
  const losses = [leftAlive, rightAlive].map((dist) => {
    const survivors = dist.reduce((sum, p, i) => sum + (i + 1) * p, 0) / total;
    function quantile(q) {
      let sum = 0;
      for (let k = 0; k < dist.length; k++) {
        sum += dist[dist.length - 1 - k];
        if (sum >= q * total) return k;
      }
      return dist.length;
    }
    return { mean: dist.length - survivors, survivors, low: quantile(0.1), high: quantile(0.9) };
  });
  return { win, draw, losses };
}
