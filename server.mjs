import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const pdfJsAssets = new Map([
  ['public/vendor/pdfjs/pdf.min.mjs', path.join(root, 'node_modules', 'pdfjs-dist', 'build', 'pdf.min.mjs')],
  ['public/vendor/pdfjs/pdf.worker.min.mjs', path.join(root, 'node_modules', 'pdfjs-dist', 'build', 'pdf.worker.min.mjs')],
]);
const types = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};
const securityHeaders = {
  'Content-Security-Policy': "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' https://esm.sh; style-src 'self' 'unsafe-inline'; img-src 'self' https://xkaghmlpzfwgsyuqkfig.supabase.co; connect-src 'self' https://xkaghmlpzfwgsyuqkfig.supabase.co https://esm.sh; font-src 'self'; worker-src 'self' blob:",
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
};

export function createStaticServer() {
  return createServer((request, response) => {
    for (const [name, value] of Object.entries(securityHeaders)) response.setHeader(name, value);
    if (!['GET', 'HEAD'].includes(request.method ?? '')) {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end('Method not allowed');
      return;
    }

    const pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
    let requestedPath;
    try {
      requestedPath = decodeURIComponent(pathname);
    } catch {
      response.writeHead(400).end('Invalid URL');
      return;
    }

    const relativePath = requestedPath === '/' ? 'index.html' : requestedPath.replace(/^\/+/, '');
    const filePath = pdfJsAssets.get(relativePath) ?? path.resolve(root, relativePath);
    if (filePath !== root && !filePath.startsWith(`${root}${path.sep}`)) {
      response.writeHead(403).end('Forbidden');
      return;
    }

    const jsRoot = path.join(root, 'js');
    const publicRoot = path.join(root, 'public');
    const isWithin = (directory) => filePath.startsWith(`${directory}${path.sep}`);
    const isPublicFile = pdfJsAssets.has(relativePath)
      || [path.join(root, 'index.html'), path.join(root, 'styles.css')].includes(filePath)
      || isWithin(jsRoot)
      || isWithin(publicRoot);
    if (!isPublicFile) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
      return;
    }

    try {
      if (!statSync(filePath).isFile()) throw new Error('Not a file');
    } catch {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
      return;
    }

    const headers = {
      'Cache-Control': 'no-store',
      'Content-Type': types[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream',
    };
    if (request.method === 'HEAD') {
      response.writeHead(200, headers).end();
      return;
    }
    response.writeHead(200, headers);
    createReadStream(filePath).pipe(response);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 3000);
  const server = createStaticServer();
  server.listen(port, '127.0.0.1', () => {
    console.log(`NACOS static app: http://127.0.0.1:${port}`);
  });
}
