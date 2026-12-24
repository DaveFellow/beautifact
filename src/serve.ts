// `bf serve`: serves the files of the tool directory to this machine only. It reads, and never writes or calls out.
import { constants } from 'node:fs';
import { open, realpath, stat, type FileHandle } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join } from 'node:path';
import type { Duplex } from 'node:stream';
import { readRoute } from './config.js';
import { insideRoot, linkedPart } from './files.js';
import { addressOf, isFile, pageAt } from './route.js';

const TOOL_DIR = 'beautifact';
const ADDRESS = '127.0.0.1';
const HOST_NAMES = [ADDRESS, 'localhost'];
const DEFAULT_PORT = '9562';
const HIGHEST_PORT = 65_535;
/** A browser leaves this port out of the `Host` header. */
const HTTP_PORT = 80;
const ALLOWED = 'GET, HEAD';
/** Sent with every response, so that another website can neither load a file here nor guess its type. */
const SAFE_HEADERS = { 'cross-origin-resource-policy': 'same-origin', 'x-content-type-options': 'nosniff' };
/** Opening does not wait on a pipe and does not follow a link. Windows has neither flag, and `|` reads them as 0. */
const OPEN_FLAGS = constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW;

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

const contentType = (file: string): string => CONTENT_TYPES.get(extname(file).toLowerCase()) ?? UNKNOWN_TYPE;

/** Every file under these folders is sent only to a person who opens it. */
const CLOSED_FOLDERS = new Set(['history', 'features']);
/** A file of one of these types at the top of the tool directory is an asset that a page loads. */
const ASSET_TYPE = /^(?:image|font)\/|^text\/(?:css|javascript)|^application\/wasm$/;

/** The path a request target asks for, without its leading slash and its query. It throws for a bad escape. */
function requestedPath(target: string): string | undefined {
  if (!target.startsWith('/')) return undefined;
  const [encoded = ''] = target.split('?', 1);
  return decodeURIComponent(encoded).slice(1);
}

/** The query of a request target with its `?`, or nothing. */
function queryOf(target: string): string {
  const at = target.indexOf('?');
  return at < 0 ? '' : target.slice(at);
}

/** The file a path names under the tool directory, or undefined when it may not be served. */
async function servedFile(root: string, path: string): Promise<string | undefined> {
  // A trailing slash names a folder. On Windows a colon names a drive or a file stream, never a file.
  if (path.endsWith('/') || (process.platform === 'win32' && path.includes(':'))) return undefined;
  const inside = insideRoot(join(root, TOOL_DIR), path);
  if (inside === undefined) return undefined;
  const file = `${TOOL_DIR}/${inside}`;
  return (await linkedPart(root, file)) === undefined ? join(root, file) : undefined;
}

/**
 * True for a page, the history, a feature file, or a tool file, which a script or a frame may not get. `path` is the real
 * path under the tool directory, so another spelling of the request does not change the answer.
 */
function isClosed(path: string): boolean {
  const lower = path.toLowerCase();
  const [top = '', ...rest] = lower.split('/');
  if (rest.length === 0) return !ASSET_TYPE.test(contentType(top));
  return CLOSED_FOLDERS.has(top) || (top === 'docs' && extname(lower) === '.html');
}

/** True when a person opens the file, or the client is not a browser that says what the request is for. */
function isOpening(request: IncomingMessage): boolean {
  const destination = request.headers['sec-fetch-dest'];
  return destination === undefined || destination === 'document';
}

/**
 * Checks the file that was really opened, because the path can change after its first check. It gives the real path under
 * the tool directory and the size, or undefined when the opened file is not a regular file, is no longer the one at
 * `file`, or is outside the tool directory.
 */
async function openedFile(root: string, file: string, handle: FileHandle): Promise<{ path: string; size: number } | undefined> {
  const opened = await handle.stat({ bigint: true });
  const real = await realpath(file);
  const there = await stat(real, { bigint: true });
  if (!opened.isFile() || opened.dev !== there.dev || opened.ino !== there.ino) return undefined;
  // The tool folder is joined to the real root, so a tool folder that became a link leads outside of it.
  const path = insideRoot(join(await realpath(root), TOOL_DIR), real);
  return path === undefined ? undefined : { path, size: Number(opened.size) };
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

async function answer(root: string, route: string | undefined, port: number, request: IncomingMessage, response: ServerResponse): Promise<void> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return refuse(response, 405, { allow: ALLOWED });
  if (!isLocalHost(request, port)) return refuse(response, 404);
  let handle: FileHandle | undefined;
  try {
    const target = request.url ?? '';
    const path = requestedPath(target);
    if (path === undefined) return refuse(response, 404);
    let file = await servedFile(root, path);
    /** True when the request is the clean address of the page it gets. */
    let atAddress = false;
    // A folder or a device that is there from the start is never opened.
    if (file === undefined || !(await isFile(file))) {
      const page = route === undefined ? undefined : await pageAt(root, route, path);
      file = page === undefined ? undefined : await servedFile(root, page.file);
      if (file === undefined) return refuse(response, 404);
      atAddress = page?.clean === true;
    }
    handle = await open(file, OPEN_FLAGS);
    const found = await openedFile(root, file, handle);
    if (found === undefined) return refuse(response, 404);
    const closed = isClosed(found.path);
    if (closed && !isOpening(request)) return refuse(response, 404);
    // A page that was asked for by another path is at its clean address. The closed file rule above comes first.
    const address = route === undefined || atAddress ? undefined : await addressOf(root, route, found.path);
    if (address !== undefined) {
      response.writeHead(302, { location: `${address}${queryOf(target)}`, 'content-length': 0 }).end();
      return;
    }
    const body = request.method === 'HEAD' ? undefined : await handle.readFile();
    response.writeHead(200, {
      'content-type': contentType(file),
      'content-length': body?.length ?? found.size,
      // A reload shows the page that was just rebuilt. A browser keeps no copy of a closed file, which a script could read.
      'cache-control': closed && request.headers['sec-fetch-dest'] !== undefined ? 'no-store' : 'no-cache',
      // A closed file or a page is cut off from the window that opened it, so that window cannot read it.
      ...(closed || extname(found.path).toLowerCase() === '.html' ? { 'cross-origin-opener-policy': 'noopener-allow-popups' } : {}),
    });
    response.end(body);
  } catch {
    // A missing or unreadable file, a link at the path, or a path that does not decode.
    refuse(response, 404);
  } finally {
    await handle?.close().catch(() => undefined);
  }
}

/** Answers 405 on a connection that has no response object, and closes it. */
function refuseSocket(socket: Duplex): void {
  socket.on('error', () => socket.destroy());
  const safe = Object.entries(SAFE_HEADERS).map(([name, value]) => `${name}: ${value}\r\n`).join('');
  socket.end(`HTTP/1.1 405 Method Not Allowed\r\nallow: ${ALLOWED}\r\n${safe}content-length: 0\r\nconnection: close\r\n\r\n`, () => socket.destroy());
}

function listen(root: string, route: string | undefined, port: number): Promise<void> {
  const handle = (request: IncomingMessage, response: ServerResponse): void => {
    for (const [name, value] of Object.entries(SAFE_HEADERS)) response.setHeader(name, value);
    void answer(root, route, port, request, response);
  };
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

/** What `bf serve` prints: the URL it serves, or with `ok` false why it does not. */
export interface ServeStart {
  ok: boolean;
  line: string;
  /** The line that says why the config's `route` counts as none. */
  warning?: string;
}

/** Starts the server, which keeps running until the process is stopped. `value` is the text given to `--port`. */
export async function startServer(root: string, value: string = DEFAULT_PORT): Promise<ServeStart> {
  const port = /^\d+$/.test(value) ? Number(value) : 0;
  if (port < 1 || port > HIGHEST_PORT) return { ok: false, line: `E-port: "${value}" is not a port from 1 to ${HIGHEST_PORT}` };
  // Read once, so an unusable `route` is reported once, at the start.
  const { route, warning } = await readRoute(root);
  try {
    await listen(root, route, port);
  } catch (error) {
    const why = (error as NodeJS.ErrnoException).code === 'EADDRINUSE' ? 'is already in use' : 'cannot be used';
    return { ok: false, line: `E-port: port ${port} ${why}` };
  }
  const line = `serving http://${ADDRESS}:${port}/ (press Ctrl+C to stop)`;
  return { ok: true, line, ...(warning === undefined ? {} : { warning }) };
}
