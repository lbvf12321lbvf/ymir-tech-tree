import { $, esc, cats, tr, localName, medal, norm } from '../ui.js';
import { nodes } from '../catalog.js';
export function setupSearch(onSelect) {
  const q = $('q'),
    results = $('results');
  let matches = [],
    index = 0;
  function search() {
    const term = norm(q.value);
    index = 0;
    matches = nodes
      .filter((t) => [t.ru, t.en, t.key].some((l) => norm(l).includes(term)))
      .sort(
        (a, b) =>
          Number([b.ru, b.en, b.key].map(norm).includes(term)) -
            Number([a.ru, a.en, a.key].map(norm).includes(term)) ||
          Number(norm(localName(b)).startsWith(term)) -
            Number(norm(localName(a)).startsWith(term)) ||
          localName(a).localeCompare(localName(b), 'ru'),
      );
    results.innerHTML =
      matches
        .map(
          (t, j) =>
            '<button data-item="' +
            j +
            '" class="' +
            (j === 0 ? 'current' : '') +
            '">' +
            medal(t.category) +
            '<span>' +
            esc(localName(t)) +
            '<small>' +
            esc(cats[t.category]) +
            '</small></span></button>',
        )
        .join('') || '<div style="padding:10px">' + tr('No results', 'Нет совпадений') + '</div>';
    results.hidden = false;
    results.scrollTop = 0;
  }
  function choose(j) {
    if (!matches[j]) return;
    results.hidden = true;
    q.blur();
    q.value = '';
    onSelect(matches[j].id);
  }
  q.oninput = search;
  q.onfocus = search;
  results.onclick = (e) => {
    let b = e.target.closest('button');
    if (b) choose(+b.dataset.item);
  };
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.search')) results.hidden = true;
  });
  q.onkeydown = (e) => {
    if (e.key === 'Enter') choose(index);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!matches.length) return;
      results.children[index].classList.remove('current');
      index = (index + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length;
      results.children[index].classList.add('current');
      results.children[index].scrollIntoView({ block: 'nearest' });
    }
  };

  return () => {
    if (!results.hidden) search();
  };
}
