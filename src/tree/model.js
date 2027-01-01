// No DOM dependencies. Each inner group is OR, the list of groups is AND.
export function compileTree({
  settings,
  layout,
  technologies,
  projects,
  resources,
  buildings,
  workers,
  outputs,
}) {
  const by = Object.create(null);
  for (const t of technologies) {
    if (!Number.isInteger(t.id) || t.id <= 0 || by[t.id])
      throw Error('Invalid or duplicate technology ' + t.id);
    if (!layout[t.id]) throw Error('Missing position for ' + t.key);
    if (t.requires.some((g) => !g.length)) throw Error('Empty group on ' + t.key);
    by[t.id] = {
      ...t,
      xy: layout[t.id],
      pre: t.requires.flat(),
      next: [],
      gives: [],
      researchAge: 0,
    };
  }
  function get(id) {
    if (!by[id]) throw Error('Unknown technology ' + id);
    return by[id];
  }
  for (const t of technologies) for (const id of by[t.id].pre) get(id).next.push(t.id);
  for (const item of outputs) for (const id of item.need) get(id).gives.push(item);
  // Stable topological order also allows adding a prerequisite later in the file.
  const nodes = [],
    seen = new Set(),
    pending = new Set();
  function visit(t) {
    if (seen.has(t.id)) return;
    if (pending.has(t.id)) throw Error('Circular prerequisite at ' + t.key);
    pending.add(t.id);
    for (const id of t.pre) visit(get(id));
    pending.delete(t.id);
    seen.add(t.id);
    nodes.push(t);
  }
  technologies.forEach((t) => visit(by[t.id]));
  const buildingById = new Map(buildings.map((b) => [b.id, b]));
  const production = (items) =>
    items.flatMap(([id]) => {
      if (!resources[id]) throw Error('Unknown resource ' + id);
      return resources[id].need;
    });
  const alternatives = new Map();
  for (const t of nodes) {
    if (settings.unclassified.includes(t.id)) {
      t.researchAge = null;
      continue;
    }
    if (!projects[t.id]?.length) throw Error('Missing research project for ' + t.key);
    t.researchAge = Math.max(0, settings.markers.indexOf(t.id));
    const routes = projects[t.id].flatMap((p) => {
      const worker = workers[p.role];
      const materials = production(p.items);
      if (worker.availableFromStart) return [materials];
      if (!worker.workplaces.length) throw Error('Missing workplace for role ' + p.role);
      return worker.workplaces.map((id) => {
        const b = buildingById.get(id);
        if (!b) throw Error('Unknown workplace ' + id);
        return [...materials, ...b.need, ...production(b.materials)];
      });
    });
    alternatives.set(t.id, routes);
  }
  const prerequisiteAge = (t, field) =>
    Math.max(0, ...t.requires.map((group) => Math.min(...group.map((id) => get(id)[field]))));
  // Production can require the very research that unlocks a resource. Propagate
  // metal bounds to a fixed point instead of recursing through that cycle.
  let changed = true;
  while (changed) {
    changed = false;
    for (const t of nodes) {
      if (t.researchAge === null) continue;
      const bestRoute = Math.min(
        ...alternatives
          .get(t.id)
          .map((route) => Math.max(0, ...route.map((id) => get(id).researchAge))),
      );
      const age = Math.max(t.researchAge, bestRoute, prerequisiteAge(t, 'researchAge'));
      if (age > t.researchAge) {
        t.researchAge = age;
        changed = true;
      }
    }
  }
  // Construction affects map placement only. Compare complete building options,
  // never the cheapest material across different buildings.
  const researchTier = (ids) => Math.max(0, ...ids.map((id) => get(id).researchAge));
  for (const t of nodes) {
    if (t.researchAge === null) {
      t.age = null;
      continue;
    }
    t.age = Math.max(t.researchAge, prerequisiteAge(t, 'age'));
    const builds = t.gives.filter((item) => item.type === 'bd');
    if (!builds.length) continue;
    // Coinage can be used through its policy before the tier IV upgrades.
    const policies = t.gives.filter(
      (u) => u.type === 'civ' && settings.policyBeforeBuildings.includes(u.id),
    );
    // A later joint unlock (e.g. Tax collector needs Bronze working too)
    // must not delay an independently usable technology such as Tributes.
    const hasOtherUse =
      t.effects?.length ||
      t.expand ||
      t.gives.some((item) => item.type !== 'bd' && researchTier(item.need) <= t.age);
    const jointOnly = builds.every((b) => researchTier(b.need) > t.age);
    if (hasOtherUse && jointOnly) continue;
    // Transaction tracking already leads to Council before Bronze unlocks
    // the Scribe. Use research tiers here to avoid a circular display dependency.
    const first = Math.min(
      ...builds.map((b) => researchTier([...b.need, ...production(b.materials)])),
      ...policies.map((u) => researchTier(u.need)),
      ...(jointOnly ? t.next.map((id) => get(id).researchAge) : []),
    );
    t.age = Math.max(t.age, first);
  }
  return { by, nodes };
}
