import { data } from './catalog.js';
import guide from '../data/guide.json' with { type: 'json' };
export const $ = (id) => document.getElementById(id);
export const norm = (s) => s.trim().toLowerCase().replaceAll('ё', 'е');
export let english = true,
  cats,
  eras,
  shortAges;
export function toggleLanguage() {
  english = !english;
}
export const tr = (en, ru) => (english ? en : ru);
export const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
export const colors = [
  '#cfc9bd',
  '#d4b6ec',
  '#e6c178',
  '#8dc9e2',
  '#b3c5dc',
  '#a7ce89',
  '#7fd0bb',
  '#eb9b6d',
  '#ec9794',
];
export const medal = (c) =>
  `<span class="medal" style="--co:${colors[c]}"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="./assets/ui.svg#category-${c}"></use></svg></span>`;
export const localName = (u) => tr(u.en, u.ru);
export const numberText = (n) =>
  Number(n.toFixed(2)).toLocaleString(tr('en', 'ru'), { maximumFractionDigits: 2 });
export const buildingCosts = [
  ['upkeep', 'Base upkeep', 'Базовое содержание'],
  ['adminCost', 'Administration cost', 'Расход администрации'],
];
export const costIcon = (key, label) =>
  `<img class="buildingCostIcon" src="${data.icons[key]}" alt="" title="${esc(label)}">`;
export function resourceArt(id, defer = false) {
  const r = data.resources[id];
  return (
    '<i class="resArt"><img alt="" class="' +
    (r.tile ? 'tile' : '') +
    '" ' +
    (defer ? 'data-src' : 'src') +
    '="' +
    r.img +
    '"></i>'
  );
}
const statArt = {
  strength: 'strength',
  group: 'form',
  tough: 'toughness',
  armor: 'armor',
  protection: 'armor',
  attack: 'WS',
  defense: 'WS',
  damage: 'damage',
  rate: 'damage',
  reach: 'range',
  move: 'movement',
  mass: 'mass',
  carry: 'carry',
  aim: 'BS',
  shot: 'damage',
  fire: 'damage',
  range: 'reach',
  ammo: 'archery',
  hire: 'price',
  army: 'upkeep',
  militia: 'upkeep',
  population: 'population',
};
export const iconFor = (key) =>
  '<img class="statArt" alt="" src="' + data.icons[statArt[key]] + '">';
export function translate(filter) {
  $('needs').lastElementChild.textContent = tr('Needs', 'Потребности');
  $('warriors').lastElementChild.textContent = tr('Warriors', 'Воины');
  document.documentElement.lang = tr('en', 'ru');
  document.title =
    'Ymir · ' + (document.querySelector('h1').textContent = tr('Tech Tree', 'Дерево технологий'));
  cats = tr(data.settings.categories.en, data.settings.categories.ru);
  eras = tr(data.settings.ages.en, data.settings.ages.ru);
  shortAges = tr(data.settings.shortAges.en, data.settings.shortAges.ru);
  $('cat').replaceChildren(new Option(tr('All categories', 'Все категории'), -1));
  cats.forEach((c, i) => $('cat').add(new Option(c, i)));
  $('cat').value = filter;
  $('lang').textContent = tr('RU', 'EN');
  $('q').placeholder = tr('Find technology', 'Найти технологию');
  $('siteLinks').setAttribute('aria-label', tr('Ymir links', 'Ссылки Ymir'));
  const { version, updated } = data.settings;
  $('releaseLabel').textContent = 'Ymir ' + version + ' · ' + tr('Updated', 'Обновлено');
  $('releaseDate').dateTime = updated;
  $('releaseDate').textContent = new Date(updated).toLocaleDateString(tr('en-GB', 'ru-RU'), {
    timeZone: 'UTC',
    day: tr('numeric', '2-digit'),
    month: tr('short', '2-digit'),
    year: 'numeric',
  });
  const labels = {
    githubLink: tr('Tech tree on GitHub', 'Дерево технологий на GitHub'),
    discordLink: tr('Official Ymir Discord server', 'Официальный сервер Ymir в Discord'),
    ymirLink: tr('Official Ymir website', 'Официальный сайт Ymir'),
    steamLink: tr('Ymir on Steam', 'Ymir в Steam'),
    cat: tr('Highlight category', 'Выделить категорию'),
    q: $('q').placeholder,
    info: tr('Sources and controls', 'Источники и управление'),
    lang: tr('Русский', 'English'),
    plus: tr('Zoom in', 'Увеличить'),
    minus: tr('Zoom out', 'Уменьшить'),
    fit: tr('Fit the whole tree', 'Вместить дерево целиком'),
    home: tr('Back to the start', 'К началу'),
    scale: '100%',
    mini: tr('Navigate the tree', 'Перемещение по дереву'),
    dismiss: tr('Close', 'Закрыть'),
  };
  for (const [id, title] of Object.entries(labels)) {
    $(id).title = title;
    $(id).setAttribute('aria-label', title);
  }
  $('l1').innerHTML = '<i class="key"></i>' + tr('Requires', 'Требование');
  $('l2').innerHTML = '<i class="key or"></i>' + tr('Alternative', 'Вариант «или»');

  $('guide').replaceChildren(
    ...tr(guide.en, guide.ru).map(([tag, text]) => {
      const node = document.createElement(tag);
      node.textContent = text;
      return node;
    }),
  );
}
