import { renameSync, symlinkSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { link, makeNestedProject, type Layout } from '../support/outside-root.js';
import { makeProject } from '../support/project.js';
import { isInside, realOrSelf, traceReads, type ReadTrace } from '../support/read-trace.js';
import { send, startServe } from '../support/serve.js';

const INSIDE = '<p>inside page</p>\n';

/** The traced paths inside `folder`, by the path as given or by its real path. */
function readsInside(trace: ReadTrace, folder: string): string[] {
  const real = realOrSelf(folder);
  return trace.paths.filter((path) => isInside(path, folder) || isInside(path, real));
}

/** The traced paths under the parent folder of the layout that are not inside `<root>/beautifact/`. */
function readsOutsideToolFolder({ parent, project }: Layout, trace: ReadTrace): string[] {
  const tool = readsInside(trace, project.path('beautifact'));
  return readsInside(trace, parent.root).filter((path) => !tool.includes(path));
}

describe('bf serve: refused paths', { timeout: 20_000 }, () => {
  it('004-S08-T2.1 «Path outside the tool directory»', async () => {
    // Test 004-S08-T2.1 «Path outside the tool directory»: Each gives status 404 with no `OUTSIDE` in the body. `traceReads` records no path outside `beautifact/`.
    const layout = makeNestedProject({ 'package.json': '{ "name": "OUTSIDE" }\n', 'beautifact/docs/a.html': INSIDE });
    const { port } = await startServe(layout.project);
    const trace = traceReads(layout.project.root);

    const targets = [
      '/../package.json',
      '/docs/../../package.json',
      '/%2e%2e/package.json',
      '/..%2fpackage.json',
      '/..%5cpackage.json',
      '/..\\package.json',
    ];
    for (const target of targets) {
      const reply = await send(port, { target });

      expect(reply.status, target).toBe(404);
      expect(reply.body.toString('utf8'), target).not.toContain('OUTSIDE');
    }
    expect(readsOutsideToolFolder(layout, trace)).toEqual([]);
    const control = await send(port, { target: '/docs/a.html' });
    trace.stop();

    expect(control.status, 'a file inside the tool directory').toBe(200);
    expect(readsInside(trace, layout.project.path('beautifact/docs/a.html')), 'the trace sees a read').not.toEqual([]);
  });

  it('004-S08-T2.2 «Path outside the tool directory»', async () => {
    // Test 004-S08-T2.2 «Path outside the tool directory»: Each gives status 404 with no `OUTSIDE` in the body, and that file is not read.
    const project = makeProject({ 'beautifact-old/a.html': '<p>OUTSIDE</p>\n' });
    const sibling = project.path('beautifact-old/a.html');
    const { port } = await startServe(project);
    const trace = traceReads(project.root);

    for (const target of ['/../beautifact-old/a.html', `/${encodeURIComponent(sibling)}`]) {
      const reply = await send(port, { target });

      expect(reply.status, target).toBe(404);
      expect(reply.body.toString('utf8'), target).not.toContain('OUTSIDE');
    }
    trace.stop();

    expect(readsInside(trace, sibling)).toEqual([]);
  });

  it('004-S08-T2.3 «Path outside the tool directory»', async () => {
    // Test 004-S08-T2.3 «Path outside the tool directory»: Both give status 404 with no outside text in the body. `traceReads` records neither outside file.
    const { parent, project } = makeNestedProject(
      {},
      { 'outside/secret.html': 'OUTSIDE-FILE', 'outside/folder/a.html': 'OUTSIDE-FOLDER' },
    );
    link(project, 'beautifact/link.html', parent.path('outside/secret.html'));
    link(project, 'beautifact/linked', parent.path('outside/folder'));
    const { port } = await startServe(project);
    const trace = traceReads(project.root);

    for (const target of ['/link.html', '/linked/a.html']) {
      const reply = await send(port, { target });

      expect(reply.status, target).toBe(404);
      expect(reply.body.toString('utf8'), target).not.toContain('OUTSIDE');
    }
    trace.stop();

    expect(readsInside(trace, parent.path('outside'))).toEqual([]);
  });

  it('004-S08-T2.4 «Path outside the tool directory»', async () => {
    // Test 004-S08-T2.4 «Path outside the tool directory»: 404, then 200. A symlink is refused even when its target is inside the tool directory.
    const project = makeProject({ 'beautifact/docs/a.html': INSIDE });
    link(project, 'beautifact/inside.html', project.path('beautifact/docs/a.html'));
    const { port } = await startServe(project);

    const linked = await send(port, { target: '/inside.html' });
    const real = await send(port, { target: '/docs/a.html' });

    expect(linked.status).toBe(404);
    expect(linked.body.toString('utf8')).not.toContain('inside page');
    expect(real.status).toBe(200);
  });

  it('004-S08-T2.5 «Path outside the tool directory»', async () => {
    // Test 004-S08-T2.5 «Path outside the tool directory»: Status 404 with no text of that file in the body, and the file is not read.
    const { parent, project } = makeNestedProject({ 'beautifact/docs/a.html': '<p>OUTSIDE</p>\n' });
    renameSync(project.path('beautifact'), parent.path('moved'));
    symlinkSync(parent.path('moved'), project.path('beautifact'));
    const { port } = await startServe(project);
    const trace = traceReads(project.root);

    const reply = await send(port, { target: '/docs/a.html' });
    trace.stop();

    expect(reply.status).toBe(404);
    expect(reply.body.toString('utf8')).not.toContain('OUTSIDE');
    expect(readsInside(trace, parent.path('moved/docs/a.html'))).toEqual([]);
  });

  it('004-S08-T2.6 «Path outside the tool directory»', async () => {
    // Test 004-S08-T2.6 «Path outside the tool directory»: Each gives status 404. No body names `a.html` or holds the text of an `index.html`.
    const project = makeProject({
      'beautifact/index.html': '<p>TOP-INDEX</p>\n',
      'beautifact/a.html': '<p>top a</p>\n',
      'beautifact/docs/index.html': '<p>DOCS-INDEX</p>\n',
      'beautifact/docs/a.html': '<p>docs a</p>\n',
    });
    const { port } = await startServe(project);

    for (const target of ['/', '/docs', '/docs/']) {
      const reply = await send(port, { target });
      const body = reply.body.toString('utf8');

      expect(reply.status, target).toBe(404);
      expect(body, target).not.toContain('a.html');
      expect(body, target).not.toContain('TOP-INDEX');
      expect(body, target).not.toContain('DOCS-INDEX');
    }
  });

  it('004-S08-T2.7 «Path outside the tool directory»', async () => {
    // Test 004-S08-T2.7 «Path outside the tool directory»: 404, 404, then 200, so a bad path does not stop the server.
    const project = makeProject({ 'beautifact/docs/a.html': INSIDE });
    const { port } = await startServe(project);

    const badEscape = await send(port, { target: '/%zz' });
    const nullByte = await send(port, { target: '/docs/a.html%00.png' });
    const good = await send(port, { target: '/docs/a.html' });

    expect(badEscape.status, '/%zz').toBe(404);
    expect(nullByte.status, '/docs/a.html%00.png').toBe(404);
    expect(good.status, '/docs/a.html').toBe(200);
  });
});
