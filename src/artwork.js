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
