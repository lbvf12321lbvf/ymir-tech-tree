import { onIntent, warmImages, observeImages } from '../artwork.js';
import { data, by, army } from '../catalog.js';
import { $, esc, localName, norm, tr, numberText } from '../ui.js';
import { rangeOf } from './duel.js';
import { battleRows, battleSummary, countRow } from './duel-view.js';
import { attributes, compareRows } from './stats.js';
import {
  research,
  gearRow,
  readPrice,
  itemPrices,
  costLabel,
  gearAmount,
  costs,
  pairCosts,
  singleCosts,
  requirementRows,
} from './equipment.js';

export function createRoster({ onResearch, onLanguage }) {
  const roster = $('roster'),
    grid = $('unitGrid'),
    card = $('unitCard'),
    unitSearch = $('unitSearch');
  const unitNarrow = matchMedia('(max-width:760px)');
  let unitCat = 0,
    activeUnit = 0,
    comparison = null;
  function groupOf(u) {
    return u.cat === 6 ? 7 : u.tech < 0 ? 6 : u.cat;
  }
  function classes() {
    return {
      0: tr('All', 'Все'),
      2: tr('Infantry', 'Пехота'),
      3: tr('Ranged', 'Стрелки'),
      4: tr('Cavalry', 'Конница'),
      5: tr('Elephants & mammoths', 'Слоны и мамонты'),
      6: tr('Special', 'Особые'),
      7: tr('Animals', 'Звери'),
    };
  }
  function troopLabels() {
    $('rosterTitle').textContent = tr('Warriors', 'Воины');
    $('unitLang').textContent = tr('RU', 'EN');
    $('unitBack').setAttribute('aria-label', tr('All warriors', 'К списку воинов'));
    $('unitClose').setAttribute('aria-label', tr('Close', 'Закрыть'));
    unitSearch.placeholder = tr(
      'Find a warrior, item or technology',
      'Найти воина, предмет или технологию',
    );
    unitSearch.setAttribute('aria-label', unitSearch.placeholder);
    $('unitCats').innerHTML = Object.entries(classes())
      .map(
        ([c, l]) =>
          '<button data-class="' +
          c +
          '" aria-pressed="' +
          (+c === unitCat) +
          '">' +
          l +
          '</button>',
      )
      .join('');
  }
  function visibleUnits() {
    const query = norm(unitSearch.value);
    return data.fighters
      .filter((u) => {
        if (unitCat && groupOf(u) !== unitCat) return false;
        if (!query) return true;
        const keys = [u.en, u.ru, ...(u.aliases || [])],
          techs = [u.tech];
        for (const [id] of u.gear) {
          const r = data.resources[id];
          keys.push(r.en, r.ru);
          techs.push(...r.need);
        }
        for (const i of techs) if (i > 0) keys.push(by[i].en, by[i].ru);
        return keys.some((k) => norm(k).includes(query));
      })
      .sort(
        (a, b) =>
          groupOf(a) - groupOf(b) || localName(a).localeCompare(localName(b), tr('en', 'ru')),
      );
  }
  const loadPortraits = observeImages(grid);
  onIntent($('warriors'), () => {
    if (roster.open) return;
    const first = visibleUnits().slice(0, 6);
    warmImages([...first.map((u) => u.img), data.icons.strength, data.icons.toughness]);
  });
  function drawUnits(reset = true) {
    const list = visibleUnits(),
      labels = classes();
    grid.innerHTML =
      list
        .map((u, i) => {
          const cat = groupOf(u);
          const heading = !i || cat !== groupOf(list[i - 1]) ? '<h3>' + labels[cat] + '</h3>' : '';
          return (
            heading +
            '<button class="portrait" data-unit="' +
            u.id +
            '"><img alt="" decoding="async" data-src="' +
            u.img +
            '"><span>' +
            esc(localName(u)) +
            '</span></button>'
          );
        })
        .join('') ||
      '<p class="empty">' +
        tr(
          'No matches. Try another item or name.',
          'Ничего не найдено. Попробуйте другой предмет или имя.',
        ) +
        '</p>';
    if (reset) grid.scrollTop = 0;
    loadPortraits();
    if (comparison) renderComparison();
    else showUnit(list.find((u) => u.id === activeUnit) || list[0]);
  }
  card.addEventListener('input', (e) => {
    if (e.target.matches('#duelRange, #movementCost, .battleHeight')) {
      if (e.target.id === 'duelRange') {
        comparison.distance = e.target.valueAsNumber;
        $('movementCost').placeholder = Number.isFinite(comparison.distance)
          ? numberText(comparison.distance)
          : '';
      } else if (e.target.id === 'movementCost') {
        comparison.movementCost =
          e.target.value === '' && !e.target.validity.badInput ? null : e.target.valueAsNumber;
      } else comparison.heights[Number(e.target.dataset.height)] = e.target.valueAsNumber;
      $('battleSummary').innerHTML = battleSummary(comparison);
      return;
    }
    if (e.target.matches('.battleCount')) {
      const { a, b, amounts } = comparison;
      const i = Number(e.target.dataset.side),
        unit = i ? b : a;
      amounts[i] = e.target.valueAsNumber;
      const summary = $('battleSummary');
      if (summary) summary.innerHTML = battleSummary(comparison);
      for (const row of card.querySelectorAll('tr[data-cost],tr[data-total],tr[data-gear]')) {
        const { cost, total, gear } = row.dataset;
        row.cells[i + 1].innerHTML = gear
          ? gearAmount(unit, Number(gear), amounts[i])
          : costLabel(unit, cost || total, amounts[i]);
      }
      return;
    }
    const input = e.target.closest('[data-price]');
    if (!input) return;
    readPrice(input, itemPrices);
    const { a, b, amounts } = comparison;
    card
      .querySelectorAll('tr[data-cost="hire"] td')
      .forEach((cell, i) => (cell.innerHTML = costLabel(i ? b : a, 'hire', amounts[i])));
  });
  function showUnit(u) {
    activeUnit = u?.id || 0;
    for (const b of grid.querySelectorAll('[data-unit]'))
      b.setAttribute('aria-pressed', +b.dataset.unit === activeUnit);
    if (!u) {
      card.innerHTML = '';
      return;
    }
    const direct =
      u.tech > 0
        ? research(u.tech)
        : u.tech < 0
          ? tr(
              'Special entry. Regular recruitment is not listed.',
              'Особый юнит. Обычный наём не указан.',
            )
          : tr('No direct technology listed', 'Прямая технология не указана');
    card.innerHTML =
      '<div class="unitHero"><img src="' +
      u.img +
      '" alt=""><div><small>' +
      classes()[groupOf(u)] +
      '</small><h2>' +
      esc(localName(u)) +
      '</h2>' +
      (u.cat === 6 ? '' : '<h3>' + tr('Recruitment', 'Для найма') + '</h3>' + direct) +
      '</div></div>' +
      '<div class="statHead"><h3>' +
      tr('Base stats', 'Базовые характеристики') +
      '</h3><button id="compareStart">' +
      tr('Compare', 'Сравнить') +
      '</button></div>' +
      attributes(u.stats) +
      singleCosts(u) +
      (u.gear.length
        ? '<h3>' +
          tr('Equipment per unit', 'Предметы на одного бойца') +
          '</h3>' +
          u.gear.map(gearRow).join('')
        : '');
    card.scrollTop = 0;
  }
  function focusUnit(id) {
    if (comparison) {
      if (id === comparison.a.id) return;
      const wasRanged = comparison.b && (rangeOf(comparison.a) || rangeOf(comparison.b));
      comparison.b = army.get(id);
      const maxRange = Math.max(rangeOf(comparison.a), rangeOf(comparison.b));
      if (!wasRanged || !maxRange) {
        comparison.distance = maxRange;
        comparison.heights = [0, 0];
        comparison.movementCost = null;
      }
      renderComparison();
    } else showUnit(army.get(id));
    roster.classList.add('reading');
    if (unitNarrow.matches) $('unitBack').focus({ preventScroll: true });
  }
  function openRoster(id) {
    comparison = null;
    $('comparePick').hidden = true;
    roster.classList.remove('comparing');
    if (id) {
      unitCat = 0;
      unitSearch.value = '';
      activeUnit = id;
    }
    $('results').hidden = true;
    roster.classList.remove('reading');
    troopLabels();
    drawUnits(!!id);
    roster.showModal();
    if (id) {
      grid.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
      focusUnit(id);
    } else if (!unitNarrow.matches) unitSearch.focus();
    else $('unitClose').focus();
  }
  $('warriors').onclick = () => openRoster();
  $('unitClose').onclick = () => roster.close();
  $('unitBack').onclick = () => {
    roster.classList.remove('reading');
    grid.querySelector('[aria-pressed=true]')?.focus();
  };
  roster.oncancel = (e) => {
    if (unitNarrow.matches && roster.classList.contains('reading')) {
      e.preventDefault();
      $('unitBack').click();
    } else if (comparison) {
      e.preventDefault();
      finishCompare();
    }
  };
  $('unitLang').onclick = () => {
    onLanguage();
    troopLabels();
    drawUnits(false);
  };
  $('unitCats').onclick = (e) => {
    const b = e.target.closest('[data-class]');
    if (!b) return;
    unitCat = +b.dataset.class;
    for (const a of $('unitCats').children) a.setAttribute('aria-pressed', a === b);
    drawUnits();
  };
  unitSearch.oninput = () => drawUnits();
  grid.onclick = (e) => {
    const b = e.target.closest('[data-unit]');
    if (b) focusUnit(+b.dataset.unit);
  };
  card.addEventListener('focusout', ({ target }) => {
    if (target.matches('[data-price]') && !target.value.trim())
      target.value = itemPrices.get(Number(target.dataset.price));
  });
  card.onclick = (e) => {
    const tab = e.target.closest('[data-compare-view]');
    if (tab) {
      comparison.view = tab.dataset.compareView;
      renderComparison();
      card.querySelector('[data-compare-view][aria-pressed=true]').focus({ preventScroll: true });
      return;
    }
    if (e.target.closest('#compareStart')) {
      startCompare();
      return;
    }
    if (e.target.closest('#compareDone')) {
      finishCompare();
      return;
    }
    if (e.target.closest('#compareSwap')) {
      [comparison.a, comparison.b] = [comparison.b, comparison.a];
      comparison.amounts.reverse();
      comparison.heights.reverse();
      renderComparison();
      $('compareSwap').focus({ preventScroll: true });
      return;
    }
    const b = e.target.closest('[data-target]');
    if (!b) return;
    roster.close();
    onResearch(+b.dataset.target);
  };
  function startCompare() {
    comparison = { a: army.get(activeUnit), b: null, view: 'stats', distance: 0, amounts: [1, 1] };
    roster.classList.add('comparing');
    roster.classList.remove('reading');
    unitCat = 0;
    unitSearch.value = '';
    troopLabels();
    drawUnits();
    if (!unitNarrow.matches) unitSearch.focus();
    else $('compareCancel').focus({ preventScroll: true });
  }
  function finishCompare() {
    const id = comparison.a.id;
    comparison = null;
    $('comparePick').hidden = true;
    roster.classList.remove('comparing');
    if (!visibleUnits().some((u) => u.id === id)) {
      unitCat = 0;
      unitSearch.value = '';
      troopLabels();
    }
    activeUnit = id;
    drawUnits(false);
    const tile = grid.querySelector('[aria-pressed=true]');
    tile?.scrollIntoView({ block: 'nearest' });
    if (unitNarrow.matches && !roster.classList.contains('reading')) tile?.focus();
    else $('compareStart').focus({ preventScroll: true });
  }
  $('comparePick').onclick = (e) => {
    if (e.target.closest('#compareCancel')) finishCompare();
  };
  function renderComparison() {
    const { a, b } = comparison;
    const picker = $('comparePick');
    picker.hidden = false;
    picker.innerHTML =
      '<img src="' +
      a.img +
      '" alt=""><div><strong>' +
      esc(localName(a)) +
      '</strong><small>' +
      (b
        ? tr('Select another warrior', 'Можно выбрать другого бойца')
        : tr('Select a second warrior', 'Выберите второго воина')) +
      '</small></div><button id="compareCancel">' +
      tr('Cancel', 'Отмена') +
      '</button>';
    if (!b) showUnit(a);
    for (const tile of grid.querySelectorAll('[data-unit]')) {
      const id = +tile.dataset.unit;
      tile.disabled = id === a.id;
      tile.classList.toggle('second', id === b?.id);
      tile.setAttribute('aria-pressed', id === a.id || id === b?.id);
    }
    if (!b) return;
    const head = (u) =>
      '<th scope="col" data-fighter="' +
      u.id +
      '"><img src="' +
      u.img +
      '" alt=""><span>' +
      esc(localName(u)) +
      '</span></th>';
    const swap = tr('Swap warriors', 'Поменять местами');
    const animalsOnly = a.cat === 6 && b.cat === 6;
    if (animalsOnly && comparison.view === 'gear') comparison.view = 'stats';
    const { view, amounts } = comparison;
    const duel = view === 'duel';
    const gear = view === 'gear';
    card.innerHTML =
      '<div class="statHead compareTools"><button data-compare-view="stats" aria-pressed="' +
      (view === 'stats') +
      '">' +
      tr('Stats', 'Параметры') +
      '</button><button data-compare-view="duel" aria-pressed="' +
      duel +
      '">' +
      tr('Battle', 'Битва') +
      '</button>' +
      (animalsOnly
        ? ''
        : '<button data-compare-view="gear" aria-pressed="' +
          gear +
          '">' +
          tr('Gear & tech', 'Экипировка и техи') +
          '</button>') +
      '<button id="compareDone">' +
      tr('Done', 'Готово') +
      '</button></div>' +
      '<table class="versus"><thead><tr><th scope="col"><button id="compareSwap" title="' +
      swap +
      '" aria-label="' +
      swap +
      '"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><use href="./assets/ui.svg#swap"></use></svg></button>' +
      (gear ? tr('Group totals', 'На отряд') : tr('Battle estimate', 'Прогноз боя')) +
      '</th>' +
      head(a) +
      head(b) +
      '</tr>' +
      (duel
        ? '</thead>' + battleRows(comparison)
        : (gear
            ? countRow(a, b, amounts) + pairCosts(a, b, costs.slice(0, 1), amounts) + '</thead>'
            : '</thead>' + battleRows(comparison)) +
          '<tbody class="costRows">' +
          (gear || (!a.cost && !b.cost)
            ? ''
            : '<tr class="duelTitle"><td colspan="3">' +
              tr('Group totals', 'На отряд') +
              '</td></tr>') +
          pairCosts(a, b, gear ? costs.slice(1) : costs, amounts) +
          '</tbody>' +
          (gear
            ? requirementRows(a, b, amounts)
            : '<tbody class="statRows"><tr class="duelTitle"><td colspan="3">' +
              tr('Per unit', 'На бойца') +
              '</td></tr>' +
              compareRows(a.stats, b.stats) +
              '</tbody>')) +
      '</table>';
    card.scrollTop = 0;
  }

  return openRoster;
}
