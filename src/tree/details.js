import { data, by, army } from '../catalog.js';
import uses from '../../data/uses.json' with { type: 'json' };
import {
  $,
  tr,
  english,
  cats,
  colors,
  medal,
  esc,
  localName,
  numberText,
  resourceArt,
  iconFor,
  buildingCosts,
  costIcon,
} from '../ui.js';
function unlockArt(u) {
  if (u.type === 'bd') return '<img class="buildingArt" alt="" src="' + u.img + '">';
  return u.type === 'res' ? resourceArt(u.id) : '';
}
function referenceButton(kind, id, content, classes = '') {
  return (
    '<button class="' +
    classes +
    '" data-go="' +
    kind +
    '" data-id="' +
    id +
    '" aria-haspopup="dialog">' +
    content +
    '</button>'
  );
}
function supply([id, n]) {
  return referenceButton(
    'resource',
    id,
    resourceArt(id) +
      '<span>' +
      esc(localName(data.resources[id])) +
      '&nbsp;×' +
      numberText(n) +
      '</span>',
    'supply',
  );
}
const referenceKinds = { bd: 'building', res: 'resource', civ: 'policy' };
function unlockLabel(u, name, tier, previewId) {
  const kind = referenceKinds[u.type];
  const content = unlockArt(u) + '<span>' + esc(name) + '</span>' + tier;
  if (!kind) return '<div class="item">' + content + '</div>';
  const title = referenceButton(kind, u.id, content, 'item entryLink');
  if (!previewId) return title;
  return (
    '<div class="entryHead">' +
    title +
    '<button class="entryToggle" aria-expanded="false" aria-controls="' +
    previewId +
    '" aria-label="' +
    esc(tr('Details · ', 'Подробности · ') + name) +
    '"><svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 8 5 5 5-5"/></svg></button></div>'
  );
}
function materialResearch(u) {
  // A building can be unlocked before all its materials can be made locally.
  const unlocked = Math.max(...u.need.map((i) => by[i].researchAge));
  const later = new Map();
  for (const [id] of u.materials) {
    const r = data.resources[id];
    for (const tech of r.need) {
      if (by[tech].researchAge <= unlocked) continue;
      if (!later.has(tech)) later.set(tech, []);
      later.get(tech).push(referenceButton('resource', id, esc(localName(r))));
    }
  }
  if (!later.size) return '';
  const links = [...later].map(
    ([tech, items]) =>
      '<span>' +
      items.join(', ') +
      ' → <button data-target="' +
      tech +
      '">' +
      esc(localName(by[tech])) +
      '</button></span>',
  );
  return (
    '<small class="materialResearch">' +
    tr('Local production', 'Своё производство') +
    links.join('') +
    '</small>'
  );
}
function buildingStats(u) {
  if (!u.size) return '';
  const rows = [tr('Size ', 'Размер ') + u.size.join(' × ')];
  for (const [key, en, ru] of buildingCosts) {
    if (!u[key]) continue;
    const label = tr(en, ru);
    rows.push(
      `<span class="buildingCost" title="${label}">${costIcon(key, label)}<span class="srStat">${label} </span>${numberText(u[key])}</span>`,
    );
  }
  if (u.households) rows.push(tr('Households ', 'Семей ') + u.households);
  if (u.slots) rows.push(tr('Storage slots ', 'Ячейки хранения ') + u.slots.join(' × '));
  const cost = u.materials.map(supply);
  return (
    '<small class="buildingData">' +
    rows.join(' · ') +
    '</small>' +
    (cost.length
      ? '<small class="material">' +
        tr('Materials', 'Материалы') +
        cost.join('') +
        '</small>' +
        materialResearch(u)
      : '')
  );
}
function fighterLink(u) {
  return (
    '<button class="item soldierLink" data-unit="' +
    u.id +
    '"><img src="' +
    u.img +
    '" alt=""><span>' +
    esc(localName(u)) +
    '</span><b>›</b></button>'
  );
}
function projectCost(t) {
  const variants = data.projects[t.id];
  const space =
    '<span class="knowledgeSpace">' +
    tr('Knowledge space', 'Объём знаний') +
    ' <b>' +
    numberText(t.knowledgeSpace) +
    '</b></span>';
  if (!variants?.length) return '<div class="projectWork">' + space + '</div>';
  const { base, upkeep, role, count, work, difficulty } = variants[0],
    worker = data.workers[role];
  const split = variants.some((p) => p.difficulty !== difficulty);
  const level = (p) =>
    '<span class="difficulty">' +
    tr('Difficulty', 'Сложность') +
    ' <b>' +
    numberText(p.difficulty) +
    '</b></span>';
  const team =
    '<div class="projectTeam" title="' +
    tr(
      'Extra researchers contribute less.',
      'Сверх этого числа вклад каждого дополнительного исследователя снижается.',
    ) +
    '"><span>' +
    tr('Optimal team', 'Оптимально') +
    '</span><strong><img alt="" src="' +
    data.icons[worker.icon] +
    '">' +
    esc(localName(worker)) +
    ' <b>×' +
    numberText(count) +
    '</b></strong></div>';
  const effort =
    '<div class="projectWork">' +
    (split ? '' : level(variants[0])) +
    '<span>' +
    tr('Research points', 'Очки исследования') +
    ' <b><img class="statArt" alt="" src="' +
    data.icons.rsrch +
    '">' +
    numberText(work) +
    '</b></span></div>';
  const stat = (label, key, value) =>
    '<span>' + label + ' <b>' + iconFor(key) + numberText(value) + '</b></span>';
  const amounts =
    stat(tr('Base cost', 'Базовая цена'), 'hire', base) +
    (upkeep ? stat(tr('Base upkeep', 'Содержание'), 'army', upkeep) : '');
  const materials = variants.some((p) => p.items.length)
    ? variants
        .map(
          (p) =>
            '<div class="projectItems">' +
            (split ? level(p) : '') +
            p.items.map(supply).join('') +
            '</div>',
        )
        .join('<div class="alternative">' + tr('or', 'или') + '</div>')
    : '';
  return (
    '<section class="projectCost" aria-label="' +
    tr('Research project', 'Проект исследования') +
    '">' +
    team +
    effort +
    '<div class="projectMoney">' +
    amounts +
    space +
    '</div>' +
    materials +
    '</section>'
  );
}
function row(id) {
  const t = by[id];
  return (
    '<button class="link" data-target="' +
    id +
    '"><span class="pin" style="--co:' +
    colors[t.category] +
    '"></span>' +
    esc(localName(t)) +
    '<small>→</small></button>'
  );
}
function outputs(t) {
  const category = {
    bd: tr('Buildings & terrain', 'Постройки и рельеф'),
    res: tr('Production & services', 'Производство и услуги'),
    unit: tr('Units', 'Юниты'),
    civ: tr('Policies', 'Политики'),
    territory: tr('Territory types', 'Типы территорий'),
    action: tr('Formation actions', 'Действия отрядов'),
    war: tr('War goals', 'Цели войны'),
  };
  const text = t.effects.map((pair, i) =>
    referenceButton('effect', `tech-${t.id}-${i}`, esc(tr(...pair)), 'effect'),
  );
  if (t.expand)
    text.unshift(
      referenceButton(
        'effect',
        74,
        '+' + t.expand + ' ' + tr('Expansion Points', 'к очкам расширения'),
        'effect',
      ),
    );
  const title = (u) => tr(u.en, u.ru);
  if (!english && t.id === 185)
    text.push(
      '<small class="fxnote">В английской версии указано +7 подчинённых для лидера нации.</small>',
    );
  for (const [type, label] of Object.entries(category)) {
    const group = t.gives.filter((u) => u.type === type);
    if (!group.length) continue;
    group.sort(
      (a, b) =>
        a.need.length - b.need.length ||
        title(a).localeCompare(title(b), tr('en', 'ru')) ||
        (a.tier || 0) - (b.tier || 0),
    );
    text.push('<h4>' + label + '<span>' + group.length + '</span></h4>');
    for (const u of group) {
      const other = u.need.filter((id) => id !== t.id);
      const tier = u.tier
        ? '<span class="tier">' +
          tr('Tier ', 'Тир ') +
          ['', 'I', 'II', 'III', 'IV'][u.tier] +
          '</span>'
        : '';
      const extra = other.length
        ? '<small class="extra">' +
          tr('Also needs ', 'Ещё нужно ') +
          other
            .map((i) => '<button data-target="' + i + '">' + esc(localName(by[i])) + '</button>')
            .join(' + ') +
          '</small>'
        : '';
      const researchInput =
        type === 'res' && data.projects[t.id]?.some((p) => p.items.some(([id]) => id === u.id));
      const about = researchInput
        ? '<small class="about">' +
          tr('Also required for this research.', 'Нужно и для самого исследования.') +
          '</small>'
        : u.about && t.gives.length <= 2
          ? '<small class="about">' + esc(tr(...u.about)) + '</small>'
          : '';
      const warrior = type === 'unit' && army.get(u.id);
      const previewId =
        type === 'bd' || type === 'civ' ? 'preview-' + referenceKinds[type] + '-' + u.id : '';
      const labelItem = warrior ? fighterLink(warrior) : unlockLabel(u, title(u), tier, previewId);
      const preview = previewId
        ? '<div class="entryPreview" id="' + previewId + '" hidden></div>'
        : '';
      text.push(
        '<div class="req" data-unlock="' +
          type +
          '-' +
          u.id +
          '">' +
          labelItem +
          extra +
          buildingStats(u) +
          about +
          preview +
          '</div>',
      );
    }
  }
  const related = data.fighters.filter(
    (f) =>
      f.tech !== t.id &&
      f.tech >= 0 &&
      f.gear.some(([id]) => data.resources[id].need.includes(t.id)),
  );
  if (related.length)
    text.push(
      '<h4>' +
        tr('Uses this equipment', 'Используют эти предметы') +
        '<span>' +
        related.length +
        '</span></h4><div class="related">' +
        related.map(fighterLink).join('') +
        '</div>',
    );
  if (!text.length) {
    if (!t.next.length)
      text.push(
        '<small>' +
          tr(
            'No separate unlock listed in the checked tables.',
            'В проверенных таблицах отдельное открытие не указано.',
          ) +
          '</small>',
      );
    const desc = tr(t.descriptionEn, t.descriptionRu);
    if (desc) text.push('<p>' + esc(desc) + '</p>');
  }
  if (t.next.length)
    text.push(
      '<h4>' +
        tr('Required for research', 'Открывает путь к технологиям') +
        '<span>' +
        t.next.length +
        '</span></h4>' +
        t.next.map(row).join(''),
    );
  return (
    '<section id="outputs"><h3>' + tr('Unlock', 'Анлок') + '</h3>' + text.join('') + '</section>'
  );
}
function usage(t) {
  const note = uses[t.key];
  if (!note) return '';
  return (
    '<section class="usage"><h3>' +
    tr('Uses', 'Применение') +
    '</h3><p>' +
    esc(localName(note)) +
    '</p></section>'
  );
}

export function renderDetails(selected, side, clear) {
  const t = by[selected];
  if (!t) return;
  const alt = t.requires
    .map((g) => g.map(row).join('<div class="join">' + tr('or', 'или') + '</div>'))
    .join('<div class="join">' + tr('and', 'и') + '</div>');
  const lore = tr(t.descriptionEn, t.descriptionRu);
  $('details').innerHTML =
    '<div class="tag" style="--co:' +
    colors[t.category] +
    '">' +
    medal(t.category) +
    esc(cats[t.category]) +
    '<button id="close" aria-label="' +
    tr('Close', 'Закрыть') +
    '">×</button></div><h2>' +
    esc(localName(t)) +
    '</h2>' +
    projectCost(t) +
    outputs(t) +
    '<h3 style="color:var(--teal)">' +
    tr('Requires', 'Требуется') +
    '</h3>' +
    (alt ||
      '<span class="muted">' +
        (t.id === 175 || t.id === 176
          ? tr('Gift from the Palentir', 'Особый дар Палентира')
          : tr('No technology prerequisites', 'Нет технологий-предшественников')) +
        '</span>') +
    ((t.gives.length || t.expand || t.effects.length) && lore
      ? '<p class="lore">' + esc(lore) + '</p>'
      : '') +
    usage(t);
  $('close').onclick = clear;
  side.scrollTop = 0;
}
