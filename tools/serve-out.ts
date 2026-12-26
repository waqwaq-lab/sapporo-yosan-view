/**
 * 書き出した out/ を、GitHub Pages と同じ形の住所でこのパソコンだけに表示する（公開前の確認用。2026-12-26 追加）。
 * 使い方: npm run build のあとに npm start
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { BASE_PATH as BASE } from '../app/lib/site-url';

const ROOT = resolve('out');
const PORT = Number(process.env.PORT ?? 3100);
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.csv': 'text/csv; charset=utf-8',
  '.xml': 'application/xml', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};
const info = (path: string) => stat(path).catch(() => null);

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const notFound = async () => {
    res.writeHead(404, { 'Content-Type': TYPES['.html'] });
    res.end(await readFile(join(ROOT, '404.html')).catch(() => '404'));
  };
  let path: string;
  try { path = decodeURIComponent(url.pathname); } catch { return notFound(); }
  if (path !== BASE && !path.startsWith(`${BASE}/`)) return notFound();
  let file = resolve(join(ROOT, path.slice(BASE.length)));
  if (file !== ROOT && !file.startsWith(ROOT + sep)) return notFound();
  if ((await info(file))?.isDirectory()) {
    if (!path.endsWith('/')) { res.writeHead(301, { Location: `${url.pathname}/${url.search}` }); return res.end(); }
    file = join(file, 'index.html');
  }
  if (!(await info(file))?.isFile()) return notFound();
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
  res.end(await readFile(file));
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}${BASE}/`));
