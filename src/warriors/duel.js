// Per-cycle probabilities follow Battle Calculator 0.6, standing on level
// ground. Use the site's separate ballistic armor instead of the old shield mod.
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

export function strike(attacker, target, distance = 0) {
  const a = attacker.stats,
    b = target.stats;
  const ranged = distance > 0;
  if (ranged && distance > rangeOf(attacker)) return null;
  const skill = ranged
    ? a.aim - b.defense + 2 - (5 * distance) / a.range - (mobileTarget(target) ? b.move : 0)
    : a.attack -
      b.defense +
      (a.reach - b.reach) / 2 +
      weightBonus(attacker, target) -
      weightBonus(target, attacker);
  const damage = ranged ? a.shot : a.damage;
  const armor = ranged ? b.protection : b.armor;
  const hit = chance(skill);
  const wound = chance(damage - b.tough);
  const pierce =
    1 - Math.min(0.98, Math.max(0, armor - Math.max(0, damage - 5)) * (ranged ? 0.16 : 0.14));
  const kill = Math.min(0.99, hit * pierce * wound * (ranged ? a.fire : a.rate));
  return { hit, pierce, wound, kill };
}

// The old tool stops at a single cycle. Estimate repeated simultaneous
// attacks exactly. A lone opponent removes at most one fighter per cycle.
// A mutual kill on the final exchange counts separately from either win.
export function duel(a, b, distance = 0) {
  const melee = [strike(a, b), strike(b, a)];
  const volley = distance ? [strike(a, b, distance), strike(b, a, distance)] : [null, null];
  const [p, q] = melee.map((s) => s.kill);
  const [x, y] = volley.map((s) => s?.kill ?? 0);
  if (![p, q].every((v) => v > Number.EPSILON && v < 1) || ![x, y].every((v) => v >= 0 && v < 1)) {
    throw new RangeError('Invalid attack probabilities');
  }
  const reachMelee = (1 - x) * (1 - y);
  const decisive = p + q - p * q; // skip cycles where both attacks fail
  const win = [
    x * (1 - y) + (reachMelee * p * (1 - q)) / decisive,
    y * (1 - x) + (reachMelee * q * (1 - p)) / decisive,
  ];
  const draw = x * y + (reachMelee * p * q) / decisive;
  return {
    melee,
    volley,
    win,
    draw,
    counts: [thresholds(p, q, x, y, win[0]), thresholds(q, p, y, x, win[1])],
  };
}

function thresholds(p, q, x, y, duelWin) {
  let half = duelWin > 0.5 ? 1 : null;
  if (duelWin >= 0.9) return [1, 1];
  let previous = (p * (1 - q)) / (p + q - p * q);
  let miss = 1 - p,
    noVolleyHit = 1 - x;
  // Even the first melee exchange alone reaches 90% by this bound.
  const limit = Math.max(2, 1 + Math.ceil(Math.log(0.1) / Math.log1p(-p)));
  for (let n = 2; n <= limit; n++) {
    miss *= 1 - p;
    noVolleyHit *= 1 - x;
    // With n >= 2 any kill by the group wins. If only the solo fighter
    // hits, continue with n-1. Apply the optional volley just once.
    const hit = 1 - miss;
    const meleeWin = (hit + miss * q * previous) / (hit + miss * q);
    const win = 1 - noVolleyHit + noVolleyHit * ((1 - y) * meleeWin + y * previous);
    if (!half && win > 0.5) half = n;
    if (win >= 0.9) return [half, n];
    previous = meleeWin;
  }
  throw new RangeError('Unreachable group threshold');
}

// Each pair of surviving headcounts is a state. Bound the work for an
// interactive calculation even when a very large number is pasted.
export const maxStates = 25000;

// Binomial kill counts for 0..n attackers, merging all overkill into cap.
function killCounts(n, cap, p) {
  const rows = [Float64Array.of(1)];
  for (let i = 1; i <= n; i++) {
    const prev = rows[i - 1],
      row = new Float64Array(Math.min(i, cap) + 1);
    for (let k = 0; k < prev.length; k++) {
      row[k] += prev[k] * (1 - p);
      row[Math.min(k + 1, cap)] += prev[k] * p;
    }
    rows.push(row);
  }
  return rows;
}

// Resolve both attacks from the same pre-cycle strengths. All transitions
// except zero losses lead to a smaller pair already solved in the table.
export function battleOdds(combat, left, right) {
  if (![left, right].every((n) => Number.isInteger(n) && n > 0) || left * right > maxStates)
    throw new RangeError('Invalid battle size');
  if (left === 1 && right === 1) return { win: combat.win, draw: combat.draw };
  const stride = right + 1;
  const size = (left + 1) * stride;
  const wins = new Float64Array(size),
    losses = new Float64Array(size),
    draws = new Float64Array(size);
  draws[0] = 1;
  for (let i = 1; i <= left; i++) wins[i * stride] = 1;
  for (let j = 1; j <= right; j++) losses[j] = 1;
  function resolve(i, j, attack, reply, opening) {
    const state = i * stride + j;
    let win = 0,
      loss = 0,
      draw = 0;
    for (let y = 0; y < reply.length; y++) {
      if (!reply[y]) continue;
      const row = Math.max(0, i - y) * stride;
      for (let x = !opening && y === 0 ? 1 : 0; x < attack.length; x++) {
        const next = row + Math.max(0, j - x);
        const weight = attack[x] * reply[y];
        win += weight * wins[next];
        loss += weight * losses[next];
        draw += weight * draws[next];
      }
    }
    // In melee, repeat an empty cycle. A missed volley still leads into melee.
    const total = win + loss + draw;
    wins[state] = win / total;
    losses[state] = loss / total;
    draws[state] = draw / total;
  }
  const a = killCounts(left, right, combat.melee[0].kill);
  const b = killCounts(right, left, combat.melee[1].kill);
  for (let i = 1; i <= left; i++) {
    for (let j = 1; j <= right; j++) resolve(i, j, a[i], b[j], false);
  }
  if (combat.volley.some(Boolean)) {
    const first = killCounts(left, right, combat.volley[0]?.kill ?? 0)[left];
    const second = killCounts(right, left, combat.volley[1]?.kill ?? 0)[right];
    resolve(left, right, first, second, true);
  }
  return { win: [wins[size - 1], losses[size - 1]], draw: draws[size - 1] };
}
