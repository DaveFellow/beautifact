// Projects with a `route` in their config, and the checks on the addresses `bf serve` gives their pages. Test support only.
import { expect } from 'vitest';
import { makeProject, type Project } from './project.js';
import { contentType, freePort, runServe, send, trapListen } from './serve.js';
import type { SplitRun } from './split-run.js';

/** A config whose line 4 holds `route` with the given JSON text. */
export function routeConfig(route: string): string {
  return ['{', '  "mode": "manual",', '  "watch": [],', `  "route": ${route}`, '}', ''].join('\n');
}

/** The file of the page `name`, from the project root. */
export function pageFile(name: string): string {
  return `beautifact/docs/${name}.html`;
}

/** A project that holds each named page with its own text. With a `route`, its config sets it. */
export function routeProject(route: string | undefined, names: string[], files: Record<string, string> = {}): Project {
  const pages = Object.fromEntries(names.map((name) => [pageFile(name), `<!doctype html><p>PAGE-TEXT of ${name}</p>\n`]));
  const project = makeProject({ ...pages, ...files });
  if (route !== undefined) project.write('beautifact/config.json', routeConfig(JSON.stringify(route)));
  return project;
}

export interface Running {
  port: number;
  run: SplitRun;
}

/** Starts one `bf serve` per call in the test's process, so a test can have several. Call it at most once in a test. */
export function servers(): (project: Project) => Promise<Running> {
  const listen = trapListen();
  let started = 0;
  return async (project) => {
    const port = await freePort();
    const run = await runServe(project, ['serve', '--port', String(port)]);
    started += 1;
    expect({ code: run.code, err: run.err }, `bf serve --port ${port}`).toEqual({ code: 0, err: [] });
    expect(listen.servers, 'servers that listen').toHaveLength(started);
    return { port, run };
  };
}

/** Asserts that `address` gives 200 with the bytes of `file`. */
export async function expectPage(port: number, address: string, project: Project, file: string): Promise<void> {
  const bytes = project.bytes(file);
  expect(bytes, `${file} exists`).toBeDefined();
  const reply = await send(port, { target: address });
  expect(reply.status, `GET ${address}`).toBe(200);
  expect(reply.body.toString('utf8'), `GET ${address}`).toBe(bytes?.toString('utf8'));
}

/** Asserts «leads to»: status 302 with exactly `to` in `Location`, and then 200 with the bytes of `file` at `to`. */
export async function expectLeadsTo(port: number, from: string, to: string, project: Project, file: string): Promise<void> {
  const reply = await send(port, { target: from });
  expect({ status: reply.status, location: reply.headers.location }, `GET ${from}`).toEqual({ status: 302, location: to });
  await expectPage(port, to, project, file);
}

/** Requests `target` and follows each redirect, at most 5. Returns the last reply. */
export async function follow(port: number, target: string): Promise<{ status: number; body: string; type: string | undefined }> {
  let at = target;
  let reply = await send(port, { target: at });
  for (let count = 0; count < 5 && reply.status >= 300 && reply.status < 400; count += 1) {
    const next = new URL(reply.headers.location ?? '', `http://127.0.0.1:${port}${at}`);
    at = `${next.pathname}${next.search}`;
    reply = await send(port, { target: at });
  }
  return { status: reply.status, body: reply.body.toString('utf8'), type: contentType(reply) };
}
