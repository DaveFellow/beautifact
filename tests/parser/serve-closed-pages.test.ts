import { describe, expect, it } from 'vitest';
import { makeProject, SHARED_CONFIG, type Project } from '../support/project.js';
import { send, startServe } from '../support/serve.js';

/** The marker each protected file holds, by its request target. */
const PROTECTED: Record<string, string> = {
  '/docs/secret.html': 'SECRET-PAGE',
  '/history/secret.md/v0001.md': 'SECRET-VERSION-SOURCE',
  '/history/secret.md/v0001.html': 'SECRET-VERSION-PAGE',
  '/features/secret.feature': 'SECRET-FEATURE',
  '/config.json': 'SECRET-CONFIG',
  '/ids.json': 'SECRET-IDS',
  '/build.log': 'SECRET-LOG',
};

/** A project that holds every protected file. The marker of the config is a watch pattern that matches nothing. */
function secretProject(): Project {
  const project = makeProject({}, { ...SHARED_CONFIG, watch: ['SECRET-CONFIG/*.md'] });
  for (const [target, marker] of Object.entries(PROTECTED)) {
    if (target !== '/config.json') project.write(`beautifact${target}`, `${marker}\n`);
  }
  return project;
}

const dest = (value: string): { headers: Record<string, string> } => ({ headers: { 'Sec-Fetch-Dest': value } });

describe('bf serve: pages closed to scripts', { timeout: 20_000 }, () => {
  it('008-S06-T1.2 «Script cannot read another page»', async () => {
    // Test 008-S06-T1.2 «Script cannot read another page»: each is refused
    const { port } = await startServe(secretProject());

    for (const method of ['GET', 'HEAD']) {
      for (const [target, marker] of Object.entries(PROTECTED)) {
        const reply = await send(port, { method, target, ...dest('empty') });

        expect(reply.status, `${method} ${target}`).toBe(404);
        expect(reply.body.toString('utf8'), `${method} ${target}`).not.toContain(marker);
      }
    }
  });

  it('008-S06-T1.3 «Frame cannot show another page»', async () => {
    // Test 008-S06-T1.3 «Frame cannot show another page»: each is refused
    const { port } = await startServe(secretProject());
    const values = ['iframe', 'frame', 'embed', 'object', 'fencedframe', 'script', 'style', 'image', 'worker', 'made-up', ''];

    for (const value of values) {
      const reply = await send(port, { target: '/docs/secret.html', ...dest(value) });

      expect(reply.status, `dest «${value}»`).toBe(404);
      expect(reply.body.toString('utf8'), `dest «${value}»`).not.toContain('SECRET-PAGE');
    }
  });

  it('008-S06-T1.4 «Opening a page still works»', async () => {
    // Test 008-S06-T1.4 «Opening a page still works»: status 200 with the exact bytes of each file
    const project = secretProject();
    const { port } = await startServe(project);

    for (const target of Object.keys(PROTECTED)) {
      const reply = await send(port, { target });

      expect(reply.status, target).toBe(200);
      expect(reply.body, target).toEqual(project.bytes(`beautifact${target}`));
    }
  });

  it('008-S06-T1.5 «Opening a page still works»', async () => {
    // Test 008-S06-T1.5 «Opening a page still works»: status 200 with the exact bytes; both `.html` replies have `cross-origin-opener-policy: noopener-allow-popups`
    const project = makeProject({
      'beautifact/docs/a.html': '<p>page</p>\n',
      'beautifact/history/a.md/v0001.html': '<p>version page</p>\n',
      'beautifact/history/a.md/v0001.md': '## Version\n',
      'beautifact/features/a.feature': 'Feature: A\n',
    });
    const { port } = await startServe(project);
    const targets = ['/docs/a.html', '/history/a.md/v0001.html', '/history/a.md/v0001.md', '/features/a.feature', '/config.json'];

    for (const target of targets) {
      const reply = await send(port, { target, ...dest('document') });

      expect(reply.status, target).toBe(200);
      expect(reply.body, target).toEqual(project.bytes(`beautifact${target}`));
      if (target.endsWith('.html')) expect(reply.headers['cross-origin-opener-policy'], target).toBe('noopener-allow-popups');
    }
  });

  it('008-S06-T1.7 «Script cannot read another page»', async () => {
    // Test 008-S06-T1.7 «Script cannot read another page»: each is refused, on every system
    const { port } = await startServe(secretProject());
    const targets = [
      '/DOCS/secret.html',
      '/docs/secret.HTML',
      '/Config.JSON',
      '/HISTORY/secret.md/v0001.md',
      '/docs//secret.html',
      '/./docs/secret.html',
      '/assets/../docs/secret.html',
      '/assets/%2e%2e/config.json',
      '/%64ocs/secret.html',
      '/docs/secret.html?x=.css',
      '/docs/secret.html.',
      '/config.json.',
    ];

    for (const target of targets) {
      const reply = await send(port, { target, ...dest('empty') });

      expect(reply.status, target).toBe(404);
      expect(reply.body.toString('utf8'), target).not.toContain('SECRET-');
    }
  });

  it('008-S06-T1.8 «Opening a page still works»', async () => {
    // Test 008-S06-T1.8 «Opening a page still works»: status 200 with the exact bytes of each file
    const project = makeProject({
      'beautifact/themes/default/a.css': 'body { color: red; }\n',
      'beautifact/node_modules/lib/index.js': 'export const lib = 1;\n',
      'beautifact/assets/a.png': new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00, 0xff]),
      'beautifact/assets/a.woff2': new Uint8Array([0x77, 0x4f, 0x46, 0x32, 0x00, 0xfe]),
      'beautifact/assets/data.json': '{ "a": 1 }\n',
      'beautifact/app.css': 'p { margin: 0; }\n',
      'beautifact/docs/x.js': 'const x = 1;\n',
    });
    const { port } = await startServe(project);
    const requests: [string, string][] = [
      ['/themes/default/a.css', 'style'],
      ['/node_modules/lib/index.js', 'script'],
      ['/assets/a.png', 'image'],
      ['/assets/a.woff2', 'font'],
      ['/app.css', 'style'],
      ['/docs/x.js', 'script'],
      ['/themes/default/a.css', 'empty'],
      ['/assets/data.json', 'empty'],
    ];

    for (const [target, value] of requests) {
      const reply = await send(port, { target, ...dest(value) });

      expect(reply.status, `${target} (${value})`).toBe(200);
      expect(reply.body, `${target} (${value})`).toEqual(project.bytes(`beautifact${target}`));
    }
  });
});
