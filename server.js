'use strict';

/*
 * Minimal static file server for the MOBILE PLANET storefront.
 * Serves the existing index.html / style.css / script.js unchanged.
 * No dependencies: only Node core modules.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ROOT = __dirname;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8'
};

function send(res, status, body, headers) {
  res.writeHead(status, Object.assign({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin'
  }, headers || {}));
  if (body === null) {
    res.end();
    return;
  }
  res.end(body);
}

function resolveFile(urlPath) {
  // Decode, strip query/hash and normalise so nothing escapes ROOT.
  let pathname;
  try {
    pathname = decodeURIComponent(urlPath.split('?')[0].split('#')[0]);
  } catch (err) {
    return null;
  }
  if (pathname === '/' || pathname === '') pathname = '/index.html';

  const target = path.normalize(path.join(ROOT, pathname));
  if (target !== ROOT && !target.startsWith(ROOT + path.sep)) return null;
  return target;
}

const server = http.createServer(function (req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    send(res, 405, 'Method Not Allowed', { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD' });
    return;
  }

  const file = resolveFile(req.url || '/');
  if (!file) {
    send(res, 400, 'Bad Request', { 'Content-Type': 'text/plain; charset=utf-8' });
    return;
  }

  fs.stat(file, function (err, stats) {
    if (err || !stats.isFile()) {
      send(res, 404, '<!doctype html><meta charset="utf-8"><title>Not found</title><p>404 — Not found</p>', {
        'Content-Type': 'text/html; charset=utf-8'
      });
      return;
    }

    const ext = path.extname(file).toLowerCase();
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': stats.size,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600'
    };

    if (req.method === 'HEAD') {
      send(res, 200, null, headers);
      return;
    }

    fs.createReadStream(file)
      .on('error', function () {
        send(res, 500, 'Internal Server Error', { 'Content-Type': 'text/plain; charset=utf-8' });
      })
      .pipe(res.writeHead(200, headers) && res);
  });
});

server.listen(PORT, HOST, function () {
  console.log('MOBILE PLANET storefront listening on http://' + HOST + ':' + PORT);
});

function shutdown() {
  server.close(function () {
    process.exit(0);
  });
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
