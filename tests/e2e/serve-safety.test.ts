import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest';
import { attr } from '../support/html.js';
import { makeProject, Page, pagePathFor, SHARED_CONFIG } from '../support/project.js';
import { freePort, send, startBfServe } from '../support/serve.js';
import { buildBfCommand, runBf, type BuiltCommand } from './support/bf-command.js';

/** Longest wait for the built command to print its line. */
const PROCESS_MS = 20_000;
const SWAP_PRELOAD = new URL('../support/swap-preload.mjs', import.meta.url).href;

const dest = (value: string): { headers: Record<string, string> } => ({ headers: { 'Sec-Fetch-Dest': value } });

describe('The built bf serve: server safety', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('008-S06-T1.1 «Script cannot read another page»', { timeout: 60_000 }, async () => {
    // Test 008-S06-T1.1 «Script cannot read another page»: each is refused; the same page with dest `document` gives 200
    const project = makeProject(
      {
        'docs/secret.md': '## Secret\n<!-- bf:sec s3cr -->\nSECRET-PAGE\n',
        'docs/other.md': '## Other\n<!-- bf:sec 0th3 -->\nNothing to hide.\n',
      },
      { ...SHARED_CONFIG, watch: ['docs/*.md', 'SECRET-CONFIG/*.md'] },
    );
    const built = runBf(command, project.root, ['build', 'docs/secret.md', 'docs/other.md']);
    expect(built.status, built.stderr).toBe(0);
    const port = await freePort();
    const server = startBfServe(command, project.root, ['--port', String(port)]);
    await server.lineOrEnd(PROCESS_MS);
    expect(server.stderr()).toBe('');

    const protectedFiles: [string, string][] = [
      ['/docs/docs/secret.html', 'SECRET-PAGE'],
      ['/history/docs/secret.md/v0001.md', 'SECRET-PAGE'],
      ['/config.json', 'SECRET-CONFIG'],
    ];
    for (const [target, marker] of protectedFiles) {
      expect(project.text(`beautifact${target}`), `${target} holds its marker`).toContain(marker);

      const reply = await send(port, { target, ...dest('empty') });

      expect(reply.status, target).toBe(404);
      expect(reply.body.toString('utf8'), target).not.toContain(marker);
    }
    const opened = await send(port, { target: '/docs/docs/secret.html', ...dest('document') });
    expect(opened.status).toBe(200);
    expect(opened.body.toString('utf8')).toContain('SECRET-PAGE');
  });

  it('008-S06-T1.6 «Opening a page still works»', { timeout: 60_000 }, async () => {
    // Test 008-S06-T1.6 «Opening a page still works»: the page gives 200 with the opener header; each style and script gives 200, and both assets are among them
    const config = { ...SHARED_CONFIG, assets: ['assets/start.js', 'app.css'] };
    const project = makeProject(
      {
        'docs/login.md': '## Login\n<!-- bf:sec m4q1 -->\nUsers sign in with email.\n',
        'beautifact/assets/start.js': 'document.title;\n',
        'beautifact/app.css': 'p { margin: 0; }\n',
      },
      config,
    );
    const built = runBf(command, project.root, ['build', 'docs/login.md']);
    expect(built.status, built.stderr).toBe(0);
    const port = await freePort();
    const server = startBfServe(command, project.root, ['--port', String(port)]);
    await server.lineOrEnd(PROCESS_MS);
    expect(server.stderr()).toBe('');
    const address = `http://127.0.0.1:${port}/docs/docs/login.html`;

    const opened = await send(port, { target: new URL(address).pathname, ...dest('document') });

    expect(opened.status).toBe(200);
    expect(opened.headers['cross-origin-opener-policy']).toBe('noopener-allow-popups');
    expect(opened.body).toEqual(project.bytes(pagePathFor('docs/login.md')));
    const wanted: [string, string][] = [];
    for (const element of new Page(opened.body.toString('utf8'), config).elements()) {
      const src = element.tag === 'script' ? attr(element, 'src') : undefined;
      const href = element.tag === 'link' && attr(element, 'rel') === 'stylesheet' ? attr(element, 'href') : undefined;
      if (src !== undefined) wanted.push([src, 'script']);
      if (href !== undefined) wanted.push([href, 'style']);
    }
    const local = wanted
      .map(([url, kind]): [URL, string] => [new URL(url, address), kind])
      .filter(([url]) => url.host === `127.0.0.1:${port}`);
    expect(local.map(([url]) => url.pathname)).toEqual(expect.arrayContaining(['/assets/start.js', '/app.css']));
    for (const [url, kind] of local) {
      const reply = await send(port, { target: url.pathname, ...dest(kind) });

      expect(reply.status, url.pathname).toBe(200);
    }
  });

  // Windows has no `mkfifo`.
  it.skipIf(process.platform === 'win32')('008-S06-T2.4 «File swapped after the check»', { timeout: 60_000 }, async () => {
    // Test 008-S06-T2.4 «File swapped after the check»: status 404 within 5 s, and another page then gives 200
    const project = makeProject({
      'beautifact/docs/a.html': '<p>inside page</p>\n',
      'beautifact/docs/b.html': '<p>second page</p>\n',
    });
    const done = project.path('swap-done');
    const port = await freePort();
    const child = spawn(process.execPath, ['--import', SWAP_PRELOAD, command.bin, 'serve', '--port', String(port)], {
      cwd: project.root,
      env: { ...process.env, BF_SWAP_PIPE: project.path('beautifact/docs/a.html'), BF_SWAP_DONE: done },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const closed = new Promise<void>((resolve) => {
      child.once('close', () => resolve());
    });
    onTestFinished(async () => {
      // A read that waits on the pipe holds back a normal stop.
      child.kill('SIGKILL');
      await closed;
    });
    let stdout = '';
    const started = new Promise<void>((resolve) => {
      child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
        stdout += chunk;
        if (stdout.includes('\n')) resolve();
      });
    });
    await Promise.race([started, closed]);
    expect(stdout).toContain(`http://127.0.0.1:${port}/`);

    // `send` gives up after 5 s with the status 0.
    const swapped = await send(port, { target: '/docs/a.html' });
    const second = await send(port, { target: '/docs/b.html' });

    expect(existsSync(done), 'the swap ran').toBe(true);
    expect(swapped.status).toBe(404);
    expect(second.status, 'another page').toBe(200);
  });
});
