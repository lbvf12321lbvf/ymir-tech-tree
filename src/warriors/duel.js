// Local Ymir 1.0.0.77 combat_solver and attack_solver, ordinary attacks.
// The approach and simultaneous group resolution are estimates.
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const step = 0.5;
export function rangeOf({ stats }) {
  return stats.shot > 0 && stats.fire > 0 && stats.ammo > 0 ? stats.range : 0;
}

export function elevation(difference) {
  return { aim: clamp(difference / 5, -5, 2), damage: clamp(difference / 5, -3, 3) };
}

// Percent of range used, and the percent adjustment to ranged skill.
// A threshold is passed only when the distance strictly exceeds it.
const bands = [
  [80, -50],
  [75, -40],
  [70, -30],
  [65, -22],
  [60, -15],
  [50, -5],
  [40, 0],
  [35, 2],
  [30, 5],
  [25, 8],
  [20, 12],
  [15, 16],
  [10, 20],
];
function distanceBonus(distance, range) {
  const used = (100 * distance) / range;
  return (bands.find(([limit]) => used > limit + 1e-9)?.[1] ?? 25) / 100;
}

function firingSkill(aim) {
  return clamp(10 * aim + 15 * clamp((aim / 2) ** 2, 0, 1), 5, 90) / 100;
}

const effective = (n) => n + Math.floor(n / 5);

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
  if (ranged && (!rangeOf(attacker) || distance > a.range + 1e-9)) return null;
  const bonus = elevation(height);
  const massDiff = Math.round(b.mass / 800) - Math.round(a.mass / 800);
  const leverage = ranged ? 0 : Math.max(0, a.reach - 2) * 2.5 * clamp(massDiff, 0, 2);
  const damage = Math.max(0.5, ranged ? a.shot + bonus.damage : a.damage + 0.75 * leverage);
  const armor = ranged ? b.protection : b.armor;
  const armorFactor = Math.max(2, (ranged ? 16 : 14) - Math.max(0, damage - 5));
  const pierce = 1 - clamp(armor * armorFactor, 0, 90) / 100;
  const wound = clamp(50 + 12 * (damage - b.tough), 1, 90) / 100;
  const skill = Math.max(0.25, a.attack + 0.75 * (a.reach - b.reach) + 1.5 * leverage);
  const aim = ranged
    ? a.aim * (1 + distanceBonus(distance, a.range)) + bonus.aim - (moving ? 0.75 * b.move : 0)
    : 0;
  const hit = ranged
    ? firingSkill(Math.max(0.25, aim))
    : clamp(50 + 15 * (skill - b.defense), 5, 90) / 100;
  const rate = step * (ranged ? fire : a.rate);
  const kill = hit * pierce * wound;
  // Only the four smallest ranged groups have a skill penalty. Store their
  // per-attack probabilities so that losses can affect the next volley.
  const small = ranged
    ? [0, 1, 2, 3, 4].map(
        (n) => firingSkill(Math.max(0.25, aim - a.aim * (5 - n) * 0.06)) * pierce * wound,
      )
    : null;
  return { hit, pierce, wound, kill, rate, small };
}

// Above both ranges the two sides advance to first contact. Thereafter
// shooters hold and spend ammo at their average rate, other units close.
// Each entry is a simultaneous exchange, conditional on both sides surviving.
function approach(a, b, distance, height, movementCost) {
  if (!distance || !movementCost) return [];
  // The path cost already includes terrain. Spread it evenly across the
  // straight-line distance, without applying a second slope modifier.
  const costPerTile = movementCost / distance;
  const units = [a, b],
    ranges = units.map(rangeOf);
  const ammo = units.map((u) => u.stats.ammo);
  const contact = Math.max(a.stats.reach, b.stats.reach);
  const rounds = [];
  const firstRange = Math.max(...ranges);
  // While both are out of range they close continuously. No ammo is spent.
  let turn =
    (Math.max(0, distance - firstRange) * costPerTile) / (step * (a.stats.move + b.stats.move));
  distance = Math.min(distance, firstRange);
  while (distance > contact + 1e-9) {
    const firing = ranges.map((range, i) => distance <= range + 1e-9 && ammo[i] > 1e-9);
    if (!firing.some(Boolean)) break;
    const shots = units.map((unit, i) => {
      if (!firing[i]) return null;
      const rate = Math.min(unit.stats.fire, ammo[i] / step);
      ammo[i] -= rate * step;
      return strike(unit, units[1 - i], distance, i ? -height : height, !firing[1 - i], rate);
    });
    rounds.push({ distance, shots, turn });
    turn++;
    const closingSpeed = (firing[0] ? 0 : a.stats.move) + (firing[1] ? 0 : b.stats.move);
    if (closingSpeed > 0) distance -= (step * closingSpeed) / costPerTile;
  }
  return rounds;
}

export function duel(a, b, distance = 0, height = 0, movementCost = distance) {
  const melee = [strike(a, b), strike(b, a)];
  const rounds = approach(a, b, distance, height, movementCost);
  const exchanges = [melee, ...rounds.map((r) => r.shots).reverse()];
  const [p, q] = melee.map((s) => s.kill);
  if (![p, q].every((v) => v > Number.EPSILON && v < 1))
    throw new RangeError('Invalid attack probabilities');
  const one = battleOdds({ melee, rounds }, 1, 1);
  return {
    melee,
    rounds,
    height,
    ...one,
    counts: [thresholds(exchanges, 0), thresholds(exchanges, 1)],
  };
}

// For n vs one, the group needs only its probability of zero kills.
// The solo opponent can inflict several losses in a single exchange.
function thresholds(exchanges, side) {
  const stages = exchanges.map((pair) => ({
    group: pair[side],
    reply: killCounts(1, Infinity, pair[1 - side])[1],
    wins: [0],
  }));
  let half = null;
  for (let n = 1; n <= maxStates; n++) {
    for (let i = 0; i < stages.length; i++) {
      const { group, reply, wins } = stages[i];
      const miss = missChance(group, n);
      const next = i === 0 ? wins : stages[i - 1].wins;
      let win = 0;
      for (let k = 0; k < reply.length && k < n; k++) {
        // A simultaneous wipe contributes to neither side's wins.
        win += reply[k] * (1 - miss + miss * (next[n - k] ?? 0));
      }
      wins.push(i === 0 ? win / (1 - miss * reply[0]) : win);
    }
    const result = stages.at(-1).wins[n];
    if (!half && result > 0.5) half = n;
    if (result >= 0.9) return [half, n];
  }
  return [half, null];
}

export const maxStates = 25000;
function attacks(s, n) {
  return (s.small ? effective(n) : n) * (s.rate ?? 1);
}
function missChance(s, n) {
  if (!s) return 1;
  const p = s.small?.[n] ?? s.kill;
  const count = attacks(s, n);
  return (1 - p) ** Math.floor(count) * (1 - (count % 1) * p);
}

// Add a single independent attack. Excess kills share the last bucket.
function addAttack(prev, cap, p) {
  const row = new Float64Array(Math.min(prev.length + 1, cap + 1));
  for (let k = 0; k < prev.length; k++) {
    row[k] += prev[k] * (1 - p);
    row[Math.min(k + 1, cap)] += prev[k] * p;
  }
  let end = row.length;
  while (end > 1 && row[end - 1] < 1e-19) end--;
  return end === row.length ? row : row.subarray(0, end);
}

function killCounts(n, cap, s) {
  const rows = [Float64Array.of(1)];
  if (!s) return Array(n + 1).fill(rows[0]);
  let full = rows[0],
    completed = 0;
  for (let i = 1; i <= n; i++) {
    const count = attacks(s, i);
    const p = s.small?.[i] ?? s.kill;
    if (i <= 5 && s.small) {
      full = rows[0];
      completed = 0;
    }
    while (completed < Math.floor(count)) {
      full = addAttack(full, cap, p);
      completed++;
    }
    // Stochastic rounding is a further attack with probability count % 1.
    rows.push(count % 1 ? addAttack(full, cap, p * (count % 1)) : full);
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
  function distribution(i, n, cap, attack) {
    const key = attack ? [attack.rate, attack.kill, ...(attack.small ?? [])].join(',') : 'none';
    if (last[i]?.key !== key) last[i] = { key, rows: killCounts(n, cap, attack) };
    return last[i].rows;
  }
  function exchange(pair, melee) {
    const a = distribution(0, left, right, pair[0]);
    const b = distribution(1, right, left, pair[1]);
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
