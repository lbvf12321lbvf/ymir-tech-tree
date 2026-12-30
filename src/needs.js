import consumption from '../data/consumption.json' with { type: 'json' };
import { data, by } from './catalog.js';
import { $, esc, norm, localName, numberText, resourceArt, tr } from './ui.js';
import { observeImages, warmImages } from './artwork.js';

const { categories, items, otherProducers } = consumption;
const rows = Object.entries(items).map(([id, item]) => ({
  id,
  ...item,
  resource: data.resources[id],
}));
const workplaces = new Map(data.buildings.map((b) => [b.id, b]));
const group = (row) => localName(categories[row.need]);
const label = (row) => localName(row.resource);
const format = (n) => n.toLocaleString(tr('en', 'ru'), { maximumFractionDigits: 4 });

function production(row) {
  const techs = row.resource.need.map(
    (id) => '<button data-tech="' + id + '">' + esc(localName(by[id])) + ' →</button>',
  );
  const producers = row.producers.map((id) => {
    const b = workplaces.get(id) || otherProducers[id];
    const tier = ['', 'I', 'II', 'III', 'IV'][b.tier] || '';
    return (
      '<span>' +
      (b.img ? '<img alt="" src="' + b.img + '">' : '') +
      esc(localName(b)) +
      ' ' +
      tier +
      '</span>'
    );
  });
  const materials = row.materials.map(
    (slot) =>
      '<li>' +
      slot
        .map(
          ([id, qty]) =>
            '<span>' +
            resourceArt(id) +
            esc(localName(data.resources[id])) +
            ' <b>×' +
            format(qty) +
            '</b></span>',
        )
        .join('<small>' + tr('or', 'или') + '</small>') +
      '</li>',
  );
  return (
    '<h3>' +
    tr('Production', 'Производство') +
    '</h3>' +
    (techs.length ? '<div class="goodsTech">' + techs.join('') + '</div>' : '') +
    (producers.length ? '<div class="producers">' + producers.join('') + '</div>' : '') +
    '<div class="batch"><span>' +
    tr('Workforce', 'Трудозатраты') +
    ' <b>' +
    format(row.workforce) +
    '</b></span><span>' +
    tr('Output', 'Выход') +
    ' <b>' +
    format(row.output) +
    '</b></span></div>' +
    (materials.length ? '<ul>' + materials.join('') + '</ul>' : '')
  );
}

export function createNeeds({ onResearch, onLanguage }) {
  const dialog = $('consumption'),
    search = $('goodsSearch'),
    list = $('goodsList'),
    card = $('goodsCard');
  const watch = observeImages(list),
    narrow = matchMedia('(max-width:760px)');
  let category = 0,
    selected = '42',
    sort = 'need',
    descending = false,
    units = 1;
  const checked = new Set();
  const population = $('population');
  function updatePlan() {
    $('clearPlan').hidden = !checked.size;
    const count = population.valueAsNumber;
    const valid = population.validity.valid && Number.isSafeInteger(count) && count > 0;
    const groups = new Map();
    for (const id of checked) {
      const need = items[id].need;
      groups.set(need, (groups.get(need) || 0) + 1);
    }
    // Divide each need independently. A ration serves one person.
    for (const cell of list.querySelectorAll('[data-quantity]')) {
      const id = cell.dataset.quantity;
      if (!checked.has(id)) {
        cell.textContent = '';
        continue;
      }
      const row = items[id];
      cell.textContent = valid
        ? numberText(Math.ceil(count / (groups.get(row.need) * row.rations)))
        : '—';
    }
  }
  population.oninput = updatePlan;
  function clearSelection() {
    checked.clear();
    for (const box of list.querySelectorAll('input[data-plan]')) box.checked = false;
    updatePlan();
  }
  list.onchange = (e) => {
    const id = e.target.dataset.plan;
    if (!id) return;
    if (e.target.checked) checked.add(id);
    else checked.delete(id);
    updatePlan();
  };
  function matching() {
    const q = norm(search.value);
    const compare = (a, b) => label(a).localeCompare(label(b), tr('en', 'ru'));
    return rows
      .filter(
        (r) =>
          (!category || category === r.need) &&
          [r.resource.en, r.resource.ru, categories[r.need].en, categories[r.need].ru].some((s) =>
            norm(s).includes(q),
          ),
      )
      .sort(
        (a, b) =>
          (descending ? -1 : 1) * (sort === 'name' ? compare(a, b) : a[sort] - b[sort]) ||
          compare(a, b),
      );
  }
  function renderCard(row) {
    card.hidden = !row;
    if (!row) {
      card.replaceChildren();
      return;
    }
    selected = row.id;
    card.innerHTML =
      '<div class="goodsTitle">' +
      resourceArt(row.id) +
      '<div><small>' +
      esc(group(row)) +
      '</small><h2>' +
      esc(label(row)) +
      '</h2></div></div>' +
      '<h3>' +
      tr('Public consumption', 'Потребление') +
      '</h3>' +
      '<div class="goodsStats"><div>' +
      tr('Rations per unit', 'Порций на единицу') +
      '<strong data-rations>' +
      row.rations +
      '</strong></div>' +
      '<div>' +
      tr('Satisfaction quality', 'Качество удовлетворения') +
      '<strong data-quality>' +
      numberText(row.quality) +
      '</strong></div></div>' +
      '<div class="servings"><label>' +
      tr('Units', 'Количество, ед.') +
      '<input id="quantity" type="number" min="0" max="1000000" step="1" value="' +
      units +
      '"></label>' +
      '<span>→</span><div>' +
      tr('People served', 'Человек') +
      '<output for="quantity" id="served"></output></div></div>' +
      production(row);
    const update = () => {
      const q = $('quantity');
      const valid = q.value !== '' && q.validity.valid;
      if (valid) units = q.valueAsNumber;
      $('served').textContent = valid ? numberText(units * row.rations) : '—';
    };
    $('quantity').oninput = update;
    update();
    card.scrollTop = 0;
  }
  function draw(reset = true) {
    const filtered = matching();
    const active = filtered.find((row) => row.id === selected) || filtered[0];
    $('needTypes').innerHTML = [
      [0, tr('All', 'Все')],
      ...Object.entries(categories).map(([id, c]) => [+id, localName(c)]),
    ]
      .map(
        ([id, text]) =>
          '<button data-need="' +
          id +
          '" aria-pressed="' +
          (category === id) +
          '">' +
          esc(text) +
          '</button>',
      )
      .join('');
    $('goodsHead').innerHTML =
      [
        ['name', tr('Goods & services', 'Товары и услуги')],
        ['rations', tr('People / unit', 'Чел. / ед.')],
        ['quality', tr('Quality', 'Качество')],
      ]
        .map(
          ([id, text]) =>
            '<button data-sort="' +
            id +
            '">' +
            text +
            (id === sort ? (descending ? ' ↓' : ' ↑') : '') +
            '</button>',
        )
        .join('') +
      '<span class="needed">' +
      tr('Needed', 'Нужно') +
      '</span><button id="clearPlan" hidden>×</button>';
    const clear = $('clearPlan');
    clear.title = tr('Clear selection', 'Снять все отметки');
    clear.setAttribute('aria-label', clear.title);
    clear.onclick = clearSelection;
    list.innerHTML =
      filtered
        .map(
          (row) =>
            '<div class="goodsRow"><label class="markGood"><input type="checkbox" data-plan="' +
            row.id +
            '" aria-label="' +
            esc(label(row)) +
            '"' +
            (checked.has(row.id) ? ' checked' : '') +
            '></label>' +
            '<button class="good" data-good="' +
            row.id +
            '" aria-pressed="' +
            (row === active) +
            '"><span>' +
            resourceArt(row.id, true) +
            '<span>' +
            esc(label(row)) +
            '<small>' +
            esc(group(row)) +
            '</small></span></span><b>' +
            row.rations +
            '</b><b>' +
            numberText(row.quality) +
            '</b><b class="needed" data-quantity="' +
            row.id +
            '" aria-live="polite"></b></button></div>',
        )
        .join('') || '<p class="empty">' + tr('No matches', 'Ничего не найдено') + '</p>';
    updatePlan();
    if (reset) list.scrollTop = 0;
    watch();
    renderCard(active);
  }
  function localize() {
    $('popLabel').textContent = tr('Population', 'Население');
    $('needsTitle').textContent = tr('Population needs', 'Потребности населения');
    $('needsLang').textContent = tr('RU', 'EN');
    $('needsBack').setAttribute('aria-label', tr('Back to list', 'К списку'));
    $('needsClose').setAttribute('aria-label', tr('Close', 'Закрыть'));
    search.placeholder = tr('Find goods or a need', 'Найти товар или потребность');
    search.setAttribute('aria-label', search.placeholder);
  }
  function back() {
    dialog.classList.remove('reading');
    list.querySelector('[aria-pressed=true]')?.focus();
  }
  $('needsClose').onclick = () => dialog.close();
  $('needsBack').onclick = back;
  dialog.oncancel = (e) => {
    if (narrow.matches && dialog.classList.contains('reading')) {
      e.preventDefault();
      back();
    }
  };
  $('needsLang').onclick = () => {
    onLanguage();
    localize();
    draw(false);
  };
  search.oninput = () => draw();
  $('needTypes').onclick = (e) => {
    const b = e.target.closest('[data-need]');
    if (!b) return;
    category = +b.dataset.need;
    search.value = '';
    draw();
  };
  $('goodsHead').onclick = (e) => {
    const b = e.target.closest('[data-sort]');
    if (!b) return;
    descending = sort === b.dataset.sort ? !descending : b.dataset.sort !== 'name';
    sort = b.dataset.sort;
    draw();
  };
  list.onclick = (e) => {
    const b = e.target.closest('[data-good]');
    if (!b) return;
    list.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-pressed', 'true');
    renderCard(rows.find((r) => r.id === b.dataset.good));
    dialog.classList.add('reading');
    if (narrow.matches) $('needsBack').focus();
  };
  card.onclick = (e) => {
    const b = e.target.closest('[data-tech]');
    if (b) {
      dialog.close();
      onResearch(+b.dataset.tech);
    }
  };
  return {
    preload: () => {
      if (!dialog.open)
        warmImages(
          matching()
            .slice(0, 6)
            .map((row) => row.resource.img),
        );
    },
    open: () => {
      $('results').hidden = true;
      dialog.classList.remove('reading');
      localize();
      draw(false);
      dialog.showModal();
      if (narrow.matches) $('needsClose').focus();
      else search.focus();
    },
  };
}
