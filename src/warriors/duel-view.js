import { esc, localName, tr, numberText } from '../ui.js';
import { battleOdds, duel, elevation, maxStates, rangeOf } from './duel.js';

function percent(value) {
  if (value == null) return '—';
  if (value < 0.001) return '&lt;' + numberText(0.1) + '%';
  if (value > 0.999) return '&gt;' + numberText(99.9) + '%';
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

function rangeRows({ a, b, distance, movementCost, heights }) {
  if (!rangeOf(a) && !rangeOf(b)) return '';
  const label = tr('Height', 'Высота');
  const controls = [a, b].map(
    (unit, i) =>
      '<input type="number" class="battleHeight" step="any" inputmode="decimal" data-height="' +
      i +
      '" aria-label="' +
      label +
      ' · ' +
      esc(localName(unit)) +
      '" value="' +
      (Number.isFinite(heights[i]) ? heights[i] : '') +
      '">',
  );
  const field = (label, id, value, placeholder = '') =>
    band(
      '<label>' +
        label +
        '<input type="number" id="' +
        id +
        '" min="0" step="any" inputmode="decimal" placeholder="' +
        placeholder +
        '" value="' +
        (Number.isFinite(value) ? value : '') +
        '"></label>',
      'duelStart',
    );
  return (
    field(
      tr('Movement cost', 'Стоимость пути · Movement cost'),
      'movementCost',
      movementCost,
      Number.isFinite(distance) ? numberText(distance) : '',
    ) +
    field(tr('Straight-line distance', 'Дистанция по прямой'), 'duelRange', distance) +
    pair(label, controls, 'height')
  );
}

export function battleSummary({ a, b, distance, movementCost, amounts, heights, view }) {
  if (movementCost != null && (!Number.isFinite(movementCost) || movementCost < 0))
    return band(
      tr('Enter a movement cost of 0 or more.', 'Укажите стоимость пути от 0.'),
      'duelResult',
    );
  if (!heights.every(Number.isFinite))
    return band(tr('Enter both heights.', 'Введите высоту обеих сторон.'), 'duelResult');
  if (!Number.isFinite(distance) || distance < 0)
    return band(tr('Enter a distance of 0 or more.', 'Укажите дистанцию от 0.'), 'duelResult');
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
  const combat = duel(a, b, distance, heights[0] - heights[1], movementCost ?? distance);
  const { win, draw, losses } =
    amounts[0] === 1 && amounts[1] === 1 ? combat : battleOdds(combat, ...amounts);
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

  return (
    pair(tr('Win chance', 'Шанс победы'), win.map(percent), 'win') +
    odds +
    (view === 'duel' ? detailRows(a, b, combat, losses, amounts) : '')
  );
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
export function battleRows(comparison) {
  const { a, b, amounts } = comparison;
  return (
    '<tbody>' +
    countRow(a, b, amounts) +
    rangeRows(comparison) +
    '</tbody>' +
    '<tbody id="battleSummary" aria-live="polite">' +
    battleSummary(comparison) +
    '</tbody>'
  );
}

function detailRows(a, b, { counts, melee, rounds, height }, losses, amounts) {
  const shooters = [a, b].map(rangeOf);
  const first = shooters.map((_, i) => rounds.find((r) => r.shots[i]));
  const bonuses = shooters.map((range, i) => (range ? elevation(i ? -height : height) : null));
  const signed = (n) => (n > 0 ? '+' : '') + numberText(n);
  const ranged = shooters.some(Boolean)
    ? band(tr('Ranged combat', 'Дальний бой'), 'duelTitle') +
      pair(
        tr('Movement', 'Скорость'),
        [a, b].map((u) => numberText(u.stats.move)),
        'movement',
      ) +
      pair(
        tr('Range', 'Дальность'),
        shooters.map((n) => (n ? numberText(n) : '—')),
        'range',
      ) +
      pair(
        tr('Height · aim / damage', 'Высота · меткость / урон'),
        bonuses.map((b) => (b ? signed(b.aim) + ' / ' + signed(b.damage) : '—')),
        'elevation',
      ) +
      pair(
        tr('Max firing turns', 'Ходов стрельбы, макс.'),
        shooters.map((r, i) => (r ? numberText(rounds.filter((t) => t.shots[i]).length) : '—')),
        'turns',
      ) +
      (rounds.length
        ? pair(
            tr('Turns to first shot', 'Ходов до выстрела'),
            first.map((r) => (r ? numberText(r.turn) : '—')),
            'delay',
          ) +
          pair(
            tr('First shot · kill chance', 'Шанс убить первым выстрелом'),
            first.map((r, i) => {
              const shot = r?.shots[i];
              return percent(shot?.small?.[amounts[i]] ?? shot?.kill);
            }),
            'volley',
          )
        : '')
    : '';
  const mean = (key) => losses.map((l) => numberText(Math.round(l[key] * 10) / 10));
  const span = losses.map(({ low, high }) =>
    low === high ? numberText(low) : numberText(low) + '–' + numberText(high),
  );
  const detail = (label, key) =>
    pair(
      label,
      melee.map((m) => percent(m[key])),
      key,
    );
  const qty = (i) => counts.map((c) => (c[i] == null ? '—' : numberText(c[i])));
  return (
    pair(tr('Avg. losses', 'Средние потери'), mean('mean'), 'losses') +
    pair(tr('Typical losses', 'Диапазон потерь'), span, 'interval') +
    pair(tr('Avg. survivors', 'В среднем выживет'), mean('survivors'), 'survivors') +
    ranged +
    band(
      tr('Fighters needed against one opponent', 'Сколько бойцов нужно против одного'),
      'duelTitle',
    ) +
    pair(tr('&gt; 50% win chance', 'Победа &gt; 50%'), qty(0), 'half') +
    pair(tr('≥ 90% win chance', 'Победа ≥ 90%'), qty(1), 'likely') +
    band(tr('Melee · per attack', 'Ближний бой · за удар'), 'duelTitle') +
    detail(tr('Hit', 'Попадание'), 'hit') +
    detail(tr('Pierce armor', 'Пробитие'), 'pierce') +
    detail(tr('Fatal wound', 'Смертельная рана'), 'wound') +
    detail(tr('Kill chance', 'Шанс убить'), 'kill')
  );
}
