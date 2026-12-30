// A dropped connection can interrupt several portraits at once. Stagger retries.
export function retryArtwork() {
  if (location.protocol === 'file:') return;
  const attempts = new WeakMap();
  document.addEventListener(
    'error',
    ({ target: img }) => {
      if (!(img instanceof HTMLImageElement) || !img.src.startsWith(location.origin + '/')) return;
      const attempt = attempts.get(img) || 0;
      if (attempt >= 3) return;
      attempts.set(img, attempt + 1);
      const src = img.src;
      setTimeout(
        () => {
          if (img.isConnected && img.src === src && !img.naturalWidth) img.src = src;
        },
        (300 + Math.random() * 800) * 2 ** attempt,
      );
    },
    true,
  );
}

// Fetch a few likely next images at low priority. Keep the queue small and
// replace stale suggestions when the pointer moves to another technology.
const warm = new Map();
let queued = [],
  active = 0;
function drain() {
  while (queued.length && active < 2) {
    const url = queued.shift();
    if (warm.has(url)) continue;
    const img = new Image();
    img.fetchPriority = 'low';
    img.decoding = 'async';
    warm.set(url, img);
    active++;
    img.onload = img.onerror = (e) => {
      active--;
      if (e.type === 'error') warm.delete(url);
      while (warm.size > 32) warm.delete(warm.keys().next().value);
      drain();
    };
    img.src = url;
  }
}
export function warmImages(urls) {
  const network = navigator.connection;
  if (location.protocol === 'file:' || network?.saveData || network?.effectiveType?.includes('2g'))
    return;
  queued = [...new Set(urls.filter(Boolean))].slice(0, 8);
  drain();
}

export function onIntent(element, prepare) {
  let timer;
  const stop = () => clearTimeout(timer);
  const start = () => {
    stop();
    timer = setTimeout(prepare, 100);
  };
  element.addEventListener('pointerenter', start);
  element.addEventListener('focus', start);
  element.addEventListener('pointerleave', stop);
  element.addEventListener('blur', stop);
  element.addEventListener('pointerdown', stop);
}

// Native lazy loading can fetch the entire roster within its distance
// threshold. Limit lookahead to approximately one row in the scroll area.
export function observeImages(grid) {
  const load = (img) => {
    img.src = img.dataset.src;
    delete img.dataset.src;
  };
  const observer =
    'IntersectionObserver' in window &&
    new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting || !target.dataset.src || !target.isConnected) continue;
          observer.unobserve(target);
          load(target);
        }
      },
      { root: grid, rootMargin: '150px 0px' },
    );
  return () => {
    if (observer) observer.disconnect();
    for (const img of grid.querySelectorAll('img[data-src]')) {
      if (observer) observer.observe(img);
      else load(img);
    }
  };
}
