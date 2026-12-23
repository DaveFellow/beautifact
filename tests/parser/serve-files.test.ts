import { describe, expect, it } from 'vitest';
import { tree } from '../support/outside-root.js';
import { makeProject } from '../support/project.js';
import { contentType, send, startServe } from '../support/serve.js';

const PAGE = 'beautifact/docs/specs/auth/spec.html';
const PAGE_HTML = '<!doctype html>\n<title>Auth</title>\n<p>Login lockout</p>\n';

describe('bf serve: serving files', { timeout: 20_000 }, () => {
  it('004-S08-T1.1 «A page is served»', async () => {
    // Test 004-S08-T1.1 «A page is served»: Both give status 200, type `text/html`, and the exact bytes of the file. The tree is unchanged.
    const project = makeProject({ [PAGE]: PAGE_HTML });
    const before = tree(project);
    const { port } = await startServe(project);

    for (const target of ['/docs/specs/auth/spec.html', '/docs/specs/auth/spec.html?v=1']) {
      const reply = await send(port, { target });

      expect(reply.status, target).toBe(200);
      expect(contentType(reply), target).toBe('text/html');
      expect(reply.body, target).toEqual(project.bytes(PAGE));
    }
    expect(tree(project)).toEqual(before);
  });

  it('004-S08-T1.2 «A page is served»', async () => {
    // Test 004-S08-T1.2 «A page is served»: Status 200 with the exact bytes of that file.
    const project = makeProject({ 'beautifact/docs/my spec é.html': '<p>spaced name</p>\n' });
    const { port } = await startServe(project);

    const reply = await send(port, { target: '/docs/my%20spec%20%C3%A9.html' });

    expect(reply.status).toBe(200);
    expect(reply.body).toEqual(project.bytes('beautifact/docs/my spec é.html'));
  });

  it('004-S08-T1.3 «A page is served»', async () => {
    // Test 004-S08-T1.3 «A page is served»: 200, then 404. The first has the content type and `content-length` that `GET` gives. Both bodies are empty.
    const project = makeProject({ [PAGE]: PAGE_HTML });
    const { port } = await startServe(project);

    const found = await send(port, { method: 'HEAD', target: '/docs/specs/auth/spec.html' });
    const missing = await send(port, { method: 'HEAD', target: '/docs/none.html' });
    const got = await send(port, { target: '/docs/specs/auth/spec.html' });

    expect(found.status).toBe(200);
    expect(missing.status).toBe(404);
    expect(got.headers['content-length'], 'content-length of GET').toBe(String(Buffer.byteLength(PAGE_HTML)));
    expect(found.headers['content-length']).toBe(got.headers['content-length']);
    expect(contentType(found)).toBe('text/html');
    expect(found.headers['content-type']).toBe(got.headers['content-type']);
    expect(found.body).toHaveLength(0);
    expect(missing.body).toHaveLength(0);
  });

  it('004-S08-T1.4 «A page is served»', async () => {
    // Test 004-S08-T1.4 «A page is served»: The second body is the new content. Both responses have `cache-control: no-cache`.
    const project = makeProject({ 'beautifact/docs/a.html': '<p>first content</p>\n' });
    const { port } = await startServe(project);

    const first = await send(port, { target: '/docs/a.html' });
    project.write('beautifact/docs/a.html', '<p>second content, which is longer</p>\n');
    const second = await send(port, { target: '/docs/a.html' });

    expect(first.body.toString('utf8')).toBe('<p>first content</p>\n');
    expect(second.body.toString('utf8')).toBe('<p>second content, which is longer</p>\n');
    expect(first.headers['cache-control']).toBe('no-cache');
    expect(second.headers['cache-control']).toBe('no-cache');
  });

  it('004-S08-T1.5 «A page is served»', async () => {
    // Test 004-S08-T1.5 «A page is served»: Status 404. The tree is unchanged, so no page, `ids.json`, or log was written.
    const project = makeProject({ 'docs/new.md': '## New\n<!-- bf:sec n3w1 -->\nNot built yet.\n' });
    const before = tree(project);
    const { port } = await startServe(project);

    const reply = await send(port, { target: '/docs/docs/new.html' });

    expect(reply.status).toBe(404);
    expect(tree(project)).toEqual(before);
  });

  it('004-S08-T1.6 «Module script is served with its type»', async () => {
    // Test 004-S08-T1.6 «Module script is served with its type»: Both give status 200, type `text/javascript`, and the exact bytes of the file.
    const project = makeProject({
      'beautifact/node_modules/lib/index.js': 'export const lib = 1;\n',
      'beautifact/node_modules/lib/index.mjs': 'export const lib = 2;\n',
    });
    const { port } = await startServe(project);

    for (const name of ['index.js', 'index.mjs']) {
      const reply = await send(port, { target: `/node_modules/lib/${name}` });

      expect(reply.status, name).toBe(200);
      expect(contentType(reply), name).toBe('text/javascript');
      expect(reply.body, name).toEqual(project.bytes(`beautifact/node_modules/lib/${name}`));
    }
  });

  it('004-S08-T1.7 «Module script is served with its type»', async () => {
    // Test 004-S08-T1.7 «Module script is served with its type»: `text/css`, `application/json`, `image/svg+xml`, `image/png`, `font/woff2`, `application/wasm`, `application/octet-stream`. Each body is byte-identical to its file.
    const files: [string, string | Uint8Array, string][] = [
      ['a.css', 'body { color: red }\n', 'text/css'],
      ['a.json', '{ "a": 1 }\n', 'application/json'],
      ['a.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>\n', 'image/svg+xml'],
      ['a.png', Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0xff, 0xfe, 0x80]), 'image/png'],
      ['a.woff2', Uint8Array.from([0x77, 0x4f, 0x46, 0x32, 0x00, 0xff, 0x80]), 'font/woff2'],
      ['a.wasm', Uint8Array.from([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]), 'application/wasm'],
      ['a.zzz', Uint8Array.from([0x01, 0x02, 0xff]), 'application/octet-stream'],
    ];
    const project = makeProject(Object.fromEntries(files.map(([name, content]) => [`beautifact/files/${name}`, content])));
    const { port } = await startServe(project);

    for (const [name, , type] of files) {
      const reply = await send(port, { target: `/files/${name}` });

      expect(reply.status, name).toBe(200);
      expect(contentType(reply), name).toBe(type);
      expect(reply.body, name).toEqual(project.bytes(`beautifact/files/${name}`));
    }
  });
});
