import { describe, expect, it } from 'vitest';
import { namesConfigLine } from '../support/open-design.js';
import { routeConfig, routeProject, servers } from '../support/serve-route.js';
import { send } from '../support/serve.js';

const startLine = (port: number): string => `serving http://127.0.0.1:${port}/ (press Ctrl+C to stop)`;

describe('bf serve: an unusable route', { timeout: 60_000 }, () => {
  it('008-S07-T5.2 «Unusable route»', async () => {
    // Test 008-S07-T5.2 «Unusable route»: each value prints exactly one line that names the config line, and that line holds no line break; `/docs/a.html` gives 200.
    const values: unknown[] = ['', '/A', '/a/', '//a', '/-a', '/a_b', '/..', '/a\n', '/a\nserving http://evil.example/', null, ['/']];
    const serve = servers();

    for (const value of values) {
      const raw = JSON.stringify(value);
      const project = routeProject(undefined, ['a']);
      project.write('beautifact/config.json', routeConfig(raw));

      const { port, run } = await serve(project);

      expect(run.lines, raw).toHaveLength(2);
      expect(run.lines.filter((line) => namesConfigLine(line, 4)), raw).toHaveLength(1);
      expect(run.lines.filter((line) => /[\r\n]/.test(line)), raw).toEqual([]);
      expect((await send(port, { target: '/docs/a.html' })).status, raw).toBe(200);
    }
  });

  it('008-S07-T5.3 «Unusable route»', async () => {
    // Test 008-S07-T5.3 «Unusable route»: with no config, a config with no `route`, and a config that is not JSON, the server starts and `/docs/a.html` gives 200; the first two print only the start line.
    const missing = routeProject(undefined, ['a']);
    missing.remove('beautifact/config.json');
    const plain = routeProject(undefined, ['a']);
    const broken = routeProject(undefined, ['a']);
    broken.write('beautifact/config.json', '{ "route": "/", not JSON\n');
    const serve = servers();

    for (const [name, project, quiet] of [
      ['no config', missing, true],
      ['no route', plain, true],
      ['not JSON', broken, false],
    ] as const) {
      const { port, run } = await serve(project);

      if (quiet) expect(run.lines, name).toEqual([startLine(port)]);
      expect((await send(port, { target: '/docs/a.html' })).status, name).toBe(200);
    }
  });
});
