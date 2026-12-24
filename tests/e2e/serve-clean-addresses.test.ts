import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { attr, descendants, parseHtml } from '../support/html.js';
import { namesConfigLine } from '../support/open-design.js';
import { makeProject } from '../support/project.js';
import { pageFile, routeConfig, routeProject } from '../support/serve-route.js';
import { contentType, freePort, send, startBfServe } from '../support/serve.js';
import { buildBfCommand, runBf, type BuiltCommand } from './support/bf-command.js';

/** Longest wait for the built command to print its line or to end. */
const PROCESS_MS = 20_000;
/** Longest wait for a second line after the first one. */
const SECOND_LINE_MS = 3_000;

const SHELL = `<!doctype html>
<html lang="en">
<head>
<title>{{page.title}}</title>
<link rel="stylesheet" href="{{theme.path}}/page.css">
<script defer src="{{theme.path}}/page.js"></script>
</head>
<body>
{{page.content}}
</body>
</html>
`;

describe('The built bf serve: clean addresses', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('008-S07-T1.1 «Route at the root»', { timeout: 60_000 }, async () => {
    // Test 008-S07-T1.1 «Route at the root»: GET `/backlog/BACKLOG` gives 200, `text/html`, the bytes on disk; each `href` and `src` of the shell's tags, resolved against the clean address, gives 200; serving changes no file.
    const project = makeProject({
      'backlog/BACKLOG.md': '# Backlog\n\n## Open items\n<!-- bf:sec b1k2 -->\nShip it.\n',
      'beautifact/themes/default/theme.html': SHELL,
      'beautifact/themes/default/page.css': 'body { margin: 0; }\n',
      'beautifact/themes/default/page.js': 'document.title;\n',
    });
    project.write('beautifact/config.json', routeConfig('"/"'));
    const built = runBf(command, project.root, ['build', 'backlog/BACKLOG.md']);
    expect(built.status, built.stderr).toBe(0);
    const bytes = project.bytes(pageFile('backlog/BACKLOG'));
    expect(bytes, 'the built page').toBeDefined();
    const links = descendants(parseHtml(bytes?.toString('utf8') ?? '')).flatMap((element) => {
      const url = element.tag === 'link' ? attr(element, 'href') : element.tag === 'script' ? attr(element, 'src') : undefined;
      return url === undefined ? [] : [url];
    });
    expect(links).toEqual(['../../themes/default/page.css', '../../themes/default/page.js']);
    const before = project.snapshot();

    const port = await freePort();
    const server = startBfServe(command, project.root, ['--port', String(port)]);
    await server.lineOrEnd(PROCESS_MS);

    const page = await send(port, { target: '/backlog/BACKLOG' });
    expect(page.status).toBe(200);
    expect(contentType(page)).toBe('text/html');
    expect(page.body).toEqual(bytes);
    for (const url of links) {
      const reply = await send(port, { target: new URL(url, `http://127.0.0.1:${port}/backlog/BACKLOG`).pathname });
      expect(reply.status, url).toBe(200);
    }
    expect(project.snapshot()).toEqual(before);
    expect(server.stderr()).toBe('');
  });

  it('008-S07-T5.1 «Unusable route»', { timeout: 90_000 }, async () => {
    // Test 008-S07-T5.1 «Unusable route»: with `route` `"specs"`, `"/a/b"`, and `7`, the start line and exactly one other stdout line, which names `beautifact/config.json` and line 4; stderr is empty; `/docs/a.html` gives 200, and `/a` and `/specs/a` give 404; after those requests, stdout still holds two lines.
    for (const route of ['"specs"', '"/a/b"', '7']) {
      const project = routeProject(undefined, ['a']);
      project.write('beautifact/config.json', routeConfig(route));
      const port = await freePort();
      const start = `serving http://127.0.0.1:${port}/ (press Ctrl+C to stop)`;
      const server = startBfServe(command, project.root, ['--port', String(port)]);
      await server.lineOrEnd(PROCESS_MS);
      const lines = (): string[] => server.stdout().split('\n').filter((line) => line !== '');

      await vi.waitFor(() => expect(lines(), route).toHaveLength(2), { timeout: SECOND_LINE_MS });

      expect(lines().filter((line) => line === start), route).toHaveLength(1);
      expect(lines().filter((line) => line !== start && namesConfigLine(line, 4)), route).toHaveLength(1);
      expect(server.stderr(), route).toBe('');
      expect((await send(port, { target: '/docs/a.html' })).status, route).toBe(200);
      expect((await send(port, { target: '/a' })).status, route).toBe(404);
      expect((await send(port, { target: '/specs/a' })).status, route).toBe(404);
      expect(lines(), route).toHaveLength(2);
    }
  });
});
