import defaults from '../../data/gear-prices.json' with { type: 'json' };
import { data, by } from '../catalog.js';
import { esc, localName, numberText, tr, resourceArt, iconFor } from '../ui.js';
export function research(i) {
  return (
    '<button class="techJump" data-target="' +
    i +
    '">' +
    esc(localName(by[i])) +
    ' <span aria-hidden="true">↗</span></button>'
  );
}
export function gearRow([id, qty]) {
  const r = data.resources[id];
  return (
    '<div class="gearRow">' +
    resourceArt(id) +
    '<div><strong>' +
    esc(localName(r)) +
    '</strong>' +
    (r.need.length
      ? '<div>' + r.need.map(research).join(' + ') + '</div>'
      : '<small>' + tr('No listed technology', 'Технология не указана') + '</small>') +
    '</div><b>×' +
    numberText(qty) +
    '</b></div>'
  );
}
// Both sides use the same local price. Clearing an override restores the estimate.
export const itemPrices = new Map(
  Object.entries(defaults).map(([id, price]) => [Number(id), price]),
);
function recruitment(u) {
  if (u.cat === 6) return '—';
  return u.tech > 0
    ? research(u.tech)
    : u.tech < 0
      ? tr('Special unit', 'Особый юнит')
      : tr('None', 'Не требуется');
}
function hirePrice(u, amount) {
  const gear = u.gear.reduce((sum, [id, q]) => sum + itemPrices.get(id) * q, 0);
  if (!Number.isFinite(gear))
    return numberText(u.cost.training * amount) + ' <small>' + tr('+ gear', '+ экип.') + '</small>';
  return numberText((u.cost.training + gear) * amount);
}
function priceField(id) {
  const value = itemPrices.get(id);
  const label = tr('Price per item', 'Цена за штуку') + ' · ' + localName(data.resources[id]);
  return (
    '<input class="coinInput" inputmode="decimal" autocomplete="off" data-price="' +
    id +
    '" value="' +
    (value ?? '') +
    '" aria-label="' +
    esc(label) +
    '" placeholder="' +
    tr('Price', 'Цена') +
    '" maxlength="12">'
  );
}
export function costLabel(u, k, amount = 1) {
  if (!u.cost || !Number.isSafeInteger(amount) || amount < 1) return '—';
  return k === 'hire' ? hirePrice(u, amount) : numberText(u.cost[k] * amount);
}
export function gearAmount(u, id, amount) {
  const item = u.gear.find(([i]) => i === id);
  return item && Number.isSafeInteger(amount) && amount > 0
    ? '×' + numberText(item[1] * amount)
    : '—';
}
export const costs = [
  ['hire', 'Hire price', 'Цена найма'],
  ['army', 'Army upkeep', 'Содержание армии'],
  ['militia', 'Militia upkeep', 'Содержание ополчения'],
];
export function singleCosts(u) {
  if (!u.cost) return '';
  return (
    '<h3>' +
    tr('Cost per unit', 'Затраты на бойца') +
    '</h3><dl class="singleCost">' +
    costs
      .map(
        ([k, en, ru]) =>
          '<div><dt>' +
          iconFor(k) +
          tr(en, ru) +
          '</dt><dd data-cost="' +
          k +
          '">' +
          costLabel(u, k) +
          '</dd></div>',
      )
      .join('') +
    '</dl>'
  );
}
export function pairCosts(a, b, lines, amounts) {
  if (!a.cost && !b.cost) return '';
  return lines
    .map(
      ([k, en, ru]) =>
        '<tr data-cost="' +
        k +
        '"><th scope="row">' +
        iconFor(k) +
        tr(en, ru) +
        '</th>' +
        [a, b].map((u, i) => '<td>' + costLabel(u, k, amounts[i]) + '</td>').join('') +
        '</tr>',
    )
    .join('');
}
export function requirementRows(a, b, amounts) {
  const fighters = [a, b];
  const row = (title, fn, key) =>
    (key ? '<tr data-total="' + key + '">' : '<tr>') +
    '<th scope="row">' +
    title +
    '</th>' +
    fighters.map((f, i) => '<td>' + fn(f, amounts[i]) + '</td>').join('') +
    '</tr>';
  const items = [...new Set(fighters.flatMap((f) => f.gear.map(([id]) => id)))];
  const canPrice = fighters.some((f) => f.cost);
  const rows = items
    .map((id) => {
      const r = data.resources[id];
      const tech = r.need.map(research).join(' + ');
      const price =
        canPrice && fighters.some((f) => f.cost && f.gear.some(([i]) => i === id))
          ? priceField(id)
          : '';
      return (
        '<tr data-gear="' +
        id +
        '"><th scope="row"><div class="kitItem">' +
        resourceArt(id) +
        '<div><strong>' +
        esc(localName(r)) +
        '</strong>' +
        (tech ? '<div>' + tech + '</div>' : '') +
        price +
        '</div></div></th>' +
        fighters
          .map(
            (u, i) =>
              '<td class="' +
              (u.gear.some(([resource]) => resource === id) ? 'required' : 'absent') +
              '">' +
              gearAmount(u, id, amounts[i]) +
              '</td>',
          )
          .join('') +
        '</tr>'
      );
    })
    .join('');
  return (
    '<tbody class="requirements">' +
    (canPrice
      ? row(tr('Training', 'Обучение'), (u, n) => costLabel(u, 'training', n), 'training') +
        row(
          iconFor('population') + tr('Population', 'Население'),
          (u, n) => costLabel(u, 'population', n),
          'population',
        )
      : '') +
    row(tr('Recruitment tech', 'Технология найма'), recruitment) +
    '<tr><th class="kitHeading" colspan="3">' +
    tr('Equipment & production tech', 'Снаряжение и технологии производства') +
    '</th></tr>' +
    (canPrice
      ? '<tr><td colspan="3" class="priceHint">' +
        tr(
          'Estimated unit prices · Clear to restore',
          'Примерные цены за штуку · Очистите для сброса',
        ) +
        '</td></tr>'
      : '') +
    rows +
    '</tbody>'
  );
}
export function readPrice(input, prices) {
  const raw = input.value.trim().replace(',', '.');
  const id = Number(input.dataset.price);
  const valid = /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw);
  input.setAttribute('aria-invalid', String(!valid && !!raw));
  if (valid) prices.set(id, Number(raw));
  else if (!raw) prices.set(id, defaults[id]);
  else prices.delete(id);
}
