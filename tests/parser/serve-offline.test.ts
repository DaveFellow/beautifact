import { spawn } from 'node:child_process';
import { afterEach, describe, expect, it, onTestFinished } from 'vitest';
import { restoreNetwork, trapNetwork } from '../support/page-assets.js';
import { makeProject } from '../support/project.js';
import { countOutgoing, runServe, send, startServe, trapListen } from '../support/serve.js';

afterEach(() => {
  restoreNetwork();
});

/** Requests each target of the server on `port` from another process, one after another, and returns the statuses. */
function requestFromChild(port: number, targets: string[]): Promise<number[]> {
  const script = `
    const http = require('node:http');
    const [port, ...targets] = process.argv.slice(1);
    const status = (path) => new Promise((resolve) => {
      const options = { host: '127.0.0.1', port: Number(port), path, agent: false, headers: { Host: '127.0.0.1:' + port } };
      const request = http.request(options, (response) => {
        response.resume();
        response.on('end', () => resolve(response.statusCode));
      });
      request.setTimeout(5000, () => request.destroy());
      request.on('error', () => resolve(0));
      request.end();
    });
    (async () => {
      const statuses = [];
      for (const target of targets) statuses.push(await status(target));
      process.stdout.write(JSON.stringify(statuses));
    })();
  `;
  const child = spawn(process.execPath, ['-e', script, String(port), ...targets], { stdio: ['ignore', 'pipe', 'inherit'] });
  onTestFinished(() => {
    child.kill();
  });
  return new Promise((resolve, reject) => {
    let output = '';
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
      output += chunk;
    });
    child.once('error', reject);
    child.once('close', () => resolve(JSON.parse(output || '[]') as number[]));
  });
}

describe('bf serve: no outgoing call', { timeout: 30_000 }, () => {
  it('004-S08-T5.1 «Server makes no outgoing call»', async () => {
    // Test 004-S08-T5.1 «Server makes no outgoing call»: Statuses 200 and 404. The trap records no attempt. From before
    // the start to the last response, the server process makes no `connect` call and starts no process.
    const project = makeProject({ 'beautifact/docs/a.html': '<script src="https://cdn.example/lib.js"></script>\n' });
    const outgoing = countOutgoing();
    const { port } = await startServe(project);
    const attempts = trapNetwork();

    const statuses = await requestFromChild(port, ['/docs/a.html', 'http://example.com/x']);

    restoreNetwork();
    expect(statuses).toEqual([200, 404]);
    expect(attempts).toEqual([]);
    expect(outgoing.connects, 'connect calls before the trap').toBe(0);
    // One process is the test's own child, which sends the requests.
    expect(outgoing.processes - 1, 'processes the server started').toBe(0);
  });

  it('004-S08-T5.2 «Server makes no outgoing call»', async () => {
    // Test 004-S08-T5.2 «Server makes no outgoing call»: Exactly one server, with address `127.0.0.1` and the requested port.
    const project = makeProject({ 'beautifact/docs/a.html': '<p>a</p>\n' });
    const { port, listen } = await startServe(project);

    const reply = await send(port, { target: '/docs/a.html' });

    expect(reply.status).toBe(200);
    expect(listen.servers.map((server) => server.address())).toEqual([
      expect.objectContaining({ address: '127.0.0.1', port }),
    ]);
  });

  it('004-S08-T5.3 «Usage line names serve»', async () => {
    // Test 004-S08-T5.3 «Usage line names serve»: Each prints the same single usage line on stderr, which holds `serve [--port <n>]`, prints nothing on stdout, and returns 1. No server listens.
    const project = makeProject();
    const listen = trapListen();
    const printed: string[] = [];

    for (const argv of [['nope'], [], ['serve', 'docs']]) {
      const run = await runServe(project, argv);
      const label = `bf ${argv.join(' ')}`;

      expect(run.err, label).toHaveLength(1);
      expect(run.err[0], label).toContain('serve [--port <n>]');
      expect(run.out, label).toEqual([]);
      expect(run.code, label).toBe(1);
      printed.push(...run.err);
    }
    expect(new Set(printed).size, 'distinct usage lines').toBe(1);
    expect(listen.servers).toHaveLength(0);
  });
});
