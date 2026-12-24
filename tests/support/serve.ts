// Starts `bf serve` in the test's process or as a built command, and sends raw HTTP requests to it. Test support only.
import { ChildProcess, spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import { expect, onTestFinished } from 'vitest';
import type { BuiltCommand } from '../e2e/support/bf-command.js';
import type { Project } from './project.js';
import { runSplit, type SplitRun } from './split-run.js';

type Listen = (this: net.Server, ...args: unknown[]) => net.Server;

const serverPrototype = net.Server.prototype as unknown as Record<'listen', Listen>;
/** The real `listen`, taken before any test wraps it. */
const realListen: Listen = serverPrototype.listen;

/** Longest wait for `main` to return and for a response, so a server that never starts fails on an assertion. */
const DEADLINE_MS = 5_000;

export interface ListenTrap {
  /** Every server that called `listen`. */
  servers: net.Server[];
  /** The port each `listen` call asked for, in call order. */
  requested: number[];
  /** The port each server is really bound to, whatever its `address()` reports. */
  boundPorts: () => number[];
}

export interface ListenOptions {
  /** Binds nothing and fails each `listen` call with this error code. */
  fail?: 'EADDRINUSE' | 'EACCES';
  /** A call for port 80 binds a free port instead, and `address()` still reports 80. */
  swapPort80?: boolean;
}

function requestedPort(first: unknown): number {
  if (typeof first === 'object' && first !== null) return Number((first as { port?: unknown }).port);
  return Number(first);
}

function withFreePort(args: unknown[]): unknown[] {
  const [first, ...rest] = args;
  if (typeof first === 'object' && first !== null) return [{ ...first, port: 0 }, ...rest];
  return [0, ...rest];
}

/**
 * Wraps `net.Server.prototype.listen`, calling through, and keeps each server. When the test ends, the wrapper is
 * removed and every kept server is closed with its connections. Call it at most once in a test.
 */
export function trapListen(options: ListenOptions = {}): ListenTrap {
  const servers: net.Server[] = [];
  const requested: number[] = [];
  const realAddresses: (() => ReturnType<net.Server['address']>)[] = [];
  const sockets = new Set<net.Socket>();
  serverPrototype.listen = function wrapped(this: net.Server, ...args: unknown[]): net.Server {
    const port = requestedPort(args[0]);
    requested.push(port);
    servers.push(this);
    if (options.fail !== undefined) {
      const error = Object.assign(new Error(`listen ${options.fail}: 127.0.0.1:${port}`), {
        code: options.fail,
        syscall: 'listen',
        address: '127.0.0.1',
        port,
      });
      process.nextTick(() => this.emit('error', error));
      return this;
    }
    this.on('connection', (socket: net.Socket) => {
      sockets.add(socket);
    });
    const realAddress = this.address.bind(this);
    realAddresses.push(realAddress);
    if (options.swapPort80 === true && port === 80) {
      this.address = () => {
        const address = realAddress();
        return typeof address === 'object' && address !== null ? { ...address, port: 80 } : address;
      };
      return realListen.apply(this, withFreePort(args));
    }
    return realListen.apply(this, args);
  };
  onTestFinished(() => {
    serverPrototype.listen = realListen;
    for (const socket of sockets) socket.destroy();
    for (const server of servers) {
      if (server instanceof http.Server) server.closeAllConnections();
      if (server.listening) server.close();
    }
  });
  return {
    servers,
    requested,
    boundPorts: () =>
      realAddresses.map((realAddress) => {
        const address = realAddress();
        return typeof address === 'object' && address !== null ? address.port : 0;
      }),
  };
}

type Method = (this: unknown, ...args: unknown[]) => unknown;

const socketPrototype = net.Socket.prototype as unknown as Record<'connect', Method>;
const childPrototype = ChildProcess.prototype as unknown as Record<'spawn', Method>;

export interface OutgoingCount {
  /** `net.Socket.prototype.connect` calls in the test's process. */
  connects: number;
  /** `ChildProcess.prototype.spawn` calls in the test's process, those of the test itself included. */
  processes: number;
}

/**
 * Wraps `connect` and `spawn`, calling through, and counts the calls until the test ends. It does not use `vi.spyOn`,
 * which `restoreNetwork` would undo. From `trapNetwork` to `restoreNetwork` the trap replaces the `connect` wrapper
 * and records those calls itself.
 */
export function countOutgoing(): OutgoingCount {
  const count: OutgoingCount = { connects: 0, processes: 0 };
  const realConnect = socketPrototype.connect;
  const realSpawn = childPrototype.spawn;
  socketPrototype.connect = function counted(this: unknown, ...args: unknown[]): unknown {
    count.connects += 1;
    return realConnect.apply(this, args);
  };
  childPrototype.spawn = function counted(this: unknown, ...args: unknown[]): unknown {
    count.processes += 1;
    return realSpawn.apply(this, args);
  };
  onTestFinished(() => {
    socketPrototype.connect = realConnect;
    childPrototype.spawn = realSpawn;
  });
  return count;
}

/** A port that was free a moment ago: the one a server got by listening on port 0. */
export function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.once('listening', () => {
      const address = server.address();
      const port = typeof address === 'object' && address !== null ? address.port : 0;
      server.close(() => resolve(port));
    });
    realListen.call(server, 0, '127.0.0.1');
  });
}

/**
 * Holds a port on `127.0.0.1` with a server that answers 200 «held», until the test ends.
 * Without an argument the port is a free one. Resolves with the held port.
 */
export function holdPort(port = 0): Promise<number> {
  const server = http.createServer((_request, response) => {
    response.end('held');
  });
  onTestFinished(() => {
    server.closeAllConnections();
    if (server.listening) server.close();
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.once('listening', () => {
      const address = server.address();
      resolve(typeof address === 'object' && address !== null ? address.port : 0);
    });
    realListen.call(server, port, '127.0.0.1');
  });
}

/** Runs `bf <argv…>` in the test's process. A run that does not return in time resolves with the code -1. */
export async function runServe(project: Project, argv: string[]): Promise<SplitRun> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<SplitRun>((resolve) => {
    timer = setTimeout(() => {
      const line = `bf ${argv.join(' ')} did not return`;
      resolve({ code: -1, out: [], err: [line], lines: [line] });
    }, DEADLINE_MS);
  });
  try {
    return await Promise.race([runSplit(project, argv), late]);
  } finally {
    clearTimeout(timer);
  }
}

export interface Served {
  /** The port to send requests to. */
  port: number;
  /** The port given to `--port`. */
  asked: number;
  run: SplitRun;
  listen: ListenTrap;
}

/**
 * Runs `bf serve --port <port>` in the test's process and asserts that it returned 0 with one server listening.
 * The server is closed when the test ends. With `port` 80, a free port is bound instead.
 */
export async function startServe(project: Project, port?: number): Promise<Served> {
  const asked = port ?? (await freePort());
  const listen = trapListen({ swapPort80: true });
  const run = await runServe(project, ['serve', '--port', String(asked)]);
  expect({ code: run.code, err: run.err }, `bf serve --port ${asked}`).toEqual({ code: 0, err: [] });
  expect(listen.servers, 'servers that listen').toHaveLength(1);
  return { port: asked === 80 ? (listen.boundPorts()[0] ?? 0) : asked, asked, run, listen };
}

export interface Request {
  method?: string;
  /** The request target, sent exactly as given. */
  target: string;
  /** The `Host` value. Left out, it is `127.0.0.1:<port>`. `null` sends no `Host` header. */
  host?: string | null;
  version?: '1.0' | '1.1';
  body?: string;
  /** More headers, sent after `Host` in the given order. An empty value sends the name alone. */
  headers?: Record<string, string>;
}

export interface Reply {
  /** The status code, or 0 when no response came. */
  status: number;
  /** Header names are lower case. */
  headers: Record<string, string>;
  /** Every byte after the header block, with chunked framing removed. */
  body: Buffer;
}

function dechunk(data: Buffer): Buffer {
  const parts: Buffer[] = [];
  let at = 0;
  while (at < data.length) {
    const end = data.indexOf('\r\n', at);
    if (end < 0) break;
    const size = Number.parseInt(data.subarray(at, end).toString('latin1'), 16);
    if (!(size > 0)) break;
    parts.push(data.subarray(end + 2, end + 2 + size));
    at = end + 2 + size + 2;
  }
  return Buffer.concat(parts);
}

function parseReply(data: Buffer): Reply {
  const end = data.indexOf('\r\n\r\n');
  if (end < 0) return { status: 0, headers: {}, body: Buffer.alloc(0) };
  const [statusLine = '', ...fields] = data.subarray(0, end).toString('latin1').split('\r\n');
  const headers: Record<string, string> = {};
  for (const field of fields) {
    const colon = field.indexOf(':');
    headers[field.slice(0, colon).toLowerCase()] = field.slice(colon + 1).trim();
  }
  const rest = data.subarray(end + 4);
  const chunked = (headers['transfer-encoding'] ?? '').includes('chunked') && rest.length > 0;
  return { status: Number(statusLine.split(' ')[1]), headers, body: chunked ? dechunk(rest) : rest };
}

/** Sends one request on its own connection through a raw socket, so nothing rewrites the target or the headers. */
export function send(port: number, request: Request): Promise<Reply> {
  const { method = 'GET', target, host = `127.0.0.1:${port}`, version = '1.1', body, headers = {} } = request;
  const lines = [`${method} ${target} HTTP/${version}`];
  if (host !== null) lines.push(host === '' ? 'Host:' : `Host: ${host}`);
  for (const [name, value] of Object.entries(headers)) lines.push(value === '' ? `${name}:` : `${name}: ${value}`);
  lines.push('Connection: close');
  if (body !== undefined) lines.push(`Content-Length: ${Buffer.byteLength(body)}`);
  const text = `${lines.join('\r\n')}\r\n\r\n${body ?? ''}`;
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    const socket = net.connect(port, '127.0.0.1');
    const timer = setTimeout(() => socket.destroy(), DEADLINE_MS);
    socket.once('connect', () => {
      socket.write(text);
    });
    socket.on('data', (chunk: Buffer) => {
      chunks.push(chunk);
      // A CONNECT answer has no body, and its connection may stay open.
      if (method === 'CONNECT' && Buffer.concat(chunks).includes('\r\n\r\n')) socket.destroy();
    });
    socket.on('error', () => {
      // `close` follows and resolves with what arrived.
    });
    socket.once('close', () => {
      clearTimeout(timer);
      resolve(parseReply(Buffer.concat(chunks)));
    });
  });
}

/** The content type without its parameters. */
export function contentType(reply: Reply): string | undefined {
  return reply.headers['content-type']?.split(';')[0]?.trim();
}

export interface ServeProcess {
  stdout: () => string;
  stderr: () => string;
  running: () => boolean;
  /** Resolves when the process printed a whole line to its standard output or ended, or after `ms`. */
  lineOrEnd: (ms: number) => Promise<void>;
  /** The exit code once the process ends by itself, or `'still running'` after `ms`. */
  exit: (ms: number) => Promise<number | null | 'still running'>;
}

/** Starts the built `bf serve <args…>` in `cwd`. The process is killed when the test ends. */
export function startBfServe(command: BuiltCommand, cwd: string, args: string[] = []): ServeProcess {
  const child = spawn(process.execPath, [command.bin, 'serve', ...args], { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = '';
  let stderr = '';
  let ended = false;
  child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
    stdout += chunk;
  });
  child.stderr.setEncoding('utf8').on('data', (chunk: string) => {
    stderr += chunk;
  });
  const closed = new Promise<number | null>((resolve) => {
    child.once('close', (status) => {
      ended = true;
      resolve(status);
    });
  });
  onTestFinished(async () => {
    if (!ended) child.kill();
    await closed;
  });
  const within = <T>(ms: number, wanted: Promise<T>): Promise<T | 'still running'> => {
    let timer: NodeJS.Timeout | undefined;
    const late = new Promise<'still running'>((resolve) => {
      timer = setTimeout(() => resolve('still running'), ms);
    });
    return Promise.race([wanted, late]).finally(() => clearTimeout(timer));
  };
  return {
    stdout: () => stdout,
    stderr: () => stderr,
    running: () => !ended,
    lineOrEnd: async (ms) => {
      const line = new Promise<void>((resolve) => {
        const check = (): void => {
          if (stdout.includes('\n')) resolve();
        };
        child.stdout.on('data', check);
        check();
      });
      await within(ms, Promise.race([line, closed]));
    },
    exit: (ms) => within(ms, closed),
  };
}
