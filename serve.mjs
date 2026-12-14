// Serves dist/ with a strict, hash-based Content-Security-Policy.
//   CSP=header       script-src 'self' + a hash for every inline script, as a response header (default)
//   CSP=header-data  the same policy plus data:
//   CSP=meta         the header policy, delivered as a <meta http-equiv> tag instead
//   CSP=none         no policy
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';

const dist = new URL('./dist/', import.meta.url).pathname;
const mode = process.env.CSP ?? 'header';
const port = Number(process.env.PORT ?? 4322);

async function htmlFiles(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await htmlFiles(path)));
    else if (path.endsWith('.html')) out.push(path);
  }
  return out;
}

const hashes = new Set();
for (const file of await htmlFiles(dist)) {
  const html = await readFile(file, 'utf8');
  for (const [, body] of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
    hashes.add(`'sha256-${createHash('sha256').update(body).digest('base64')}'`);
  }
}
const policy = `default-src 'self'; script-src 'self' ${mode === 'header-data' ? 'data: ' : ''}${[...hashes].join(' ')}; style-src 'self' 'unsafe-inline'`;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  let path = resolve(dist, `.${decodeURIComponent(url.pathname)}`);
  if (!path.startsWith(resolve(dist) + sep) && path !== resolve(dist)) return res.writeHead(403).end();
  if (url.pathname.endsWith('/')) path = join(path, 'index.html');
  try {
    let body = await readFile(path);
    const headers = { 'content-type': types[extname(path)] ?? 'application/octet-stream' };
    if (mode === 'header' || mode === 'header-data') headers['content-security-policy'] = policy;
    if (mode === 'meta' && path.endsWith('.html')) {
      body = body.toString().replace('<head>', `<head><meta http-equiv="content-security-policy" content="${policy}">`);
    }
    res.writeHead(200, headers).end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
}).listen(port, '127.0.0.1', () => console.log(`CSP=${mode} http://localhost:${port}`));
