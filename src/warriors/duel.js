// Per-cycle probabilities follow Battle Calculator 0.6, standing on level
// ground. Use the site's separate ballistic armor instead of the old shield mod.
const chance = (delta) => Math.max(0.01, Math.min(0.98, 0.5 + 0.12 * delta));
const momentum = (stats) => Math.min(4, (stats.mass * stats.move) / 500);
const mounted = (unit) => unit.cat === 4 || unit.cat === 5;

function weightBonus(heavier, lighter) {
  if (heavier.stats.mass <= lighter.stats.mass) return 0;
  // A long weapon on foot cancels the heavier opponent's momentum bonus.
  if (lighter.stats.reach > 2 && !mounted(lighter)) return 0;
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
    ? a.aim - b.defense + 2 - (5 * distance) / a.range - (mounted(target) ? b.move : 0)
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
