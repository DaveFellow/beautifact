import { describe, expect, it } from 'vitest';
import { link, makeNestedProject } from '../support/outside-root.js';
import { expectLeadsTo, expectPage, follow, pageFile, routeConfig, routeProject, servers } from '../support/serve-route.js';
import { contentType, send, startServe } from '../support/serve.js';

/** The request target a browser sends for `href` on the page it opened at `base`. */
function resolved(href: string, base: string): string {
  return new URL(href, `http://127.0.0.1${base}`).pathname;
}

describe('bf serve: route at the root', { timeout: 30_000 }, () => {
  it('008-S07-T1.2 «Route at the root»', async () => {
    // Test 008-S07-T1.2 «Route at the root»: with `route` `/` and then `/specs`, each link of the page, resolved against the clean address and followed through redirects, gives 200 and the same bytes as from `/docs/backlog/BACKLOG.html` with no route.
    const links = ['other.html', '../usage.html', '../../docs/usage.html', '../../config.json'];
    const source = `<!doctype html>\n${links.map((href) => `<a href="${href}">${href}</a>`).join('\n')}\n`;
    const serve = servers();

    for (const [route, clean] of [
      ['/', '/backlog/BACKLOG'],
      ['/specs', '/specs/backlog/BACKLOG'],
    ] as const) {
      const project = routeProject(route, ['backlog/other', 'usage'], { [pageFile('backlog/BACKLOG')]: source });
      const { port } = await serve(project);

      await expectPage(port, clean, project, pageFile('backlog/BACKLOG'));
      for (const href of links) {
        // With no route, the address of a page is its path in the tool directory.
        const file = `beautifact${resolved(href, '/docs/backlog/BACKLOG.html')}`;
        const reply = await follow(port, resolved(href, clean));

        expect(reply.status, `${route}: ${href}`).toBe(200);
        expect(reply.body, `${route}: ${href}`).toBe(project.text(file));
      }
    }
  });

  it('008-S07-T1.3 «Route at the root»', async () => {
    // Test 008-S07-T1.3 «Route at the root»: `/docs/my%20spec%20%C3%A9.html` leads to `/my%20spec%20%C3%A9`, and `/docs/100%25%20%231.html` leads to `/100%25%20%231`.
    const project = routeProject('/', ['my spec é', '100% #1']);
    const { port } = await startServe(project);

    await expectLeadsTo(port, '/docs/my%20spec%20%C3%A9.html', '/my%20spec%20%C3%A9', project, pageFile('my spec é'));
    await expectLeadsTo(port, '/docs/100%25%20%231.html', '/100%25%20%231', project, pageFile('100% #1'));
  });

  it('008-S07-T1.4 «Route at the root»', async () => {
    // Test 008-S07-T1.4 «Route at the root»: HEAD `/a` gives 200, an empty body, and the `content-type`, `content-length`, and `cache-control: no-cache` of GET; HEAD of the old address gives 302 to `/a`.
    const project = routeProject('/', ['a']);
    const { port } = await startServe(project);

    const head = await send(port, { method: 'HEAD', target: '/a' });
    const got = await send(port, { target: '/a' });
    const old = await send(port, { method: 'HEAD', target: '/docs/a.html' });

    expect([head.status, got.status]).toEqual([200, 200]);
    expect(head.body.length).toBe(0);
    expect(contentType(got)).toBe('text/html');
    expect(got.headers['content-length']).toBe(String(project.bytes(pageFile('a'))?.length));
    expect(got.headers['cache-control']).toBe('no-cache');
    for (const name of ['content-type', 'content-length', 'cache-control']) expect(head.headers[name], name).toBe(got.headers[name]);
    expect({ status: old.status, location: old.headers.location }).toEqual({ status: 302, location: '/a' });
  });

  it('008-S07-T1.5 «Route at the root»', async () => {
    // Test 008-S07-T1.5 «Route at the root»: `/new` gives the first text, then the changed text, then 404.
    const project = routeProject('/', []);
    const { port } = await startServe(project);

    for (const text of ['<p>FIRST-TEXT</p>\n', '<p>CHANGED-TEXT</p>\n']) {
      project.write(pageFile('new'), text);
      await expectPage(port, '/new', project, pageFile('new'));
    }
    project.remove(pageFile('new'));
    expect((await send(port, { target: '/new' })).status).toBe(404);
  });

  it('008-S07-T1.6 «Route at the root»', async () => {
    // Test 008-S07-T1.6 «Route at the root»: 200 for the page, and 404 for `/`, `/backlog`, `/backlog/BACKLOG/`, and `/none`.
    const project = routeProject('/', ['backlog/BACKLOG']);
    const { port } = await startServe(project);

    await expectPage(port, '/backlog/BACKLOG', project, pageFile('backlog/BACKLOG'));
    for (const target of ['/', '/backlog', '/backlog/BACKLOG/', '/none']) {
      expect((await send(port, { target })).status, target).toBe(404);
    }
  });
});

describe('bf serve: route with a name', { timeout: 30_000 }, () => {
  it('008-S07-T2.1 «Route with a name»', async () => {
    // Test 008-S07-T2.1 «Route with a name»: `/specs/backlog/BACKLOG` gives 200 with the page's bytes; the old address leads to it; then `/backlog/BACKLOG` and `/specs` give 404.
    const project = routeProject('/specs', ['backlog/BACKLOG']);
    const { port } = await startServe(project);

    await expectPage(port, '/specs/backlog/BACKLOG', project, pageFile('backlog/BACKLOG'));
    await expectLeadsTo(port, '/docs/backlog/BACKLOG.html', '/specs/backlog/BACKLOG', project, pageFile('backlog/BACKLOG'));
    for (const target of ['/backlog/BACKLOG', '/specs']) expect((await send(port, { target })).status, target).toBe(404);
  });

  it('008-S07-T2.2 «Route with a name»', async () => {
    // Test 008-S07-T2.2 «Route with a name»: with `route` `/a-1`, `/9x`, and `/docs`, the page is at `/a-1/a`, `/9x/a`, and `/docs/a`; `/docs/a.html` leads there each time; no line names the config.
    const serve = servers();

    for (const route of ['/a-1', '/9x', '/docs']) {
      const project = routeProject(route, ['a']);
      const { port, run } = await serve(project);

      await expectPage(port, `${route}/a`, project, pageFile('a'));
      await expectLeadsTo(port, '/docs/a.html', `${route}/a`, project, pageFile('a'));
      expect(run.lines.filter((line) => line.includes('config.json')), route).toEqual([]);
    }
  });
});

describe('bf serve: the old address', { timeout: 30_000 }, () => {
  it('008-S07-T3.1 «Old address leads to the clean one»', async () => {
    // Test 008-S07-T3.1 «Old address leads to the clean one»: 302 with `Location` `/backlog/BACKLOG`, then `/backlog/BACKLOG?v=1`; neither body holds the page.
    const project = routeProject('/', ['backlog/BACKLOG']);
    const { port } = await startServe(project);

    for (const [target, location] of [
      ['/docs/backlog/BACKLOG.html', '/backlog/BACKLOG'],
      ['/docs/backlog/BACKLOG.html?v=1', '/backlog/BACKLOG?v=1'],
    ] as const) {
      const reply = await send(port, { target });

      expect({ status: reply.status, location: reply.headers.location }, target).toEqual({ status: 302, location });
      expect(reply.body.toString('utf8'), target).not.toContain('PAGE-TEXT');
    }
  });

  it('008-S07-T3.2 «Old address leads to the clean one»', async () => {
    // Test 008-S07-T3.2 «Old address leads to the clean one»: the first leads to `/evil.example/a`; each other one gives 404, or 302 with exactly that `Location`, so no `Location` starts with `//` or `/\`.
    const project = routeProject('/', ['evil.example/a']);
    const { port } = await startServe(project);

    await expectLeadsTo(port, '/docs/evil.example/a.html', '/evil.example/a', project, pageFile('evil.example/a'));
    for (const target of ['/docs//evil.example/a.html', '/docs/%2Fevil.example/a.html', '/docs/%5Cevil.example/a.html']) {
      const reply = await send(port, { target });

      expect([302, 404], target).toContain(reply.status);
      expect(reply.headers.location, target).toBe(reply.status === 302 ? '/evil.example/a' : undefined);
    }
  });

  it('008-S07-T3.3 «Old address leads to the clean one»', async () => {
    // Test 008-S07-T3.3 «Old address leads to the clean one»: 200 for the control `/a`; 404 with no `Location` and no text of either file for a foreign `Host`, a missing page, and a symlinked page.
    const { parent, project } = makeNestedProject(
      { [pageFile('a')]: '<p>PAGE-TEXT</p>\n' },
      { 'outside.html': '<p>OUTSIDE-TEXT</p>\n' },
    );
    project.write('beautifact/config.json', routeConfig('"/"'));
    link(project, pageFile('link'), parent.path('outside.html'));
    const { port } = await startServe(project);
    const host = `evil.example:${port}`;

    await expectPage(port, '/a', project, pageFile('a'));
    for (const request of [
      { target: '/a', host },
      { target: '/docs/a.html', host },
      { target: '/docs/none.html' },
      { target: '/link' },
      { target: '/docs/link.html' },
    ]) {
      const reply = await send(port, request);
      const what = `${request.target} ${request.host ?? ''}`;

      expect({ status: reply.status, location: reply.headers.location }, what).toEqual({ status: 404, location: undefined });
      expect(reply.body.toString('utf8'), what).not.toMatch(/PAGE-TEXT|OUTSIDE-TEXT/);
    }
  });

  it('008-S07-T3.4 «Old address leads to the clean one»', async () => {
    // Test 008-S07-T3.4 «Old address leads to the clean one»: with no `route`, `/docs/a.html` gives 200 with the page's bytes and no `Location`, then `/a` gives 404.
    const project = routeProject(undefined, ['a']);
    const { port } = await startServe(project);

    const old = await send(port, { target: '/docs/a.html' });
    const clean = await send(port, { target: '/a' });

    expect({ status: old.status, location: old.headers.location }).toEqual({ status: 200, location: undefined });
    expect(old.body).toEqual(project.bytes(pageFile('a')));
    expect(clean.status).toBe(404);
  });
});

describe('bf serve: a taken address', { timeout: 30_000 }, () => {
  it('008-S07-T4.1 «Taken address is renamed»', async () => {
    // Test 008-S07-T4.1 «Taken address is renamed»: `/docs/config.json.html` leads to `/config.json-2`, and `/config.json` still gives the config file.
    const project = routeProject('/', ['config.json']);
    const { port } = await startServe(project);

    await expectLeadsTo(port, '/docs/config.json.html', '/config.json-2', project, pageFile('config.json'));
    const config = await send(port, { target: '/config.json' });
    expect(config.status).toBe(200);
    expect(config.body).toEqual(project.bytes('beautifact/config.json'));
  });

  it('008-S07-T4.2 «Taken address is renamed»', async () => {
    // Test 008-S07-T4.2 «Taken address is renamed»: page `config.json-2` is at `/config.json-2`, page `config.json` is at `/config.json-4`, and `/config.json-3` gives the file.
    const project = routeProject('/', ['config.json', 'config.json-2'], { 'beautifact/config.json-3': 'THIRD-FILE\n' });
    const { port } = await startServe(project);

    await expectLeadsTo(port, '/docs/config.json-2.html', '/config.json-2', project, pageFile('config.json-2'));
    await expectLeadsTo(port, '/docs/config.json.html', '/config.json-4', project, pageFile('config.json'));
    const third = await send(port, { target: '/config.json-3' });
    expect(third.status).toBe(200);
    expect(third.body.toString('utf8')).toBe('THIRD-FILE\n');
  });

  it('008-S07-T4.3 «Taken address is renamed»', async () => {
    // Test 008-S07-T4.3 «Taken address is renamed»: with `route` `/docs`, `/docs/x.html` leads to `/docs/x`, and `/docs/x.html.html` leads to `/docs/x.html-2`.
    const project = routeProject('/docs', ['x', 'x.html']);
    const { port } = await startServe(project);

    await expectLeadsTo(port, '/docs/x.html', '/docs/x', project, pageFile('x'));
    await expectLeadsTo(port, '/docs/x.html.html', '/docs/x.html-2', project, pageFile('x.html'));
  });

  it('008-S07-T4.4 «Taken address is renamed»', async () => {
    // Test 008-S07-T4.4 «Taken address is renamed»: `/docs/Config.json.html`, followed through its redirect, gives 200 with that page's bytes, also where the file system ignores letter case.
    const project = routeProject('/', ['Config.json']);
    const { port } = await startServe(project);

    const first = await send(port, { target: '/docs/Config.json.html' });
    const last = await follow(port, '/docs/Config.json.html');

    expect(first.status).toBe(302);
    expect(last.status).toBe(200);
    expect(last.body).toBe(project.text(pageFile('Config.json')));
  });
});

describe('bf serve: a clean address and the closed pages', { timeout: 30_000 }, () => {
  it('008-S07-T6.1 «Clean address follows the same rule»', async () => {
    // Test 008-S07-T6.1 «Clean address follows the same rule»: for pages `secret`, `backlog/secret`, and `themes/secret` with `route` `/`, and `secret` with `route` `/specs`, 404 with no `Location` and no page text for the clean and the old address with `Sec-Fetch-Dest` `empty`, `iframe`, and `script`; with `document` or no such header, the clean address gives 200 and the old address leads to it.
    const serve = servers();

    for (const [route, prefix, names] of [
      ['/', '', ['secret', 'backlog/secret', 'themes/secret']],
      ['/specs', '/specs', ['secret']],
    ] as const) {
      const project = routeProject(route, [...names]);
      const { port } = await serve(project);

      for (const name of names) {
        const address = `${prefix}/${name}`;
        const oldAddress = `/docs/${name}.html`;

        for (const dest of ['empty', 'iframe', 'script']) {
          for (const target of [address, oldAddress]) {
            const reply = await send(port, { target, headers: { 'Sec-Fetch-Dest': dest } });
            const what = `${route}: ${target} as ${dest}`;

            expect({ status: reply.status, location: reply.headers.location }, what).toEqual({ status: 404, location: undefined });
            expect(reply.body.toString('utf8'), what).not.toContain('PAGE-TEXT');
          }
        }
        const opened: Record<string, string>[] = [{ 'Sec-Fetch-Dest': 'document' }, {}];
        for (const headers of opened) {
          const what = `${route}: ${name} ${JSON.stringify(headers)}`;
          const clean = await send(port, { target: address, headers });
          const old = await send(port, { target: oldAddress, headers });

          expect(clean.status, what).toBe(200);
          expect(clean.body, what).toEqual(project.bytes(pageFile(name)));
          expect({ status: old.status, location: old.headers.location }, what).toEqual({ status: 302, location: address });
        }
      }
    }
  });

  it('008-S07-T6.2 «Clean address follows the same rule»', async () => {
    // Test 008-S07-T6.2 «Clean address follows the same rule»: the 200, the 302, and the 404 carry `Cross-Origin-Resource-Policy: same-origin` and `X-Content-Type-Options: nosniff`; the 200 carries `Cross-Origin-Opener-Policy: noopener-allow-popups`.
    const project = routeProject('/', ['secret']);
    const { port } = await startServe(project);

    const page = await send(port, { target: '/secret' });
    const redirect = await send(port, { target: '/docs/secret.html' });
    const missing = await send(port, { target: '/none' });

    expect([page.status, redirect.status, missing.status]).toEqual([200, 302, 404]);
    for (const reply of [page, redirect, missing]) {
      expect(reply.headers['cross-origin-resource-policy'], String(reply.status)).toBe('same-origin');
      expect(reply.headers['x-content-type-options'], String(reply.status)).toBe('nosniff');
    }
    expect(page.headers['cross-origin-opener-policy']).toBe('noopener-allow-popups');
  });
});
