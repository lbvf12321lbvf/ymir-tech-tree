import { english, esc, localName, tr } from './ui.js';
import { clean, resources } from './reference-model.js';

// One small monochrome map symbol per climate. The fill uses the game's map colour.
const symbols = {
  clim_sea: 'M5 12q3-3 7 0t7 0t8 0M5 17q3-3 7 0t7 0t8 0M8 22q2-2 6 0t9-1',
  clim_seaice: 'M6 18l4-7 5 3 4-7 7 11ZM15 14l2 4M7 22l6-1 6 2 6-2',
  clim_cont: 'M4 21l9-12 7 9 3-5 5 8ZM10 13l3 2 3-2',
  clim_oce: 'M4 17l8-9 7 9M6 18h20M6 22q3-2 7 0t7 0t6 0M22 9v3M20.5 10.5h3',
  clim_dry: 'M5 22q5-11 14-6l8 6M13 8a4 4 0 1 0 0.1 0M8 23h15',
  clim_humid: 'M16 6q12 12 5 17a8 8 0 0 1-10 0Q4 18 16 6ZM12 18q0 3 3 3',
  clim_monsoon: 'M8 17a4 4 0 1 1 1-8q6-8 12 1a4 4 0 1 1 2 7ZM11 20l-2 4M17 20l-2 5M23 20l-2 4',
  clim_jungl: 'M10 22Q3 10 25 7q0 21-15 15ZM7 25l13-13M15 17v-5M12 20h7',
  clim_savan: 'M6 14q-1-5 5-5 6-6 10 0 6-1 6 5Q18 17 6 14ZM10 15l6 5 6-5M16 20v4M9 24h14',
  clim_des: 'M5 21q4-7 9-5t12 7M16 17q6-6 12 0M8 24h15M12 7a3 3 0 1 0 .1 0',
  clim_steppe: 'M7 24h18M15 24Q13 14 6 12M17 24q1-10 10-12M16 21q-3-10 4-14M20 23l6-5',
  clim_taiga: 'M16 5l-6 9h3l-6 8h18l-6-8h3ZM16 22v4',
  clim_tundra: 'M4 21l6-6 4 3 7-10 7 13ZM18 13l3 2 3-2M8 24h15',
  clim_glacial:
    'M16 5v22M7 11l18 10M7 21l18-10M12 8l4 3 4-3M12 24l4-3 4 3M7 15l5-1-2-5M22 23l-2-5 5-1M7 17l5 1-2 5M22 9l-2 5 5 1',
};

export function biomeArt(b) {
  return `<svg class="biomeArt" viewBox="0 0 32 32" aria-hidden="true" style="--tint:${b.color}">
    <path d="M16 1 30 9v14l-14 8-14-8V9Z" />
    <path d="${symbols[b.key]}" /></svg>`;
}

const sortByName = (a, b) => localName(a).localeCompare(localName(b), english ? 'en' : 'ru');
const name = (row) => esc(localName(row));
const resourceArt = (r) => `<img data-src="${r.img}" alt="" decoding="async">`;
const animal = (r) => r.category === 10;
const fish = 30;
const gathered = (id) => id === fish || id === 87;
const farmLabel = (r) =>
  animal(r) ? tr('Breeding', 'Разведение') : tr('Cultivation', 'Выращивание');
const bonusLabel = () => tr('More common', 'Чаще встречается');

export function biomeRow(b, query, index) {
  const q = clean(query);
  const items = [...new Set([...b.wild, ...b.farm, ...b.bonus, ...b.terrain])].map(
    (id) => resources[id],
  );
  const matches = q ? items.filter((r) => clean(r.en + ' ' + r.ru).includes(q)) : [];
  const candidates = matches.length
    ? matches
    : b.wild.map((id) => resources[id]).sort((a, z) => a.biomes.wild.length - z.biomes.wild.length);
  const preview = candidates.filter((r) => r.id !== fish).slice(0, 3);
  let hint = '';
  if (matches.length === 1) {
    const r = matches[0];
    const labels = [
      b.wild.includes(r.id) && tr('Wild', 'В природе'),
      b.farm.includes(r.id) && farmLabel(r),
      b.bonus.includes(r.id) && bonusLabel(),
      b.terrain.includes(r.id) && tr('Terrain', 'Рельеф'),
    ];
    hint = '<small>' + labels.filter(Boolean).join(' · ') + '</small>';
  }
  return `<button class="refRow biomeRow" data-row="${index}">${biomeArt(b)}
    <span>${name(b)}${hint}</span><span class="biomePreview">${preview.map(resourceArt).join('')}</span></button>`;
}

export function resourceBiomes(r) {
  if (r.noPreference)
    return (
      '<h3>' +
      tr('Biomes', 'Биомы') +
      '</h3><small class="biomeNote">' +
      tr('No specific biome listed.', 'Привязка к биому не указана.') +
      '</small>'
    );
  const { wild, farm, terrain, bonus } = r.biomes;
  function chips(label, list) {
    if (!list.length) return '';
    const buttons = [...list]
      .sort(sortByName)
      .map((b) => `<button data-go="biome" data-id="${b.id}">${biomeArt(b)}${name(b)}</button>`)
      .join('');
    return `<div class="biomeTags"><small>${label}</small>${buttons}</div>`;
  }
  const same = wild.length && wild.length === farm.length && wild.every((b) => farm.includes(b));
  const natural = same
    ? chips(
        animal(r)
          ? tr('Wild & breeding', 'В природе и на пастбищах')
          : tr('Wild & cultivation', 'В природе и на полях'),
        wild,
      )
    : chips(tr('In the wild', 'В природе'), wild) + chips(farmLabel(r), farm);
  const groups =
    natural +
    chips(tr('Terrain & vegetation', 'Рельеф и растительность'), terrain) +
    chips(bonusLabel(), bonus);
  if (!groups) return '';
  const note =
    r.id === fish
      ? tr(
          'Fish also occur in other biomes. The species depends on the water body.',
          'Рыба встречается и в других биомах. Вид зависит от водоёма.',
        )
      : r.id === 60
        ? tr('From peat deposits.', 'Из залежей торфа.')
        : '';
  return (
    '<h3>' +
    tr('Biomes', 'Биомы') +
    '</h3>' +
    groups +
    (note ? '<small class="biomeNote">' + note + '</small>' : '')
  );
}

export function biomeCard(b) {
  const living = [...new Set([...b.wild, ...b.farm])].map((id) => resources[id]).sort(sortByName);
  const mark = (present) =>
    present
      ? `<span class="biomeYes" aria-label="${tr('Yes', 'Да')}">✓</span>`
      : `<span aria-label="${tr('Not listed', 'Не указано')}">—</span>`;
  const item = (r) => {
    const label = r.id === 60 ? tr('Peat → Charcoal', 'Торф → уголь') : name(r);
    return `<button data-go="resource" data-id="${r.id}">${resourceArt(r)}${label}</button>`;
  };
  function table(rows, label, action) {
    if (!rows.length) return '';
    const entries = rows
      .map(
        (r) => `<tr><th scope="row">${item(r)}</th>
      <td>${mark(b.wild.includes(r.id))}</td><td>${mark(b.farm.includes(r.id))}</td></tr>`,
      )
      .join('');
    return `<table class="biomeTable"><thead><tr><th scope="col">${label}</th>
      <th scope="col">${tr('Wild', 'В природе')}</th><th scope="col">${action}</th>
      </tr></thead><tbody>${entries}</tbody></table>`;
  }
  function group(ids, label) {
    if (!ids.length) return '';
    const buttons = ids
      .map((id) => resources[id])
      .sort(sortByName)
      .map(item)
      .join('');
    return `<h3>${label}</h3><div class="biomeGoods">${buttons}</div>`;
  }
  return (
    table(living.filter(animal), tr('Animals', 'Животные'), tr('Breed', 'Разводить')) +
    table(
      living.filter((r) => !animal(r) && !gathered(r.id)),
      tr('Plants & fungi', 'Растения и грибы'),
      tr('Grow', 'Выращивать'),
    ) +
    group(b.wild.filter(gathered), tr('Fishing & gathering', 'Рыбалка и сбор')) +
    group(b.terrain, tr('Terrain & vegetation', 'Рельеф и растительность')) +
    group(b.bonus, tr('More common here', 'Чаще встречаются'))
  );
}
