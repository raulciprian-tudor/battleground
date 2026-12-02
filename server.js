// Local development server: serves public/ and routes /api/<name> to api/<name>.js.
// API handlers use the web-standard Request/Response signature (export function POST).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PUBLIC_DIR = join(ROOT, 'public');
const API_DIR = join(ROOT, 'api');
const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT) || 3000;
const MAX_BODY_BYTES = 10_000;

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

function send(res, status, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
}

function sendJson(res, status, data) {
  send(res, status, JSON.stringify(data), 'application/json; charset=utf-8');
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function handleApi(req, res, url) {
  const name = url.pathname.slice('/api/'.length);
  if (!/^[a-z0-9-]+$/.test(name)) return sendJson(res, 404, { error: 'Not found' });

  let handlers;
  try {
    handlers = await import(pathToFileURL(join(API_DIR, `${name}.js`)).href);
  } catch (err) {
    if (err.code === 'ERR_MODULE_NOT_FOUND') return sendJson(res, 404, { error: 'Not found' });
    throw err;
  }

  const handler = handlers[req.method];
  if (!handler) return sendJson(res, 405, { error: 'Method not allowed' });

  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  const body = hasBody ? await readBody(req) : undefined;
  if (body === null) return sendJson(res, 413, { error: 'Request too large' });

  const request = new Request(url, { method: req.method, headers: req.headers, body });
  const response = await handler(request);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}

async function handleStatic(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');

  const pathname = decodeURIComponent(url.pathname);
  const filePath = resolve(PUBLIC_DIR, `.${pathname === '/' ? '/index.html' : pathname}`);
  if (!filePath.startsWith(PUBLIC_DIR + sep)) return send(res, 404, 'Not found');

  try {
    const file = await readFile(filePath);
    send(res, 200, file, CONTENT_TYPES[extname(filePath)] ?? 'application/octet-stream');
  } catch {
    send(res, 404, 'Not found');
  }
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${HOST}:${PORT}`);
    if (url.pathname.startsWith('/api/')) await handleApi(req, res, url);
    else await handleStatic(req, res, url);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) sendJson(res, 500, { error: 'Something went wrong' });
    else res.end();
  }
}).listen(PORT, HOST, () => console.log(`Battleground running at http://localhost:${PORT}`));
