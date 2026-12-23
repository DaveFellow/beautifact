// The only test file that binds the default port 9562. Its tests run one after another.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { attr, contains, textOf, type HtmlElement } from '../support/html.js';
import { planConfig } from '../support/open-design.js';
import { assetConfig } from '../support/page-assets.js';
import { LOGIN_SOURCE, makeProject, Page, pagePathFor } from '../support/project.js';
import { contentType, holdPort, send, startBfServe } from '../support/serve.js';
import { buildBfCommand, runBf, type BuiltCommand } from './support/bf-command.js';

/** Longest wait for the built command to print its line or to end. */
const PROCESS_MS = 20_000;

describe('The built bf serve', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('004-S08-T6.1 «A page is served»', { timeout: 60_000 }, async () => {
    // Test 004-S08-T6.1 «A page is served»: stdout is one line with `http://127.0.0.1:9562/`, and stderr is empty. The page gives 200, `text/html`, and the file's bytes. The process runs until the test kills it.
    const project = makeProject({ 'specs/auth/spec.md': LOGIN_SOURCE }, planConfig());
    const built = runBf(command, project.root, ['build', 'specs/auth/spec.md']);
    expect(built.status, built.stderr).toBe(0);
    const bytes = project.bytes(pagePathFor('specs/auth/spec.md'));
    expect(bytes, 'the built page').toBeDefined();

    const server = startBfServe(command, project.root);
    await server.lineOrEnd(PROCESS_MS);

    expect(server.stderr()).toBe('');
    expect(server.stdout()).toBe('serving http://127.0.0.1:9562/ (press Ctrl+C to stop)\n');
    const reply = await send(9562, { target: '/docs/specs/auth/spec.html' });
    expect(reply.status).toBe(200);
    expect(contentType(reply)).toBe('text/html');
    expect(reply.body).toEqual(bytes);
    expect(await server.exit(500), 'the process keeps running').toBe('still running');
    expect(server.stdout()).toBe('serving http://127.0.0.1:9562/ (press Ctrl+C to stop)\n');
    expect(server.stderr()).toBe('');
  });

  it('004-S08-T6.2 «Port is taken»', { timeout: 60_000 }, async () => {
    // Test 004-S08-T6.2 «Port is taken»: The process ends by itself with exit code 1. stderr is one line that names `9562`, and stdout is empty.
    const project = makeProject({}, planConfig());
    await holdPort(9562);

    const server = startBfServe(command, project.root);
    const status = await server.exit(PROCESS_MS);

    expect(status).toBe(1);
    expect(server.stderr()).toBe('E-port: port 9562 is already in use\n');
    expect(server.stdout()).toBe('');
  });

  it('004-S08-T6.3 «Page opens from disk»', { timeout: 60_000 }, () => {
    // Test 004-S08-T6.3 «Page opens from disk»: The body shows «Login lockout», `m4q1` has `data-route`, and `k7m2` has `data-depends="m4q1"`. The script source is `../../assets/start.js`, and no `href` or `src` starts with `/`.
    const config = planConfig();
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, config);
    project.write('beautifact/config.json', assetConfig({ assets: ['assets/start.js', 'https://cdn.example/lib.js'] }).text);

    const built = runBf(command, project.root, ['build', 'docs/login.md']);
    expect(built.status, built.stderr).toBe(0);

    const page = new Page(readFileSync(project.path(pagePathFor('docs/login.md')), 'utf8'), config);
    const bodies = page.elements().filter((element) => element.tag === 'body');
    expect(bodies, 'the body element').toHaveLength(1);
    const body = bodies[0] as HtmlElement;
    expect(textOf(body)).toContain('Login lockout');
    for (const id of ['m4q1', 'k7m2']) expect(contains(body, page.get(id)), `the body holds ${id}`).toBe(true);
    expect(page.get('m4q1').attrs.has('data-route'), 'm4q1 carries data-route').toBe(true);
    expect(attr(page.get('k7m2'), 'data-depends'), 'data-depends of k7m2').toBe('m4q1');
    const sources = page
      .elements()
      .filter((element) => element.tag === 'script')
      .map((element) => attr(element, 'src'))
      .filter((source) => source !== undefined);
    expect(sources).toContain('../../assets/start.js');
    const rooted = page.elements().flatMap((element) =>
      ['href', 'src']
        .filter((name) => (attr(element, name) ?? '').startsWith('/'))
        .map((name) => `${element.tag} ${name}=${attr(element, name) ?? ''}`),
    );
    expect(rooted).toEqual([]);
  });
});
