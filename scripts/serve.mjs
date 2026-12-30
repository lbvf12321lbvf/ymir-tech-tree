import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { extname, resolve } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const types = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
};
export async function serve(port = 0) {
  const server = http.createServer(async (req, res) => {
    try {
      let path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      if (path === '/') path = '/index.html';
      if (
        !/^\/(?:index\.html|(?:assets|styles|data|src)\/[\w./-]+)$/.test(path) ||
        path.includes('..')
      )
        throw Error();
      const file = resolve(root, '.' + path);
      const type = types[extname(file)];
      if (!file.startsWith(root) || !type) throw Error();
      const contents = await readFile(file);
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
      res.end(contents);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
  });
  await new Promise((ok, fail) => server.once('error', fail).listen(port, '127.0.0.1', ok));
  return { server, url: 'http://127.0.0.1:' + server.address().port + '/' };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { url } = await serve(Number(process.env.PORT || 8080));
  console.log('Ymir Tech Tree', url);
}
