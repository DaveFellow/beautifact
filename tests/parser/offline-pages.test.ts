import dgram from 'node:dgram';
import dns from 'node:dns';
import http from 'node:http';
import http2 from 'node:http2';
import https from 'node:https';
import { syncBuiltinESMExports } from 'node:module';
import net from 'node:net';
import tls from 'node:tls';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { build } from '../../src/index.js';
import { makeProject } from '../support/project.js';

/** Replaces every network and DNS entry point with a recorder that refuses the call. */
function trapNetwork(): string[] {
  const attempts: string[] = [];
  const entryPoints: [string, object, string][] = [
    ['net', net, 'connect'],
    ['net', net, 'createConnection'],
    ['net.Socket', net.Socket.prototype, 'connect'],
    ['tls', tls, 'connect'],
    ['http', http, 'request'],
    ['http', http, 'get'],
    ['https', https, 'request'],
    ['https', https, 'get'],
    ['http2', http2, 'connect'],
    ['dgram', dgram, 'createSocket'],
    ['dns', dns, 'lookup'],
    ['dns', dns, 'resolve'],
    ['dns', dns, 'resolve4'],
    ['dns', dns, 'resolve6'],
    ['dns.promises', dns.promises, 'lookup'],
    ['dns.promises', dns.promises, 'resolve'],
    ['globalThis', globalThis, 'fetch'],
  ];
  for (const [owner, target, name] of entryPoints) {
    vi.spyOn(target as Record<string, (...args: unknown[]) => unknown>, name).mockImplementation(() => {
      attempts.push(`${owner}.${name}`);
      throw new Error(`network trapped: ${owner}.${name}`);
    });
  }
  syncBuiltinESMExports();
  return attempts;
}

afterEach(() => {
  vi.restoreAllMocks();
  syncBuiltinESMExports();
  delete (globalThis as { bfRan?: unknown }).bfRan;
});

describe('Offline pages', () => {
  it('T7.1 a URL inside a diagram is not fetched and the source is untouched', async () => {
    // Test T7.1 «A URL inside a diagram is not fetched»: no connection or lookup is attempted, and the source bytes are unchanged
    const project = makeProject({
      'docs/login.md': `<!-- bf:diagram d3k8 -->
<svg viewBox="0 0 10 10"><image href="https://example.com/x.png"/></svg>
`,
    });
    const before = project.bytes('docs/login.md');
    const attempts = trapNetwork();

    await build({ root: project.root, files: ['docs/login.md'] });

    project.page();
    expect(attempts).toEqual([]);
    expect(project.bytes('docs/login.md')).toEqual(before);
  });

  it('T7.2 a script in the Markdown is not run by the build', async () => {
    // Test T7.2 «A URL inside a diagram is not fetched»: after the build, `globalThis.bfRan` is undefined
    delete (globalThis as { bfRan?: unknown }).bfRan;
    const project = makeProject({
      'docs/login.md': `## Login
<!-- bf:sec m4q1 -->

<script>globalThis.bfRan = 1</script>
`,
    });

    await build({ root: project.root, files: ['docs/login.md'] });

    project.page();
    expect((globalThis as { bfRan?: unknown }).bfRan).toBeUndefined();
  });
});
