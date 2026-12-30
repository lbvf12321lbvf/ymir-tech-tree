import { esc, localName, tr, numberText } from '../ui.js';
import { duel, rangeOf } from './duel.js';

function percent(value) {
  if (value == null) return '—';
  if (value > 0 && value < 0.001) return '&lt;' + numberText(0.1) + '%';
  if (value < 1 && value > 0.999) return '&gt;' + numberText(99.9) + '%';
  return numberText(Math.round(value * 1000) / 10) + '%';
}

export function duelRows(a, b, distance) {
  const { win, draw, counts, melee, volley } = duel(a, b, distance);
  const maxRange = Math.max(rangeOf(a), rangeOf(b));
  const winner = win[0] === win[1] ? null : win[0] > win[1] ? a : b;
  const result =
    draw > Math.max(...win)
      ? tr('Mutual kill most likely', 'Вероятнее взаимная гибель')
      : !winner
        ? tr('Even odds', 'Равные шансы')
        : tr('Favored · ', 'Фаворит · ') + esc(localName(winner));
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
  const detail = (label, key) =>
    pair(
      label,
      melee.map((m) => percent(m[key])),
      key,
    );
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
  const note = tr(
    'Estimate using Battle Calculator 0.6 formulas and roster stats. Both sides attack simultaneously on level ground. Each fighter can kill one opponent per cycle. After an optional opening volley, survivors fight in melee. All fighters can attack at once, even across multiple troops.',
    'Оценка по формулам Battle Calculator 0.6 и параметрам справочника. На ровной местности все атакуют одновременно. За цикл каждый может убить одного противника. Если выбран залп, после него выжившие идут в ближний бой. В расчёте могут участвовать несколько отрядов без ограничения фронта.',
  );
  const odds = band(
    '<strong>' +
      result +
      '</strong><div class="duelBar" aria-hidden="true"><span style="width:' +
      100 * win[0] +
      '%"></span><span style="width:' +
      100 * win[1] +
      '%"></span></div>' +
      tr('Mutual kill', 'Взаимная гибель') +
      ' · ' +
      percent(draw),
    'duelResult',
  );
  const qty = (i) => counts.map((c) => (c[i] == null ? '—' : numberText(c[i])));
  return (
    '<tbody class="duelRows">' +
    range +
    pair(tr('Win chance', 'Шанс победы'), win.map(percent), 'win') +
    odds +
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
    band(
      '<details><summary>' +
        tr('How this estimate works', 'Как устроен расчёт') +
        '</summary><p>' +
        note +
        '</p></details>',
      'duelNote',
    ) +
    '</tbody>'
  );
}
