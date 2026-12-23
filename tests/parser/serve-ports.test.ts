import { describe, expect, it } from 'vitest';
import { makeProject } from '../support/project.js';
import { freePort, holdPort, runServe, send, trapListen } from '../support/serve.js';

describe('bf serve: ports', { timeout: 20_000 }, () => {
  it('004-S08-T4.1 «Other port»', async () => {
    // Test 004-S08-T4.1 «Other port»: stdout is exactly one line, which holds `http://127.0.0.1:<port>/`. stderr is empty, the code is 0, and the request gives status 200.
    const project = makeProject({ 'beautifact/docs/a.html': '<p>a</p>\n' });
    const port = await freePort();
    trapListen();

    const run = await runServe(project, ['serve', '--port', String(port)]);

    expect(run.err).toEqual([]);
    expect(run.out).toEqual([`serving http://127.0.0.1:${port}/ (press Ctrl+C to stop)`]);
    expect(run.code).toBe(0);
    const reply = await send(port, { target: '/docs/a.html' });
    expect(reply.status).toBe(200);
  });

  it('004-S08-T4.2 «Other port»', async () => {
    // Test 004-S08-T4.2 «Other port»: Each prints one `E-port` line on stderr and nothing on stdout, and returns 1. No server ever listens.
    const project = makeProject();
    const listen = trapListen();

    for (const value of ['0', '65536', '-1', '80.5', 'abc', '1e3', '0x50', '80abc', '']) {
      const run = await runServe(project, ['serve', '--port', value]);

      expect({ code: run.code, out: run.out, err: run.err }, `--port "${value}"`).toEqual({
        code: 1,
        out: [],
        err: [`E-port: "${value}" is not a port from 1 to 65535`],
      });
    }
    const bare = await runServe(project, ['serve', '--port']);
    expect({ code: bare.code, out: bare.out }, '--port with no value').toEqual({ code: 1, out: [] });
    expect(bare.err, '--port with no value').toHaveLength(1);
    expect(bare.err[0]).toMatch(/^E-port: .*is not a port from 1 to 65535$/);
    expect(listen.servers).toHaveLength(0);
  });

  it('004-S08-T4.3 «Other port»', async () => {
    // Test 004-S08-T4.3 «Other port»: `listen` is asked for port 1, then 65535. Each run prints the «in use» line that names its port, not the invalid-port line.
    const project = makeProject();
    const listen = trapListen({ fail: 'EADDRINUSE' });

    for (const port of [1, 65_535]) {
      const run = await runServe(project, ['serve', '--port', String(port)]);

      expect({ code: run.code, out: run.out, err: run.err }, `--port ${port}`).toEqual({
        code: 1,
        out: [],
        err: [`E-port: port ${port} is already in use`],
      });
    }
    expect(listen.requested).toEqual([1, 65_535]);
  });

  it('004-S08-T4.4 «Port is taken»', async () => {
    // Test 004-S08-T4.4 «Port is taken»: stderr is exactly one `E-port` line that names the port. stdout is empty, the code is 1, and the other server still answers.
    const project = makeProject();
    const port = await holdPort();
    trapListen();

    const run = await runServe(project, ['serve', '--port', String(port)]);

    expect(run.err).toEqual([`E-port: port ${port} is already in use`]);
    expect(run.out).toEqual([]);
    expect(run.code).toBe(1);
    const reply = await send(port, { target: '/' });
    expect({ status: reply.status, body: reply.body.toString('utf8') }).toEqual({ status: 200, body: 'held' });
  });

  it('004-S08-T4.5 «Port is taken»', async () => {
    // Test 004-S08-T4.5 «Port is taken»: stderr is exactly one `E-port` line that names `9562`. stdout is empty and the code is 1.
    const project = makeProject();
    const listen = trapListen({ fail: 'EACCES' });

    const run = await runServe(project, ['serve']);

    expect(run.err).toEqual(['E-port: port 9562 cannot be used']);
    expect(run.out).toEqual([]);
    expect(run.code).toBe(1);
    expect(listen.requested).toEqual([9562]);
  });
});
