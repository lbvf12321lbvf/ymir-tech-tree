// GitHub Pages serves the original modules. Only the optional offline copy
// bundles code and embeds images so it also works from a file:// URL.
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const images = new Map();
function embed(value) {
  if (typeof value !== 'string' || !value.startsWith('assets/')) return value;
  if (!images.has(value)) throw Error('Unresolved image ' + value);
  return images.get(value);
}
const bundle = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  write: false,
  target: 'es2022',
  charset: 'utf8',
  minify: true,
  plugins: [
    {
      name: 'offline-images',
      setup(build) {
        build.onLoad({ filter: /\.json$/ }, async ({ path }) => {
          const raw = await readFile(path, 'utf8');
          for (const [url] of raw.matchAll(/assets\/[\w/-]+\.(?:png|webp)/g)) {
            if (!images.has(url))
              images.set(
                url,
                'data:image/' +
                  url.split('.').pop() +
                  ';base64,' +
                  (await readFile(resolve(url))).toString('base64'),
              );
          }
          return {
            loader: 'json',
            contents: JSON.stringify(JSON.parse(raw), (_, value) => embed(value)),
          };
        });
      },
    },
  ],
});
let html = (await readFile('index.html', 'utf8'))
  .replace(/<script type="importmap">[\s\S]*?<\/script>/, '')
  .replace(/<link rel="modulepreload" [^>]*>/g, '');
html = html.replace(
  /href="\.\/(assets\/[^"]+\.(?:png|webp))"/g,
  (_, url) => 'href="' + embed(url) + '"',
);
// Keep the footer icons available without a connection.
for (const [tag, path] of html.matchAll(/src="\.\/(assets\/links\/[a-z]+\.svg)"/g)) {
  const icon = await readFile(path);
  html = html.replace(tag, 'src="data:image/svg+xml;base64,' + icon.toString('base64') + '"');
}
for (const [tag, path] of html.matchAll(
  /<link\s+rel="stylesheet"\s+href="\.\/(styles\/[\w-]+\.css)(?:\?v=\d+)?"\s*\/?>/g,
)) {
  const css = await readFile(path, 'utf8');
  html = html.replace(tag, () => '<style>' + css + '</style>');
}
html = html.replace(
  /<script type="module" src="\.\/src\/main\.js(?:\?v=\d+)?"><\/script>/,
  () => '<script>' + bundle.outputFiles[0].text + '</script>',
);
// Offline SVG symbols share the document's ID space with toolbar buttons.
const symbols = (await readFile('assets/ui.svg', 'utf8')).replaceAll(
  '<symbol id="',
  '<symbol id="art-',
);
html = html
  .replaceAll('./assets/ui.svg#', '#art-')
  .replace(
    '<body>',
    () =>
      '<body>' +
      symbols.replace(
        '<svg ',
        '<svg aria-hidden="true" style="position:absolute;width:0;height:0" ',
      ),
  );
if (!html.includes('<script>') || html.includes('rel="stylesheet"'))
  throw Error('Check offline entry points');
await mkdir('dist', { recursive: true });
await writeFile('dist/Ymir-Tech-Tree.html', html);
console.log('Built dist/Ymir-Tech-Tree.html with', images.size, 'images');
