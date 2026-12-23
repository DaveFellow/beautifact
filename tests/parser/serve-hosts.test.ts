import { describe, expect, it } from 'vitest';
import { makeProject, type Project } from '../support/project.js';
import { send, startServe, type Request } from '../support/serve.js';

const PAGE = 'beautifact/docs/a.html';

function pageProject(): Project {
  return makeProject({ [PAGE]: '<p>SECRET-PAGE-TEXT</p>\n' });
}

describe('bf serve: the Host header', { timeout: 20_000 }, () => {
  it('004-S08-T2.8 «Foreign host is refused»', async () => {
    // Test 004-S08-T2.8 «Foreign host is refused»: 404, 404, then 200 with the exact bytes of the file. The first body does not hold the page's text.
    const project = pageProject();
    const { port } = await startServe(project);

    const got = await send(port, { target: '/docs/a.html', host: `evil.example:${port}` });
    const head = await send(port, { method: 'HEAD', target: '/docs/a.html', host: `evil.example:${port}` });
    const local = await send(port, { target: '/docs/a.html', host: `localhost:${port}` });

    expect(got.status).toBe(404);
    expect(got.body.toString('utf8')).not.toContain('SECRET-PAGE-TEXT');
    expect(head.status).toBe(404);
    expect(local.status).toBe(200);
    expect(local.body).toEqual(project.bytes(PAGE));
  });

  it('004-S08-T2.9 «Foreign host is refused»', async () => {
    // Test 004-S08-T2.9 «Foreign host is refused»: Each gives status 200 with the exact bytes of the file.
    const project = pageProject();
    const { port } = await startServe(project);

    for (const host of [`127.0.0.1:${port}`, `localhost:${port}`, `LOCALHOST:${port}`]) {
      const reply = await send(port, { target: '/docs/a.html', host });

      expect(reply.status, host).toBe(200);
      expect(reply.body, host).toEqual(project.bytes(PAGE));
    }
  });

  it('004-S08-T2.10 «Foreign host is refused»', async () => {
    // Test 004-S08-T2.10 «Foreign host is refused»: Each gives status 404 without the page's text.
    const { port } = await startServe(pageProject());
    const other = port === 65_535 ? port - 1 : port + 1;

    for (const host of [`127.0.0.1:${other}`, `localhost:${other}`, '127.0.0.1', 'localhost']) {
      const reply = await send(port, { target: '/docs/a.html', host });

      expect(reply.status, host).toBe(404);
      expect(reply.body.toString('utf8'), host).not.toContain('SECRET-PAGE-TEXT');
    }
  });

  it('004-S08-T2.11 «Foreign host is refused»', async () => {
    // Test 004-S08-T2.11 «Foreign host is refused»: Each gives status 404 without the page's text. Node's own 400 for a missing `Host` is a failure.
    const { port } = await startServe(pageProject());
    const requests: [string, Request][] = [
      ['HTTP/1.0 with no Host', { target: '/docs/a.html', version: '1.0', host: null }],
      ['HTTP/1.1 with no Host', { target: '/docs/a.html', host: null }],
      ['HTTP/1.1 with an empty Host', { target: '/docs/a.html', host: '' }],
    ];

    for (const [name, request] of requests) {
      const reply = await send(port, request);

      expect(reply.status, name).toBe(404);
      expect(reply.body.toString('utf8'), name).not.toContain('SECRET-PAGE-TEXT');
    }
  });

  it('004-S08-T2.12 «Foreign host is refused»', async () => {
    // Test 004-S08-T2.12 «Foreign host is refused»: Each gives status 404 without the page's text.
    const { port } = await startServe(pageProject());
    const lookalikes = [
      `127.0.0.1.evil.example:${port}`,
      `localhost.evil.example:${port}`,
      `evil-localhost:${port}`,
      `evil.127.0.0.1:${port}`,
      `127.0.0.1:${port}.evil.example`,
      `localhost:${port}@evil.example`,
    ];

    for (const host of lookalikes) {
      const reply = await send(port, { target: '/docs/a.html', host });

      expect(reply.status, host).toBe(404);
      expect(reply.body.toString('utf8'), host).not.toContain('SECRET-PAGE-TEXT');
    }
  });

  it('004-S08-T2.13 «Foreign host is refused»', async () => {
    // Test 004-S08-T2.13 «Foreign host is refused»: 200, 200, 200, then 404 and 404.
    const { port } = await startServe(pageProject(), 80);
    const hosts: [string, number][] = [
      ['127.0.0.1', 200],
      ['localhost', 200],
      ['127.0.0.1:80', 200],
      ['evil.example', 404],
      [`127.0.0.1:${port}`, 404],
    ];

    for (const [host, status] of hosts) {
      const reply = await send(port, { target: '/docs/a.html', host });

      expect(reply.status, host).toBe(status);
    }
  });
});
