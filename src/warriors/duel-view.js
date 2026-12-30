import { esc, localName, tr, numberText } from '../ui.js';
import { battleOdds, duel, maxStates, rangeOf } from './duel.js';

function percent(value) {
  if (value == null) return '—';
  if (value > 0 && value < 0.001) return '&lt;' + numberText(0.1) + '%';
  if (value < 1 && value > 0.999) return '&gt;' + numberText(99.9) + '%';
  return numberText(Math.round(value * 1000) / 10) + '%';
}

const band = (text, klass = '') =>
  '<tr class="' + klass + '"><td colspan="3">' + text + '</td></tr>';
const pair = (label, values, key) =>
  '<tr data-duel="' +
  key +
  '"><th scope="row">' +
  label +
  '</th><td>' +
  values[0] +
  '</td><td>' +
  values[1] +
  '</td></tr>';

function rangeRow(a, b, distance) {
  const maxRange = Math.max(rangeOf(a), rangeOf(b));
  const range = maxRange
    ? band(
        '<label>' +
          tr('Start', 'Начало боя') +
          '<select id="duelRange"><option value="0">' +
          tr('Melee', 'Ближний бой') +
          '</option>' +
          Array.from(
            { length: maxRange },
            (_, i) =>
              '<option value="' +
              (i + 1) +
              '" ' +
              (distance === i + 1 ? 'selected' : '') +
              '>' +
              tr('One volley at ', 'Залп с дистанции ') +
              (i + 1) +
              '</option>',
          ).join('') +
          '</select></label>',
        'duelStart',
      )
    : '';

  return range;
}
export function battleSummary(a, b, distance, amounts) {
  if (!amounts.every((n) => Number.isInteger(n) && n > 0) || amounts[0] * amounts[1] > maxStates) {
    const message = amounts.every((n) => Number.isInteger(n) && n > 0)
      ? tr(
          'Reduce the counts. The product must be at most ',
          'Уменьшите численность. Произведение чисел должно быть не больше ',
        ) + numberText(maxStates)
      : tr(
          'Enter a positive whole number on both sides.',
          'С обеих сторон нужно целое число от 1.',
        );
    return band(message, 'duelResult');
  }
  const { win, draw } = battleOdds(duel(a, b, distance), ...amounts);
  const winner = Math.abs(win[0] - win[1]) < 1e-12 ? null : win[0] > win[1] ? a : b;
  const result =
    draw > Math.max(...win)
      ? tr('Mutual kill most likely', 'Вероятнее взаимная гибель')
      : !winner
        ? tr('Even odds', 'Равные шансы')
        : tr('Favored · ', 'Фаворит · ') + esc(localName(winner));
  const odds = band(
    '<strong>' +
      result +
      '</strong><div class="duelBar" aria-hidden="true"><span style="width:' +
      100 * win[0] +
      '%"></span><span style="width:' +
      100 * win[1] +
      '%"></span></div>' +
      (amounts[0] === 1 && amounts[1] === 1
        ? tr('Mutual kill', 'Взаимная гибель')
        : tr('Both sides eliminated', 'Обе стороны погибли')) +
      ' · ' +
      percent(draw),
    'duelResult',
  );

  return pair(tr('Win chance', 'Шанс победы'), win.map(percent), 'win') + odds;
}

export function countRow(a, b, amounts) {
  const label = tr('Fighters', 'Бойцы');
  const fields = [a, b].map(
    (unit, i) =>
      '<input class="battleCount" data-side="' +
      i +
      '" type="number" min="1" step="1" inputmode="numeric" aria-label="' +
      label +
      ' · ' +
      esc(localName(unit)) +
      '" value="' +
      (Number.isFinite(amounts[i]) ? amounts[i] : '') +
      '">',
  );
  return pair(label, fields, 'count');
}
export function battleRows(a, b, distance, amounts) {
  return (
    '<tbody>' +
    countRow(a, b, amounts) +
    rangeRow(a, b, distance) +
    '</tbody>' +
    '<tbody id="battleSummary" aria-live="polite">' +
    battleSummary(a, b, distance, amounts) +
    '</tbody>'
  );
}

export function duelRows(a, b, distance) {
  const { counts, melee, volley } = duel(a, b, distance);
  const detail = (label, key) =>
    pair(
      label,
      melee.map((m) => percent(m[key])),
      key,
    );
  const qty = (i) => counts.map((c) => (c[i] == null ? '—' : numberText(c[i])));
  return (
    '<tbody class="duelRows">' +
    rangeRow(a, b, distance) +
    band(
      tr('Fighters needed against one opponent', 'Сколько бойцов нужно против одного'),
      'duelTitle',
    ) +
    pair(tr('&gt; 50% win chance', 'Победа &gt; 50%'), qty(0), 'half') +
    pair(tr('≥ 90% win chance', 'Победа ≥ 90%'), qty(1), 'likely') +
    (distance
      ? band(tr('Opening volley', 'Первый залп'), 'duelTitle') +
        pair(
          tr('Kill chance', 'Шанс убить'),
          volley.map((s) => percent(s?.kill)),
          'volley',
        )
      : '') +
    band(tr('Melee · per cycle', 'Ближний бой · за цикл'), 'duelTitle') +
    detail(tr('Hit', 'Попадание'), 'hit') +
    detail(tr('Pierce armor', 'Пробитие'), 'pierce') +
    detail(tr('Fatal wound', 'Смертельная рана'), 'wound') +
    detail(tr('Kill per cycle', 'Убить за цикл'), 'kill') +
    '</tbody>'
  );
}
