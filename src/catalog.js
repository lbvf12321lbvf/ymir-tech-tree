import technologies from '../data/technologies.json' with { type: 'json' };
import layout from '../data/layout.json' with { type: 'json' };
import settings from '../data/settings.json' with { type: 'json' };
import projects from '../data/projects.json' with { type: 'json' };
import resources from '../data/resources.json' with { type: 'json' };
import buildings from '../data/buildings.json' with { type: 'json' };
import unlocks from '../data/unlocks.json' with { type: 'json' };
import fighters from '../data/warriors.json' with { type: 'json' };
import workers from '../data/workers.json' with { type: 'json' };
import icons from '../data/icons.json' with { type: 'json' };
import { compileTree } from './tree/model.js';

// Technology references stay numeric. File order only breaks ties between peers.
const records = {
  settings,
  layout,
  technologies,
  projects,
  resources,
  buildings,
  workers,
  fighters,
  icons,
  outputs: [
    ...buildings.map((b) => ({ ...b, type: 'bd' })),
    ...Object.entries(resources)
      .filter(([, r]) => r.need.length)
      .map(([id, r]) => ({ ...r, id: Number(id), type: 'res' })),
    ...unlocks,
  ],
};
export const { nodes, by } = compileTree(records);
export const marks = settings.markers;
export const data = { ...records, nodes, marks };
export const army = new Map(fighters.map((f) => [f.id, f]));
