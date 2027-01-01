import { by, data } from './catalog.js';
import { $, english, esc, tr, localName, numberText, iconFor, medal } from './ui.js';
import { attributes } from './warriors/stats.js';
import { observeImages } from './artwork.js';
import { biomeArt, biomeCard, biomeRow, resourceBiomes } from './biomes.js';
import {
  clean,
  biomes,
  buildings,
  butcher,
  butcherProducts,
  resources,
  policies,
  categories,
  effects,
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
function link(r, kind, qty, alt = false) {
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
    (qty != null ? '<b>×' + fmt(qty) + '</b>' : '') +
    '<span aria-hidden="true">→</span></button>'
  );
}
const technologies = (r) =>
  heading(txt(names.tech), r.need.map((id) => link(by[id], 'tech')).join(''));
function category(r) {
  if (r.kind === 'warrior' && r.cat === 6) return tr('Wildlife', 'Дикие животные');
  return txt(categories[r.kind]?.[r.category] || types[r.kind]);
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
  metric(tr('Workers', 'Работники'), (r) => r.staff?.[1]);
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
  metric(tr('Desirability', 'Привлекательность'), (r) => r.desirability?.[0], signed);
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
  const staff = b.staff
    ? line(tr('Profession', 'Профессия'), esc(localName(workers[b.staff[0]])))
    : '';
  const stats =
    description(b) +
    '<table class="refCompare">' +
    tiers +
    '<tbody>' +
    table +
    '</tbody></table>' +
    staff +
    heading(
      tr('Produces', 'Производит'),
      (b.family === butcher.family
        ? butcherProducts
        : (b.products || []).map((id) => resources[id])
      )
        .map((r) => link(r, 'resource'))
        .join(''),
    );
  if (inline) return stats;
  return (
    stats +
    heading(
      tr('Construction', 'Строительство'),
      b.materials.map(([id, n]) => link(resources[id], 'resource', n)).join(''),
    ) +
    technologies(b)
  );
}
function wealth(r) {
  const label = tr('Stored wealth per unit', 'Богатство за единицу на складе');
  const amount = r.wealth.toLocaleString(english ? 'en' : 'ru', { maximumFractionDigits: 12 });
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
    heading(
      tr('Recipe', 'Рецепт') +
        (r.output ? ' · ' + tr('output', 'выход') + ' ' + fmt(r.output) : ''),
      recipe,
    ) +
    section(
      tr('Butchering · yield per unit', 'Разделка · выход с единицы'),
      u.animals,
      'resource',
    ) +
    technologies(r)
  );
}
function effectValue(id, v) {
  return typeof v === 'boolean'
    ? ''
    : (effects[id].type ? signed(v) : fmt(v)) + (effects[id].type === 2 ? '%' : '');
}
function effectPreview(r, query) {
  const q = clean(query);
  if (!q) return txt(names[r.kind]);
  const match = (pair) => pair?.some((text) => clean(text).includes(q));
  if (r.kind === 'building') {
    for (const [key, field] of [
      ['health', ['Health', 'Здоровье']],
      ['desirability', ['Desirability', 'Привлекательность']],
      ['distribution', ['Distribution limit per cycle', 'Лимит продаж за цикл']],
      ['rate', ['Base efficiency', 'Базовая эффективность']],
      ['life', ['Life quality', 'Качество жизни']],
    ]) {
      if (r[key] != null && match(field)) {
        const scores = [
          ...new Set(
            families.get(r.family).map((b) => {
              const v = b[key];
              if (v == null) return '—';
              if (key === 'rate') return fmt(v * 100) + '%';
              if (key === 'distribution') return fmt(v);
              return signed(key === 'desirability' ? v[0] : v);
            }),
          ),
        ];
        return txt(field) + ' ' + scores.join(' / ');
      }
    }
  }
  if (r.kind === 'policy') {
    const fx = r.effects.find(
      ([id]) => match([effects[id].en, effects[id].ru]) || match(effects[id].about),
    );
    if (fx) return esc(localName(effects[fx[0]])) + ' ' + effectValue(...fx);
  }
  if (r.kind === 'tech') {
    const line = r.effects.find(match);
    if (line) return txt(line);
  }
  if (r.about) return txt(r.about);
  return txt(names[r.kind]);
}
function policyCard(p, inline = false) {
  const fx = p.effects
    .map(
      ([id, v]) =>
        '<div class="refLine policyEffect"><span>' +
        esc(localName(effects[id])) +
        '</span><b>' +
        effectValue(id, v) +
        '</b></div>',
    )
    .join('');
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
    (t.expand ? line(tr('Expansion points', 'Очки расширения'), signed(t.expand)) : '') +
    t.effects.map((pair) => '<p>' + txt(pair) + '</p>').join('') +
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
  for (const img of panel.querySelectorAll('img[data-src]')) {
    img.src = img.dataset.src;
    delete img.dataset.src;
  }
}

export function createReference({ onResearch, onWarrior, onLanguage }) {
  const modal = $('library'),
    query = $('refQuery'),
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
          ? { building: names.building, policy: names.policy, tech: names.tech }
          : categories[tab];
    filter.replaceChildren(
      new Option(
        tab === 'all' ? tr('All types', 'Все типы') : tr('All categories', 'Все категории'),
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
      (row.restricted && !row.butchery
        ? '<p>' +
          tr('No standard research path listed.', 'Обычный путь исследования не указан.') +
          '</p>'
        : '') +
      body[row.kind](row);
    card.scrollTop = scroll;
    watchCard();
  }
  function draw(prefer = null) {
    rows = search(tab, filter.value, query.value, english ? 'en' : 'ru');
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
  query.oninput = reset;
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
    onLanguage();
    controls();
    filter.value = category;
    draw(selected);
  };
  mobile.addEventListener('change', () => {
    if (modal.open) show(selected, card.scrollTop);
  });
  function open(kind, id) {
    if (modal.open) return;
    const target = entries[kind]?.[id];
    tab = target ? kind : 'all';
    $('results').hidden = true;
    query.value = '';
    controls();
    history.length = 0;
    modal.classList.toggle('reading', !!target);
    modal.showModal();
    draw(target);
    if (!mobile.matches && !target) query.focus();
    else $('refClose').focus({ preventScroll: true });
  }
  return { open, preview };
}
