// `bf serve`: serves the files of the tool directory to this machine only. It reads, and never writes or calls out.
import { readFile, stat } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join } from 'node:path';
import type { Duplex } from 'node:stream';
import { insideRoot, linkedPart } from './files.js';

const TOOL_DIR = 'beautifact';
const ADDRESS = '127.0.0.1';
const HOST_NAMES = [ADDRESS, 'localhost'];
const DEFAULT_PORT = '9562';
const HIGHEST_PORT = 65_535;
/** A browser leaves this port out of the `Host` header. */
const HTTP_PORT = 80;
const ALLOWED = 'GET, HEAD';

const UNKNOWN_TYPE = 'application/octet-stream';
const CONTENT_TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.map', 'application/json; charset=utf-8'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.gif', 'image/gif'],
  ['.webp', 'image/webp'],
  ['.ico', 'image/x-icon'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2'],
  ['.ttf', 'font/ttf'],
  ['.otf', 'font/otf'],
  ['.wasm', 'application/wasm'],
]);

/** The file a request target names under the tool directory, or undefined when it may not be served. */
async function servedFile(root: string, target: string): Promise<string | undefined> {
  if (!target.startsWith('/')) return undefined;
  const [encoded = ''] = target.split('?', 1);
  // It throws for a bad escape, which the caller answers as a missing file.
  const path = decodeURIComponent(encoded).slice(1);
  // A trailing slash names a folder. On Windows a colon names a drive or a file stream, never a file.
  if (path.endsWith('/') || (process.platform === 'win32' && path.includes(':'))) return undefined;
  const inside = insideRoot(join(root, TOOL_DIR), path);
  if (inside === undefined) return undefined;
  const file = `${TOOL_DIR}/${inside}`;
  return (await linkedPart(root, file)) === undefined ? join(root, file) : undefined;
}

/** True when the request names this server: one `Host` header with a local name and the served port. */
function isLocalHost(request: IncomingMessage, port: number): boolean {
  const [host, ...more] = request.headersDistinct.host ?? [];
  if (host === undefined || more.length > 0) return false;
  const name = host.toLowerCase();
  return HOST_NAMES.some((local) => name === `${local}:${port}` || (port === HTTP_PORT && name === local));
}

function refuse(response: ServerResponse, status: number, headers: Record<string, string> = {}): void {
  response.writeHead(status, { ...headers, 'content-length': 0 }).end();
}

async function answer(root: string, port: number, request: IncomingMessage, response: ServerResponse): Promise<void> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return refuse(response, 405, { allow: ALLOWED });
  if (!isLocalHost(request, port)) return refuse(response, 404);
  try {
    const file = await servedFile(root, request.url ?? '');
    const info = file === undefined ? undefined : await stat(file);
    if (file === undefined || info?.isFile() !== true) return refuse(response, 404);
    const body = request.method === 'HEAD' ? undefined : await readFile(file);
    response.writeHead(200, {
      'content-type': CONTENT_TYPES.get(extname(file).toLowerCase()) ?? UNKNOWN_TYPE,
      'content-length': body?.length ?? info.size,
      // A reload shows the page that was just rebuilt.
      'cache-control': 'no-cache',
    });
    response.end(body);
  } catch {
    // A missing or unreadable file, or a path that does not decode.
    refuse(response, 404);
  }
}

/** Answers 405 on a connection that has no response object, and closes it. */
function refuseSocket(socket: Duplex): void {
  socket.on('error', () => socket.destroy());
  socket.end(`HTTP/1.1 405 Method Not Allowed\r\nallow: ${ALLOWED}\r\ncontent-length: 0\r\nconnection: close\r\n\r\n`, () => socket.destroy());
}

function listen(root: string, port: number): Promise<void> {
  const handle = (request: IncomingMessage, response: ServerResponse): void => void answer(root, port, request, response);
  // Node would answer 400 to a request with no `Host`; `isLocalHost` answers 404 instead.
  const server = createServer({ requireHostHeader: false }, handle);
  // Without this, Node answers 417 to an unknown `Expect` value before the method and the host are checked.
  server.on('checkExpectation', handle);
  server.on('connect', (_request, socket) => refuseSocket(socket));
  // Node's parser rejects a method word it does not know before there is a request.
  server.on('clientError', (error: NodeJS.ErrnoException, socket) => {
    if (error.code === 'HPE_INVALID_METHOD' && socket.writable) refuseSocket(socket);
    else socket.destroy();
  });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(port, ADDRESS, resolve);
  });
}

/** The one line `bf serve` prints: the URL it serves, or with `ok` false why it does not. */
export interface ServeStart {
  ok: boolean;
  line: string;
}

/** Starts the server, which keeps running until the process is stopped. `value` is the text given to `--port`. */
export async function startServer(root: string, value: string = DEFAULT_PORT): Promise<ServeStart> {
  const port = /^\d+$/.test(value) ? Number(value) : 0;
  if (port < 1 || port > HIGHEST_PORT) return { ok: false, line: `E-port: "${value}" is not a port from 1 to ${HIGHEST_PORT}` };
  try {
    await listen(root, port);
  } catch (error) {
    const why = (error as NodeJS.ErrnoException).code === 'EADDRINUSE' ? 'is already in use' : 'cannot be used';
    return { ok: false, line: `E-port: port ${port} ${why}` };
  }
  return { ok: true, line: `serving http://${ADDRESS}:${port}/ (press Ctrl+C to stop)` };
}
