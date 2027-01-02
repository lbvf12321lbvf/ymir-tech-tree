import { by, data } from './catalog.js';
import {
  $,
  english,
  esc,
  tr,
  localName,
  numberText,
  iconFor,
  medal,
  buildingCosts,
  costIcon,
} from './ui.js';
import { attributes } from './warriors/stats.js';
import { observeImages } from './artwork.js';
import { biomeArt, biomeCard, biomeRow, resourceBiomes } from './biomes.js';
import {
  clean,
  biomes,
  buildings,
  butcher,
  productionOptions,
  productionCycle,
  resources,
  policies,
  categories,
  effects,
  effectLabels,
  buildingEffects,
  serviceKeys,
  providedServices,
  families,
  uses,
  workers,
  search,
} from './reference-model.js';

const names = {
  all: ['All', 'Всё'],
  building: ['Buildings', 'Здания'],
  resource: ['Resources', 'Ресурсы'],
  biome: ['Biomes', 'Биомы'],
  policy: ['Laws & policies', 'Законы и политики'],
  effect: ['Effects', 'Эффекты'],
  tech: ['Technologies', 'Технологии'],
  warrior: ['Warriors', 'Воины'],
};
const types = {
  building: ['Building', 'Здание'],
  resource: ['Resource', 'Ресурс'],
  biome: ['Biome', 'Биом'],
  policy: ['Policy', 'Политика'],
  tech: ['Technology', 'Технология'],
  warrior: ['Warrior', 'Воин'],
};
const txt = (pair) => esc(tr(...pair));
const roman = ['', 'I', 'II', 'III', 'IV'];
const fmt = (n) => n.toLocaleString(english ? 'en' : 'ru', { maximumFractionDigits: 4 });
const cycleQty = (n) => n.toLocaleString(english ? 'en' : 'ru', { maximumSignificantDigits: 3 });
const signed = (n) => (n > 0 ? '+' : '') + fmt(n);
const heading = (title, content) => (content ? '<h3>' + title + '</h3>' + content : '');
const description = (r) => (r.about ? '<p>' + txt(r.about) + '</p>' : '');
const title = (r) =>
  esc(localName(r)) + (r.orc && !/orc|ороч/i.test(localName(r)) ? tr(' · Orcs', ' · Орки') : '');
const line = (label, value) =>
  '<div class="refLine"><span>' + label + '</span><strong>' + value + '</strong></div>';
function art(r, lazy = false) {
  if (r.kind === 'biome') return biomeArt(r);
  if (r.kind === 'tech') return medal(r.category);
  if (!r.img) return '';
  return '<img alt="" decoding="async" ' + (lazy ? 'data-src' : 'src') + '="' + r.img + '">';
}
function link(r, kind, qty, alt = false, formatQty = fmt) {
  const suffix = r.tier ? ' ' + roman[r.tier] : '';
  return (
    '<button class="refLink" data-go="' +
    kind +
    '" data-id="' +
    r.id +
    '">' +
    art(r, true) +
    '<span>' +
    title(r) +
    suffix +
    '</span>' +
    (alt ? '<small>' + tr('Alternative', 'Вариант') + '</small>' : '') +
    (qty != null ? '<b>×' + formatQty(qty) + '</b>' : '') +
    '<span aria-hidden="true">→</span></button>'
  );
}
const technologies = (r) =>
  heading(txt(names.tech), r.need.map((id) => link(by[id], 'tech')).join(''));
function category(r) {
  if (r.kind === 'warrior' && r.cat === 6) return tr('Wildlife', 'Дикие животные');
  return txt(categories[r.kind]?.[r.category] || types[r.kind]);
}
const serviceValue = (key, value) =>
  signed(value) + (key === 'waste' || key === 'conflict' ? '%' : '');
function usage(r) {
  const s = r.service;
  const item = r.consumption;
  if (!s && !item) return '';
  const reach = item?.rations ?? s?.rations;
  const need = item && esc(localName(item.category));
  const label = tr('Need', 'Потребность');
  return (
    (s?.purpose ? '<p>' + txt(s.purpose) + '</p>' : '') +
    (item ? (s ? effectButton('need-' + item.need, need, label) : line(label, need)) : '') +
    (reach ? line(tr('People per unit', 'Человек на единицу'), fmt(reach)) : '') +
    (item ? line(tr('Satisfaction quality', 'Качество удовлетворения'), fmt(item.quality)) : '') +
    (s
      ? Object.entries(s.effects)
          .map(([key, value]) => effectButton(key, serviceValue(key, value)))
          .join('')
      : '')
  );
}
function buildingPolicies(b) {
  const locks = b.lockedBy || [];
  const required = Object.values(policies).filter((p) => p.capital === b.id);
  return (
    heading(
      tr('Required to operate', 'Для работы нужна политика'),
      b.policy ? link(policies[b.policy], 'policy') : '',
    ) +
    heading(
      tr('Cannot disable while active', 'Нельзя отключить при активной политике'),
      locks.map((id) => link(policies[id], 'policy')).join(''),
    ) +
    heading(
      tr('Required in the capital for', 'В столице требуется для политик'),
      required.map((p) => link(p, 'policy')).join(''),
    )
  );
}
function cycleRows(b, option) {
  const { inputs, outputs } = productionCycle(b, option);
  const costs = inputs
    .map((slot) =>
      slot
        .map(
          ([r, n], index) =>
            `<span>${index ? '<small>' + tr('or', 'или') + '</small>' : ''}
            <button data-go="resource" data-id="${r.id}">${art(r)}${title(r)} <b>×${cycleQty(n)}</b></button></span>`,
        )
        .join(''),
    )
    .map((slot) => '<div class="cycleSlot">' + slot + '</div>')
    .join('');
  return (
    '<div class="cycleRows">' +
    outputs.map(([r, n]) => link(r, 'resource', n, false, cycleQty)).join('') +
    (costs
      ? '<div class="cycleInputs"><small>' +
        tr('Consumes', 'Расход') +
        '</small><div>' +
        costs +
        '</div></div>'
      : '') +
    (option.service ? usage(option) : '') +
    '</div>'
  );
}
const productChoice = new Map();
function production(b) {
  const options = productionOptions(b);
  if (!options.length) return '';
  const slaughter = b.family === butcher.family;
  const choose = slaughter || options.length > 4;
  const selected = options.find((r) => r.id === productChoice.get(b.family)) || options[0];
  const note = [
    b.staff && tr('Full staff', 'Полный штат'),
    b.siteDependent && tr('Limited by available sites', 'Зависит от доступных участков'),
    !choose && options.length > 1 && tr('One product at a time', 'По одному продукту'),
  ]
    .filter(Boolean)
    .join(' · ');
  const select = choose
    ? `<label class="cycleChoice">${slaughter ? tr('Animal', 'Животное') : tr('Product', 'Продукт')}
    <select data-production="${b.id}">${options.map((r) => '<option value="' + r.id + '"' + (r === selected ? ' selected' : '') + '>' + title(r) + '</option>').join('')}</select></label>`
    : '';
  return heading(
    tr('Base output per cycle', 'Базовый выпуск за цикл'),
    (note ? '<small class="cycleNote">' + note + '</small>' : '') +
      select +
      (choose ? [selected] : options).map((r) => cycleRows(b, r)).join(''),
  );
}
function bindProduction(panel) {
  const select = panel.querySelector('[data-production]');
  if (!select) return;
  select.onchange = () => {
    const b = buildings[select.dataset.production];
    productChoice.set(b.family, Number(select.value));
    panel.querySelector('.cycleRows').outerHTML = cycleRows(b, resources[select.value]);
    loadPreviewImages(panel);
  };
}
function buildingCard(b, inline = false) {
  const group = inline ? [b] : families.get(b.family);
  let table = '';
  function metric(label, read, show = String) {
    const values = group.map(read);
    if (!values.some((x) => x != null)) return;
    table +=
      '<tr><th scope="row">' +
      label +
      '</th>' +
      values
        .map(
          (v, i) =>
            '<td' +
            (group[i] === b ? ' class="active"' : '') +
            '>' +
            (v == null ? '—' : show(v)) +
            '</td>',
        )
        .join('') +
      '</tr>';
  }
  metric(tr('Size', 'Размер'), (r) => r.size.join('×'));
  metric(
    tr('Movement cost', 'Стоимость движения'),
    (r) => r.road?.movementCost ?? r.crossing?.movementCost,
    fmt,
  );
  metric(
    tr('Max. water depth', 'Макс. глубина воды'),
    (r) => r.crossing?.maxWaterDepth,
    (value) => fmt(value) + tr(' m', ' м'),
  );
  metric(tr('Crossing height', 'Высота переправы'), (r) => r.crossing?.height, fmt);
  metric(
    tr('Traffic capacity', 'Пропускная способность'),
    (r) => r.road?.trafficCapacity,
    (value) =>
      value === 0
        ? `<span title="${tr('The tile data lists 0', 'В данных клетки указано 0')}">0</span>`
        : fmt(value),
  );
  const yesNo = (value) => (value ? tr('Yes', 'Да') : tr('No', 'Нет'));
  metric(
    `<img class="buildingStatIcon" src="${resources[123].img}" alt="">` +
      tr('Builders required', 'Нужны строители'),
    (r) => r.builders,
    yesNo,
  );
  metric(tr('Min. spacing (tiles)', 'Между такими зданиями, клеток'), (r) => r.spacing);
  metric(
    tr('Shore required', 'Нужен берег'),
    (r) => r.shore,
    (v) => (v === 'fresh' ? tr('Fresh water', 'Пресный водоём') : yesNo(v)),
  );
  metric(tr('Capital only', 'Только в столице'), (r) => r.capitalOnly, yesNo);
  metric(tr('Limit per territory', 'Лимит на территорию'), (r) => r.territoryLimit);
  metric(
    tr('Base durability', 'Базовая прочность'),
    (r) => r.fortification && (r.fortification.hp ?? '—'),
  );
  metric(tr('Breach resistance (est.)', 'Стойкость к пролому (оценка)'), (r) => {
    // Across all 11 walls and gates the tile traversal cost is 5000 + 50 ×
    // this product. It is a comparative estimate, not a battle damage formula.
    const f = r.fortification;
    return f?.factor && f.hp * f.factor;
  });
  metric(tr('Platform height', 'Высота платформы'), (r) => r.fortification?.height);
  for (const [key, en, ru] of buildingCosts) {
    if (key === 'adminCost' && !group.some((r) => r.adminCost)) continue;
    const label = tr(en, ru);
    metric(costIcon(key, label) + label, (r) => r[key] ?? 0, fmt);
  }
  const worker = b.staff && workers[b.staff[0]];
  const portrait = worker
    ? `<img class="workerPortrait" src="${data.icons[worker.icon]}" alt="" title="${esc(localName(worker))}">`
    : '';
  metric(portrait + tr('Workers', 'Работники'), (r) => r.staff?.[1]);
  if (b.combat) {
    for (const [key, en, ru] of [
      ['strength', 'Strength', 'Сила'],
      ['tough', 'Toughness', 'Стойкость'],
      ['armor', 'Armor', 'Броня'],
      ['range', 'Range', 'Дальность'],
      ['aim', 'Ranged skill', 'Меткость'],
      ['shot', 'Ranged damage', 'Урон на дистанции'],
      ['fire', 'Fire rate', 'Темп стрельбы'],
      ['ammo', 'Ammo', 'Боезапас'],
      ['mass', 'Mass', 'Масса'],
    ]) {
      metric(iconFor(key) + tr(en, ru), (r) => r.combat?.[key]);
    }
  }
  metric(
    tr('Base efficiency', 'Базовая эффективность'),
    (r) => r.rate,
    (v) => fmt(v * 100) + '%',
  );
  metric(
    tr('Workforce at full staff', 'Труд при полном штате'),
    (r) => (r.rate && r.staff ? r.staff[1] * r.rate : null),
    fmt,
  );
  metric(
    tr('Efficiency bonus', 'Бонус эффективности'),
    (r) => r.bonus,
    (v) => signed(v * 100) + '%',
  );
  metric(tr('Distribution limit per cycle', 'Лимит продаж за цикл'), (r) => r.distribution);
  metric(
    `<img class="buildingStatIcon desirabilityIcon" src="${data.icons.desirability}" alt="">` +
      txt(buildingEffects.desirability),
    (r) => r.desirability?.[0],
    signed,
  );
  metric(tr('Desirability radius', 'Радиус влияния'), (r) => r.desirability?.[1]);
  metric(tr('Households', 'Семьи'), (r) => r.households);
  metric(tr('Health', 'Здоровье'), (r) => r.health, signed);
  metric(tr('Life quality', 'Качество жизни'), (r) => r.life, signed);
  metric(tr('Storage', 'Хранилище'), (r) => r.slots?.join(' × '));
  const tiers =
    !inline && group.some((r) => r.tier)
      ? '<thead><tr><th>' +
        tr('Tier', 'Тир') +
        '</th>' +
        group
          .map(
            (r) =>
              '<th><button data-tier="' +
              r.id +
              '" aria-pressed="' +
              (b === r) +
              '">' +
              roman[r.tier] +
              '</button></th>',
          )
          .join('') +
        '</tr></thead>'
      : '';
  const staff = worker ? line(tr('Profession', 'Профессия'), esc(localName(worker))) : '';
  const stats =
    description(b) +
    '<table class="refCompare">' +
    tiers +
    '<tbody>' +
    table +
    '</tbody></table>' +
    staff +
    buildingPolicies(b) +
    (b.id === 221 || b.id === 222
      ? heading(
          tr('Monument construction', 'Строительство монументов'),
          link(resources[124], 'resource') +
            '<small class="cycleNote">' +
            tr(
              'Architects supply plans for major monuments. No requirement is listed for this specific building.',
              'Архитекторы готовят чертежи для крупных монументов. Для этой постройки отдельное требование не указано.',
            ) +
            '</small>',
        )
      : '') +
    production(b);
  if (inline) return stats;
  return (
    stats +
    heading(
      tr('Construction', 'Строительство'),
      b.materials.map(([id, n]) => link(resources[id], 'resource', n)).join(''),
    ) +
    technologies(b) +
    (b.otherStairs
      ? heading(
          tr('Other stairs', 'Другой тип лестницы'),
          link(buildings[b.otherStairs], 'building'),
        )
      : '')
  );
}
function wealth(r) {
  const label = tr('Stored wealth per unit', 'Богатство за единицу на складе');
  const amount = r.wealth.toLocaleString(english ? 'en' : 'ru', { maximumSignificantDigits: 2 });
  return `<span class="refWealth" title="${label}"><img src="${data.icons.wealth}" alt="${label}">${amount}</span>`;
}
function resourceCard(r) {
  const u = uses[r.id];
  const section = (title, list, kind) =>
    heading(title, list.map(([item, qty, alt]) => link(item, kind, qty, alt)).join(''));
  const slaughter = r.butchery
    ? heading(tr('Butchering', 'Разделка'), link({ ...butcher, tier: null }, 'building')) +
      section(
        tr('Yield per unit', 'Выход с единицы'),
        r.butchery.map(([id, n]) => [resources[id], n]),
        'resource',
      )
    : '';
  const reverse =
    usage(r) +
    slaughter +
    section(tr('Production', 'Производство'), u.products, 'resource') +
    section(tr('Construction', 'Строительство'), u.construction, 'building') +
    section(tr('Research', 'Исследования'), u.projects, 'tech') +
    section(tr('Warriors', 'Воины'), u.gear, 'warrior');
  const recipe = (r.recipe || [])
    .map((slot) =>
      slot
        .map(([id, n]) => link(resources[id], 'resource', n))
        .join('<small class="refOr">' + tr('or', 'или') + '</small>'),
    )
    .join('');
  return (
    resourceBiomes(r) +
    '<div class="refSub">' +
    tr('Used for', 'Применение') +
    '</div>' +
    (reverse ||
      '<p>' +
        tr(
          'No direct uses in the listed recipes, construction, research or equipment.',
          'В рецептах, строительстве, исследованиях и экипировке прямых применений нет.',
        ) +
        '</p>') +
    heading(tr('Produced by', 'Производят'), u.sources.map((b) => link(b, 'building')).join('')) +
    (r.service
      ? heading(
          tr('Production', 'Производство'),
          line(tr('Workforce', 'Трудозатраты'), fmt(r.service.workforce)) +
            line(tr('Output', 'Выход'), fmt(r.service.output)) +
            recipe,
        )
      : heading(
          tr('Recipe', 'Рецепт') +
            (r.output ? ' · ' + tr('output', 'выход') + ' ' + fmt(r.output) : ''),
          recipe,
        )) +
    section(
      tr('Butchering · yield per unit', 'Разделка · выход с единицы'),
      u.animals,
      'resource',
    ) +
    (u.projects.some(([tech]) => r.need.includes(tech.id))
      ? heading(
          tr('Production technology', 'Технология производства'),
          r.need.map((id) => link(by[id], 'tech')).join(''),
        )
      : technologies(r))
  );
}
function effectValue(id, v) {
  return typeof v === 'boolean'
    ? ''
    : (effects[id].type ? signed(v) : fmt(v)) + (effects[id].type === 2 ? '%' : '');
}
function effectPreview(r, query) {
  const q = clean(query);
  if (r.kind === 'tech') {
    const summary = r.expand
      ? esc(localName(effects[74])) + ' ' + signed(r.expand)
      : r.effects.map(txt).join(' · ');
    return txt(types.tech) + ' · ' + summary;
  }
  const match = (pair) => pair?.some((text) => clean(text).includes(q));
  if (q || r.service) {
    for (const service of providedServices(r)) {
      const key = serviceKeys(service).find((k) => match(effectLabels.get(k)));
      if (!key) continue;
      const { rations, effects } = service.service;
      const value = key.startsWith('need-')
        ? fmt(rations) + tr(' people', ' чел.')
        : serviceValue(key, effects[key]);
      return (
        (r.service ? tr('Service', 'Услуга') : txt(types.building)) +
        ' · ' +
        txt(effectLabels.get(key)) +
        ' ' +
        value
      );
    }
  }
  if (r.service) return r.service.purpose ? txt(r.service.purpose) : category(r);
  if (!q) return txt(names[r.kind]);
  if (r.kind === 'building') {
    for (const [key, field] of Object.entries(buildingEffects)) {
      if (match(field) && families.get(r.family).some((b) => b[key] != null)) {
        const scores = [
          ...new Set(
            families.get(r.family).map((b) => {
              const v = b[key];
              if (v == null) return '—';
              if (key === 'rate') return fmt(v * 100) + '%';
              if (key === 'bonus') return signed(v * 100) + '%';
              if (key === 'slots') return v.join(' × ');
              if (key === 'distribution' || key === 'households') return fmt(v);
              return signed(key === 'desirability' ? v[0] : v);
            }),
          ),
        ];
        return txt(field) + ' ' + scores.join(' / ');
      }
    }
  }
  if (r.kind === 'policy') {
    const fx =
      r.effects.find(([id]) => effectLabels.get(String(id)).some((s) => clean(s) === q)) ||
      r.effects.find(([id]) => match([effects[id].en, effects[id].ru])) ||
      r.effects.find(([id]) => match(effects[id].about));
    if (fx) return esc(localName(effects[fx[0]])) + ' ' + effectValue(...fx);
  }
  if (r.about) return txt(r.about);
  return txt(names[r.kind]);
}
function effectButton(key, value = '', label = txt(effectLabels.get(String(key)))) {
  return `<button class="refLine policyEffect" data-go="effect" data-id="${key}"><span>${label}</span><b>${value}</b></button>`;
}
function policyCard(p, inline = false) {
  const fx = p.effects.map(([id, v]) => effectButton(id, effectValue(id, v))).join('');
  const costs =
    (p.power ? line(tr('State power', 'Власть государства'), fmt(p.power)) : '') +
    (p.coins ? line(tr('Coins', 'Монеты'), fmt(p.coins)) : '');
  return (
    description(p) +
    heading(txt(names.effect), fx) +
    heading(tr('Base upkeep', 'Базовое содержание'), costs) +
    (inline ? '' : technologies(p)) +
    heading(
      tr('Requires active policies', 'Действующие политики'),
      (p.policies || []).map((id) => link(policies[id], 'policy')).join(''),
    ) +
    heading(
      tr('Building in the capital', 'Здание в столице'),
      p.capital ? link(buildings[p.capital], 'building') : '',
    ) +
    heading(tr('Replaces', 'Заменяет'), p.replaces ? link(policies[p.replaces], 'policy') : '')
  );
}
function openAction(row, label) {
  return `<button class="refLink" data-go="${row.kind}" data-id="${row.id}"><span>${label}</span><span aria-hidden="true">→</span></button>`;
}
function techCard(t) {
  const info = tr(t.descriptionEn, t.descriptionRu);
  return (
    (info ? '<p>' + esc(info) + '</p>' : '') +
    (t.expand ? effectButton(74, signed(t.expand)) : '') +
    t.effects.map((_, i) => effectButton(`tech-${t.id}-${i}`)).join('') +
    openAction(t, tr('Show in tree', 'Показать на дереве'))
  );
}
function warriorCard(f) {
  return (
    attributes(f.stats) +
    openAction(f, tr('Open in Warriors', 'Открыть в разделе «Воины»')) +
    (f.tech > 0 ? heading(txt(names.tech), link(by[f.tech], 'tech')) : '') +
    heading(
      tr('Equipment', 'Снаряжение'),
      f.gear.map(([id, qty]) => link(resources[id], 'resource', qty)).join(''),
    )
  );
}
const entries = { building: buildings, resource: resources, biome: biomes, policy: policies };

function preview(panel, kind, id) {
  const row = entries[kind][id];
  panel.innerHTML = kind === 'building' ? buildingCard(row, true) : policyCard(row, true);
  bindProduction(panel);
  loadPreviewImages(panel);
}
function loadPreviewImages(panel) {
  for (const img of panel.querySelectorAll('img[data-src]')) {
    img.src = img.dataset.src;
    delete img.dataset.src;
  }
}

export function createReference({ onResearch, onWarrior, onLanguage }) {
  const modal = $('library'),
    query = $('refQuery'),
    picker = $('refEffect'),
    filter = $('refCategory'),
    list = $('refList'),
    card = $('refCard');
  const watchList = observeImages(list),
    watchCard = observeImages(card);
  const mobile = matchMedia('(max-width:760px)');
  const history = [];
  let tab = 'all',
    selected = null,
    rows = [];
  function controls() {
    $('refTitle').textContent = tr('Reference', 'Справочник');
    $('refClose').setAttribute('aria-label', tr('Close', 'Закрыть'));
    $('refBack').setAttribute('aria-label', tr('Back', 'Назад'));
    $('refLang').textContent = tr('RU', 'EN');
    $('refTabs').innerHTML = ['all', 'building', 'resource', 'biome', 'policy', 'effect']
      .map(
        (k) =>
          '<button data-tab="' +
          k +
          '" aria-pressed="' +
          (tab === k) +
          '">' +
          (k === 'policy' ? tr('Policies', 'Политики') : txt(names[k])) +
          '</button>',
      )
      .join('');
    query.placeholder =
      tab === 'effect'
        ? tr('Find an effect, e.g. health', 'Найти эффект, например здоровье')
        : tab === 'biome'
          ? tr('Biome or resource', 'Биом или ресурс')
          : tr('Search', 'Поиск');
    query.setAttribute('aria-label', query.placeholder);
    picker.hidden = tab !== 'effect';
    if (!picker.hidden) {
      picker.setAttribute('aria-label', tr('Choose an effect', 'Выбрать эффект'));
      const choices = new Set([...effectLabels.values()].map((pair) => tr(...pair)));
      picker.replaceChildren(new Option(tr('All effects', 'Все эффекты'), ''));
      for (const name of [...choices].sort((a, b) => a.localeCompare(b, english ? 'en' : 'ru')))
        picker.add(new Option(name, name));
    }
    filter.hidden = tab === 'biome';
    if (filter.hidden) {
      filter.replaceChildren();
      return;
    }
    filter.setAttribute(
      'aria-label',
      tab === 'all' ? tr('Type', 'Тип') : tr('Category', 'Категория'),
    );
    const options =
      tab === 'all'
        ? Object.fromEntries(Object.keys(types).map((key) => [key, names[key]]))
        : tab === 'effect'
          ? {
              building: names.building,
              resource: ['Services', 'Услуги'],
              policy: names.policy,
              tech: names.tech,
            }
          : categories[tab];
    filter.replaceChildren(
      new Option(
        tab === 'all' || tab === 'effect'
          ? tr('All types', 'Все типы')
          : tr('All categories', 'Все категории'),
        '',
      ),
    );
    for (const [value, text] of Object.entries(options))
      if (text) filter.add(new Option(tr(...text), value));
  }
  function show(row, scroll = 0) {
    selected = row;
    const reading = modal.classList.contains('reading');
    $('refBack').hidden = !history.length && !(mobile.matches && reading);
    for (const [idx, button] of Array.from(list.children).entries()) {
      const r = rows[idx];
      button.setAttribute(
        'aria-pressed',
        String(r === row || !!(row?.family && r?.family === row.family)),
      );
    }
    if (!row) {
      card.replaceChildren();
      return;
    }
    const body = {
      building: buildingCard,
      resource: resourceCard,
      biome: biomeCard,
      policy: policyCard,
      tech: techCard,
      warrior: warriorCard,
    };
    card.innerHTML =
      '<div class="refName">' +
      art(row) +
      '<div><small>' +
      category(row) +
      '</small><h2>' +
      title(row) +
      '</h2></div>' +
      (row.kind === 'resource' ? wealth(row) : '') +
      '</div>' +
      (row.restricted && !row.butchery && !row.service
        ? '<p>' +
          tr('No standard research path listed.', 'Обычный путь исследования не указан.') +
          '</p>'
        : '') +
      body[row.kind](row);
    card.scrollTop = scroll;
    bindProduction(card);
    watchCard();
  }
  function draw(prefer = null) {
    rows = search(tab, filter.value, query.value, english ? 'en' : 'ru', !!picker.value);
    list.innerHTML =
      rows
        .map((r, i) => {
          if (tab === 'biome') return biomeRow(r, query.value, i);
          const tiers = r.family ? families.get(r.family) : [];
          const info =
            tab === 'effect'
              ? effectPreview(r, query.value)
              : tab === 'all' && categories[r.kind]
                ? txt(types[r.kind]) + ' · ' + category(r)
                : category(r);
          const tier =
            tiers.length > 1
              ? '<small>' + tiers.map((b) => roman[b.tier]).join(' · ') + '</small>'
              : '';
          return (
            '<button class="refRow" data-row="' +
            i +
            '">' +
            art(r, true) +
            '<span>' +
            title(r) +
            '<small>' +
            info +
            '</small></span>' +
            tier +
            '</button>'
          );
        })
        .join('') || '<p>' + tr('No matches', 'Ничего не найдено') + '</p>';
    list.scrollTop = 0;
    watchList();
    show(prefer || rows[0]);
    if (prefer) revealSelected();
  }
  function revealSelected() {
    list.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
  }
  function reset() {
    modal.classList.remove('reading');
    history.length = 0;
    draw();
  }
  function back() {
    const last = history.pop();
    if (last) show(last.row, last.scroll);
    else {
      modal.classList.remove('reading');
      $('refBack').hidden = true;
      revealSelected();
      list.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
    }
  }
  $('refTabs').onclick = (e) => {
    if (!e.target.dataset.tab) return;
    tab = e.target.dataset.tab;
    query.value = '';
    controls();
    reset();
    if (!mobile.matches) query.focus();
  };
  picker.onchange = () => {
    query.value = picker.value;
    reset();
  };
  query.oninput = () => {
    picker.value = '';
    reset();
  };
  filter.onchange = reset;
  list.onclick = (e) => {
    const button = e.target.closest('[data-row]');
    if (!button) return;
    history.length = 0;
    modal.classList.add('reading');
    show(rows[button.dataset.row]);
    if (mobile.matches) $('refBack').focus();
  };
  card.onclick = (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.go === 'effect') {
      open('effect', btn.dataset.id);
      return;
    }
    modal.classList.add('reading');
    if (btn.dataset.tier) {
      show(buildings[btn.dataset.tier], card.scrollTop);
      return;
    }
    const kind = btn.dataset.go,
      id = Number(btn.dataset.id);
    if (kind === 'tech' || kind === 'warrior') {
      modal.close();
      if (kind === 'tech') onResearch(id);
      else onWarrior(id);
      return;
    }
    const next = entries[kind][id];
    history.push({ row: selected, scroll: card.scrollTop });
    show(next);
  };
  $('refBack').onclick = back;
  $('refClose').onclick = () => modal.close();
  modal.oncancel = (e) => {
    if (!$('refBack').hidden) {
      e.preventDefault();
      back();
    }
  };
  $('refLang').onclick = () => {
    const category = filter.value;
    const effect =
      tab === 'effect' && [...effectLabels.values()].find((pair) => tr(...pair) === picker.value);
    onLanguage();
    controls();
    if (effect) query.value = picker.value = tr(...effect);
    filter.value = category;
    draw(selected);
  };
  mobile.addEventListener('change', () => {
    if (modal.open) show(selected, card.scrollTop);
  });
  function open(kind, id) {
    if (modal.open && kind !== 'effect') return;
    const target = entries[kind]?.[id];
    tab = target || kind === 'effect' ? kind : 'all';
    $('results').hidden = true;
    query.value = '';
    controls();
    if (tab === 'effect') query.value = picker.value = tr(...effectLabels.get(String(id)));
    history.length = 0;
    modal.classList.toggle('reading', !!target);
    if (!modal.open) modal.showModal();
    draw(target);
    if (!mobile.matches && !target) query.focus();
    else $('refClose').focus({ preventScroll: true });
  }
  return { open, preview };
}
