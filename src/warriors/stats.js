import { numberText, iconFor, tr, esc } from '../ui.js';
const sharedStats = [
  ['strength', 'Strength', 'Сила'],
  ['group', 'Max troop size', 'Макс. отряд'],
  ['tough', 'Toughness', 'Стойкость'],
  ['armor', 'Melee armor', 'Броня вблизи'],
  ['protection', 'Ballistic armor', 'Броня от стрел'],
  ['attack', 'Melee attack', 'Навык атаки'],
  ['defense', 'Melee defense', 'Навык защиты'],
  ['damage', 'Melee damage', 'Урон вблизи'],
  ['rate', 'Attack speed', 'Скорость атаки'],
  ['reach', 'Reach', 'Длина оружия'],
  ['move', 'Movement', 'Скорость'],
  ['mass', 'Mass', 'Масса'],
  ['carry', 'Carry capacity', 'Грузоподъёмность'],
];
const rangedStats = [
  ['aim', 'Ranged skill', 'Меткость'],
  ['shot', 'Ranged damage', 'Урон на дистанции'],
  ['range', 'Range', 'Дальность'],
  ['fire', 'Fire rate', 'Темп стрельбы'],
  ['ammo', 'Ammo', 'Боезапас'],
];
const shoots = (s) => s.range > 0 && s.shot > 0;
const statNames = Object.fromEntries(
  [...sharedStats, ...rangedStats].map(([k, en, ru]) => [k, [en, ru]]),
);
export function attributes(s) {
  const stat = (key, second, rate = false) => {
    const label = tr(...statNames[key]) + (second ? ' / ' + tr(...statNames[second]) : '');
    const value = (k) => '<span data-value="' + k + '">' + numberText(s[k]) + '</span>';
    const pair = second ? (rate ? ' (×' + value(second) + ')' : ' – ' + value(second)) : '';
    return (
      '<div class="statChip" tabindex="0" data-hint="' +
      esc(label) +
      '"><dt>' +
      iconFor(key) +
      '<span class="srStat">' +
      esc(label) +
      '</span></dt><dd>' +
      value(key) +
      pair +
      '</dd></div>'
    );
  };
  const band = (...items) => '<dl class="statBand">' + items.join('') + '</dl>';
  return (
    '<div class="stats">' +
    band(stat('strength'), stat('group')) +
    band(stat('tough'), stat('armor', 'protection')) +
    band(stat('attack', 'defense'), stat('damage', 'rate', true), stat('reach')) +
    (shoots(s) ? band(stat('aim'), stat('shot', 'fire', true), stat('range'), stat('ammo')) : '') +
    band(stat('move'), stat('mass'), stat('carry')) +
    '</div>'
  );
}
export function compareRows(a, b) {
  const cell = (v, other) => {
    if (v === null)
      return (
        '<td class="absent" aria-label="' + tr('Not applicable', 'Не применяется') + '">—</td>'
      );
    const max = Math.max(v, other ?? 0);
    const width = max > 0 && other !== null ? (v / max) * 100 : 0;
    return (
      '<td class="' +
      (other !== null && v > other ? 'higher' : '') +
      '"><span>' +
      numberText(v) +
      '</span><i aria-hidden="true" style="width:' +
      width +
      '%"></i></td>'
    );
  };
  function rows(lines, ranged = false) {
    return lines
      .map(([key, en, ru]) => {
        const av = ranged && !shoots(a) ? null : a[key],
          bv = ranged && !shoots(b) ? null : b[key];
        return (
          '<tr data-stat="' +
          key +
          '"><th scope="row">' +
          iconFor(key) +
          tr(en, ru) +
          '</th>' +
          cell(av, bv) +
          cell(bv, av) +
          '</tr>'
        );
      })
      .join('');
  }
  return rows(sharedStats) + (shoots(a) || shoots(b) ? rows(rangedStats, true) : '');
}
