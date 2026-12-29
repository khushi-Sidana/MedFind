'use strict';

/**
 * Local development & preview server for MedFind (zero external dependencies).
 * Invokes the exact same Web Standard Request/Response handler used by Netlify Functions,
 * backed by a local JSON file store (./data/medfind-store.json).
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createFileAdapter } = require('./lib/store');
const { createApiHandler } = require('./lib/handler');

const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_FILE = process.env.DATA_FILE
  ? path.resolve(__dirname, process.env.DATA_FILE)
  : path.join(__dirname, 'data', 'medfind-store.json');
const PORT = Number.parseInt(process.env.PORT || '3000', 10);
const HOST = process.env.HOST || '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

function applySecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(), microphone=(), payment=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
  );
}

function createLocalServer({ adapter = createFileAdapter(DATA_FILE), silent = false } = {}) {
  const apiHandler = createApiHandler(adapter, { cookieSecure: false });

  const server = http.createServer(async (req, res) => {
    applySecurityHeaders(res);
    const url = new URL(req.url || '/', `http://${req.headers.host || `localhost:${PORT}`}`);

    if (url.pathname.startsWith('/api/')) {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const bodyBuf = Buffer.concat(chunks);

      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (Array.isArray(v)) v.forEach(item => headers.append(k, item));
        else if (v !== undefined) headers.set(k, v);
      }

      const method = req.method || 'GET';
      const request = new Request(url.toString(), {
        method,
        headers,
        body: method === 'GET' || method === 'HEAD' ? undefined : bodyBuf
      });

      const response = await apiHandler(request);
      res.statusCode = response.status;
      response.headers.forEach((value, key) => {
        if (key.toLowerCase() === 'set-cookie') {
          res.setHeader('Set-Cookie', value);
        } else {
          res.setHeader(key, value);
        }
      });
      const out = Buffer.from(await response.arrayBuffer());
      res.end(out);
      return;
    }

    // Static files with path-traversal protection
    let decoded;
    try {
      decoded = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    } catch {
      res.writeHead(400);
      res.end('Bad Request');
      return;
    }
    const candidate = path.resolve(PUBLIC_DIR, `.${decoded}`);
    if (!candidate.startsWith(PUBLIC_DIR + path.sep) && candidate !== PUBLIC_DIR) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    let filePath = candidate;
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      if (!path.extname(decoded)) {
        filePath = path.join(PUBLIC_DIR, 'index.html');
      } else {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600'
    });
    res.end(fs.readFileSync(filePath));
  });

  if (!silent) {
    server.on('listening', () => {
      const addr = server.address();
      console.log(`MedFind running at http://localhost:${addr.port} (local store: ${DATA_FILE})`);
    });
  }

  return server;
}

if (require.main === module) {
  const server = createLocalServer();
  server.listen(PORT, HOST);
}

module.exports = { createLocalServer };
