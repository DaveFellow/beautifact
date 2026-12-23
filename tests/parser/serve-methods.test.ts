import { describe, expect, it } from 'vitest';
import { tree } from '../support/outside-root.js';
import { makeProject, type Project } from '../support/project.js';
import { send, startServe } from '../support/serve.js';

function pageProject(): Project {
  return makeProject({ 'beautifact/docs/a.html': '<p>SECRET-PAGE-TEXT</p>\n' });
}

describe('bf serve: other methods', { timeout: 20_000 }, () => {
  it('004-S08-T3.1 «Other methods are refused»', async () => {
    // Test 004-S08-T3.1 «Other methods are refused»: Each gives status 405 with `allow: GET, HEAD`, the missing path included. The tree is unchanged.
    const project = pageProject();
    const before = tree(project);
    const { port } = await startServe(project);
    const requests: [string, string, string?][] = [
      ['POST', '/docs/a.html', 'posted'],
      ['PUT', '/docs/a.html', 'put'],
      ['PATCH', '/docs/a.html', 'patched'],
      ['DELETE', '/docs/a.html'],
      ['OPTIONS', '/docs/a.html'],
      ['POST', '/docs/none.html'],
    ];

    for (const [method, target, body] of requests) {
      const reply = await send(port, { method, target, ...(body === undefined ? {} : { body }) });

      expect(reply.status, `${method} ${target}`).toBe(405);
      expect(reply.headers['allow'], `${method} ${target}`).toBe('GET, HEAD');
    }
    expect(tree(project)).toEqual(before);
  });

  it('004-S08-T3.2 «Other methods are refused»', async () => {
    // Test 004-S08-T3.2 «Other methods are refused»: The first response has status 405. The second has status 200.
    const { port } = await startServe(pageProject());

    const tunnel = await send(port, { method: 'CONNECT', target: 'example.com:443' });
    const page = await send(port, { target: '/docs/a.html' });

    expect(tunnel.status, 'CONNECT').toBe(405);
    expect(page.status, 'GET after CONNECT').toBe(200);
  });

  it('004-S08-T3.3 «Other methods are refused»', async () => {
    // Test 004-S08-T3.3 «Other methods are refused»: Both give status 405 with `allow: GET, HEAD` and without the page's text. The tree is unchanged.
    const project = pageProject();
    const before = tree(project);
    const { port } = await startServe(project);

    for (const method of ['POST', 'OPTIONS']) {
      const reply = await send(port, { method, target: '/docs/a.html', host: `evil.example:${port}` });

      expect(reply.status, method).toBe(405);
      expect(reply.headers['allow'], method).toBe('GET, HEAD');
      expect(reply.body.toString('utf8'), method).not.toContain('SECRET-PAGE-TEXT');
    }
    expect(tree(project)).toEqual(before);
  });
});
