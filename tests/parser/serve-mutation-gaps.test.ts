import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { tree } from '../support/outside-root.js';
import { makeProject, type Project } from '../support/project.js';
import { send, startServe } from '../support/serve.js';

function pageProject(): Project {
  return makeProject({ 'beautifact/docs/a.html': '<p>SECRET-PAGE-TEXT</p>\n' });
}

describe('bf serve: refusals the mutation audit found untested', { timeout: 20_000 }, () => {
  it('004-S08-T2.14 «Foreign host is refused»', async () => {
    // Test 004-S08-T2.14 «Foreign host is refused»: Status 404 without the page's text.
    const { port } = await startServe(pageProject());

    // `send` puts `host` after `Host: `, so the line break adds a second header line.
    const reply = await send(port, { target: '/docs/a.html', host: `127.0.0.1:${port}\r\nHost: evil.example:${port}` });

    expect(reply.status).toBe(404);
    expect(reply.body.toString('utf8')).not.toContain('SECRET-PAGE-TEXT');
  });

  it('004-S08-T3.4 «Other methods are refused»', async () => {
    // Test 004-S08-T3.4 «Other methods are refused»: 405, 405, then 200. Both 405 responses have `allow: GET, HEAD` and do not hold the page's text. The tree is unchanged.
    const project = pageProject();
    const before = tree(project);
    const { port } = await startServe(project);

    const unknownMethod = await send(port, { method: 'BREW', target: '/docs/a.html' });
    const unknownExpect = await send(port, { method: 'POST', target: '/docs/a.html', host: `127.0.0.1:${port}\r\nExpect: x-other` });
    const page = await send(port, { target: '/docs/a.html' });

    for (const [name, reply] of [['BREW', unknownMethod], ['POST with Expect', unknownExpect]] as const) {
      expect(reply.status, name).toBe(405);
      expect(reply.headers['allow'], name).toBe('GET, HEAD');
      expect(reply.body.toString('utf8'), name).not.toContain('SECRET-PAGE-TEXT');
    }
    expect(page.status, 'GET afterwards').toBe(200);
    expect(tree(project)).toEqual(before);
  });

  it('004-S08-T3.5 «Other methods are refused»', async () => {
    // Test 004-S08-T3.5 «Other methods are refused»: The added listener ran once and nothing was thrown. The `GET` gives status 200.
    const { port, listen } = await startServe(pageProject());
    let ran = 0;
    const thrown: unknown[] = [];
    // It runs after the server's own `connect` listener. The reset is emitted here, so no timing is involved.
    listen.servers[0]?.on('connect', (_request: IncomingMessage, socket: Duplex) => {
      ran += 1;
      try {
        socket.emit('error', Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' }));
      } catch (error) {
        thrown.push(error);
      }
    });

    // Its status is not checked, because the reset may close the socket first.
    await send(port, { method: 'CONNECT', target: 'example.com:443' });
    const page = await send(port, { target: '/docs/a.html' });

    expect(ran, 'runs of the added listener').toBe(1);
    expect(thrown, 'errors thrown by the reset').toEqual([]);
    expect(page.status, 'GET afterwards').toBe(200);
  });
});
