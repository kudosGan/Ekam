import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.map': 'application/json',
};

/** Returns a request handler serving a built SPA from `dir`, or null if the folder doesn't exist. */
export function createStaticHandler(dir) {
  const root = resolve(dir);
  if (!existsSync(join(root, 'index.html'))) return null;

  return (req, res) => {
    const pathname = decodeURIComponent((req.url ?? '/').split('?')[0]);
    let file = normalize(join(root, pathname));
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403).end();
      return;
    }
    const isFile = existsSync(file) && statSync(file).isFile();
    if (!isFile) file = join(root, 'index.html'); // SPA fallback
    const headers = { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream' };
    if (file.includes(`${sep}assets${sep}`)) headers['Cache-Control'] = 'public, max-age=31536000, immutable';
    res.writeHead(200, headers);
    createReadStream(file).pipe(res);
  };
}
