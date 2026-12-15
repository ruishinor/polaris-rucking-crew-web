import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { pagePolicy, securityHeaders } from '../src/site.mjs';

const types = {
  '.js': 'text/javascript; charset=utf-8', '.png': 'image/png',
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.json': 'application/json; charset=utf-8',
};

export async function preview(directory = fileURLToPath(new URL('../dist/', import.meta.url))) {
  const rules = JSON.parse(await readFile(join(directory, 'redirects.json'), 'utf8'));
  const paths = new Map();
  async function index(folder, prefix = '') {
    for (const entry of await readdir(folder, { withFileTypes: true })) {
      const full = join(folder, entry.name);
      const url = prefix + '/' + entry.name;
      if (entry.isDirectory()) await index(full, url);
      if (entry.isFile()) paths.set(url, full);
    }
  }
  await index(directory);

  return createServer(async (request, response) => {
    const headers = { ...securityHeaders, 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' };
    if (!['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(405, { ...headers, Allow: 'GET, HEAD' }).end();
      return;
    }
    let path, query;
    try {
      if (!request.url.startsWith('/') || request.url.startsWith('//')) throw Error('Invalid path');
      const url = new URL(request.url, 'http://localhost');
      path = decodeURIComponent(url.pathname);
      query = url.search;
      if (/[\x00-\x1f\x7f\\]/.test(path)) throw Error('Invalid path');
    } catch {
      response.writeHead(400, headers).end();
      return;
    }
    let target = Object.hasOwn(rules.query, path + query) ? rules.query[path + query] : null;
    if (!target && Object.hasOwn(rules.paths, path)) target = rules.paths[path];
    if (!target && !path.endsWith('/') && paths.has(path + '/index.html')) target = path + '/';
    // Existing homepage IDs already resolve to Home. Avoid same-path redirects.
    if (target && target !== path) {
      response.writeHead(308, { ...headers, Location: target }).end();
      return;
    }
    const key = path.endsWith('/') ? path + 'index.html' : path;
    const file = paths.get(key);
    if (key === '/ruck-clubs/index.html') {
      headers['Content-Security-Policy'] = pagePolicy('/ruck-clubs/') + "; frame-ancestors 'none'";
    }
    const served = file ?? paths.get('/404.html');
    const extension = served.slice(served.lastIndexOf('.'));
    try {
      const body = await readFile(served);
      response.writeHead(file ? 200 : 404, { ...headers, 'Content-Type': types[extension], 'Content-Length': body.length });
      response.end(request.method === 'HEAD' ? undefined : body);
    } catch {
      response.writeHead(500, headers).end();
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: {
    port: { type: 'string' }, host: { type: 'string' }, strictPort: { type: 'boolean' },
  } });
  const port = Number(values.port ?? process.env.PORT ?? 3000);
  const host = values.host ?? process.env.POLARIS_PREVIEW_HOST ?? '127.0.0.1';
  const server = await preview();
  server.listen(port, host, () => console.log(`Polaris preview at http://${host}:${server.address().port}/`));
}
