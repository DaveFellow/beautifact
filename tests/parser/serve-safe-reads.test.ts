import { renameSync, symlinkSync, unlinkSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { link, makeNestedProject, type Layout } from '../support/outside-root.js';
import { makeProject, Project, SHARED_CONFIG } from '../support/project.js';
import { send, startServe, type Reply } from '../support/serve.js';
import { swapBeforeRead } from '../support/swap.js';

const PAGE = 'beautifact/docs/a.html';
const INSIDE = '<p>inside page</p>\n';

function expectBothHeaders(reply: Reply, label: string): void {
  expect(reply.headers['cross-origin-resource-policy'], `${label}: cross-origin-resource-policy`).toBe('same-origin');
  expect(reply.headers['x-content-type-options'], `${label}: x-content-type-options`).toBe('nosniff');
}

/** Swaps the folder `beautifact/docs` for a symlink to `target`, and back. */
function folderSwap({ parent, project }: Layout, target: string): { swap: () => void; undo: () => void } {
  const docs = project.path('beautifact/docs');
  const moved = parent.path('moved-docs');
  return {
    swap: () => {
      renameSync(docs, moved);
      symlinkSync(target, docs);
    },
    undo: () => {
      unlinkSync(docs);
      renameSync(moved, docs);
    },
  };
}

describe('bf serve: safe file reads', { timeout: 20_000 }, () => {
  it('008-S06-T2.1 «File swapped after the check»', async () => {
    // Test 008-S06-T2.1 «File swapped after the check»: status 404 with no text of the outside file; a second, normal page then gives 200
    const { parent, project } = makeNestedProject(
      { [PAGE]: INSIDE, 'beautifact/docs/b.html': '<p>second page</p>\n' },
      { 'outside/secret.html': 'OUTSIDE-FILE\n' },
    );
    const { port } = await startServe(project);
    const trap = swapBeforeRead(project.root, PAGE, () => {
      unlinkSync(project.path(PAGE));
      symlinkSync(parent.path('outside/secret.html'), project.path(PAGE));
    });

    const reply = await send(port, { target: '/docs/a.html' });
    const second = await send(port, { target: '/docs/b.html' });

    expect(trap.ran(), 'the swap ran').toBe(true);
    expect(reply.status).toBe(404);
    expect(reply.body.toString('utf8')).not.toContain('OUTSIDE-FILE');
    expect(second.status, 'a normal page').toBe(200);
  });

  it('008-S06-T2.2 «File swapped after the check»', async () => {
    // Test 008-S06-T2.2 «File swapped after the check»: status 404 with no text of the other file, both times
    const layout = makeNestedProject(
      { [PAGE]: INSIDE, 'beautifact-old/a.html': 'OTHER-SIBLING\n' },
      { 'outside/a.html': 'OTHER-OUTSIDE\n' },
    );
    const { parent, project } = layout;
    const { port } = await startServe(project);
    const targets = [parent.path('outside'), project.path('beautifact-old')];

    for (const target of targets) {
      const { swap, undo } = folderSwap(layout, target);
      const trap = swapBeforeRead(project.root, PAGE, swap);

      const reply = await send(port, { target: '/docs/a.html' });
      trap.restore();

      expect(trap.ran(), `the swap ran (${target})`).toBe(true);
      undo();
      expect(reply.status, target).toBe(404);
      expect(reply.body.toString('utf8'), target).not.toContain('OTHER-');
    }
  });

  it('008-S06-T2.3 «File swapped after the check»', async () => {
    // Test 008-S06-T2.3 «File swapped after the check»: the body never holds text of the outside file, and the status is 404
    const layout = makeNestedProject({ [PAGE]: INSIDE }, { 'outside/a.html': 'OTHER-OUTSIDE\n' });
    const { parent, project } = layout;
    const { port } = await startServe(project);
    const { swap, undo } = folderSwap(layout, parent.path('outside'));
    const trap = swapBeforeRead(project.root, PAGE, swap, undo);

    const reply = await send(port, { target: '/docs/a.html' });
    trap.restore();

    expect(trap.ran(), 'the swap ran').toBe(true);
    expect(reply.body.toString('utf8')).not.toContain('OTHER-OUTSIDE');
    expect(reply.status).toBe(404);
    expect(project.text(PAGE), 'the real folder is back').toBe(INSIDE);
  });

  it('008-S06-T2.5 «Opening a page still works»', async () => {
    // Test 008-S06-T2.5 «Opening a page still works»: status 200 with the exact bytes, because only links below the project root are refused
    const { parent, project } = makeNestedProject({ [PAGE]: INSIDE });
    symlinkSync(project.root, parent.path('alias'));
    const { port } = await startServe(new Project(parent.path('alias'), SHARED_CONFIG));

    const reply = await send(port, { target: '/docs/a.html' });

    expect(reply.status).toBe(200);
    expect(reply.body).toEqual(project.bytes(PAGE));
  });

  it('008-S06-T2.6 «Other websites cannot probe files»', async () => {
    // Test 008-S06-T2.6 «Other websites cannot probe files»: each reply has `cross-origin-resource-policy: same-origin` and `x-content-type-options: nosniff`
    const project = makeProject({
      [PAGE]: INSIDE,
      'beautifact/docs/a.js': 'const a = 1;\n',
      'beautifact/docs/a.unknown': 'bytes\n',
    });
    link(project, 'beautifact/link.html', project.path(PAGE));
    const { port } = await startServe(project);

    for (const method of ['GET', 'HEAD']) {
      for (const target of ['/docs/a.html', '/docs/a.js', '/docs/a.unknown']) {
        const reply = await send(port, { method, target });

        expect(reply.status, `${method} ${target}`).toBe(200);
        expectBothHeaders(reply, `${method} ${target}`);
      }
    }
    const refused = [
      { label: 'missing file', request: { target: '/docs/none.html' } },
      { label: 'folder', request: { target: '/docs' } },
      { label: 'bad escape', request: { target: '/%zz' } },
      { label: 'foreign Host', request: { target: '/docs/a.html', host: 'evil.example' } },
      { label: 'no Host', request: { target: '/docs/a.html', host: null } },
      { label: 'symlink', request: { target: '/link.html' } },
      { label: 'dest iframe', request: { target: '/docs/a.html', headers: { 'Sec-Fetch-Dest': 'iframe' } } },
    ];
    for (const { label, request } of refused) {
      const reply = await send(port, request);

      expect(reply.status, label).toBe(404);
      expectBothHeaders(reply, label);
    }
  });

  it('008-S06-T2.7 «Other websites cannot probe files»', async () => {
    // Test 008-S06-T2.7 «Other websites cannot probe files»: each gives 405 with both headers of T2.6 and `allow: GET, HEAD`
    const { port } = await startServe(makeProject({ [PAGE]: INSIDE }));
    const requests: { label: string; request: Parameters<typeof send>[1] }[] = [
      { label: 'POST', request: { method: 'POST', target: '/docs/a.html' } },
      { label: 'CONNECT', request: { method: 'CONNECT', target: 'example.com:443' } },
      { label: 'BREW', request: { method: 'BREW', target: '/docs/a.html' } },
      { label: 'POST with Expect', request: { method: 'POST', target: '/docs/a.html', headers: { Expect: 'x-other' } } },
    ];

    for (const { label, request } of requests) {
      const reply = await send(port, request);

      expect(reply.status, label).toBe(405);
      expect(reply.headers['allow'], label).toBe('GET, HEAD');
      expectBothHeaders(reply, label);
    }
  });
});
