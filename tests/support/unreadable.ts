// Takes away the right to read one file, through the system. Test support only.
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, readFileSync } from 'node:fs';
import { expect, onTestFinished } from 'vitest';

/** The group that holds every Windows account. */
const EVERYONE = '*S-1-1-0';

function icacls(path: string, ...args: string[]): void {
  const run = spawnSync('icacls', [path, ...args], { encoding: 'utf8' });
  expect(run.status, `icacls ${args.join(' ')}: ${run.stdout}${run.stderr}`).toBe(0);
}

/**
 * Makes `path` unreadable: `chmod 000`, or on Windows a deny of read data for everyone. Asserts that reading it fails.
 * Access comes back when the test ends.
 */
export function denyRead(path: string): void {
  onTestFinished(() => {
    if (!existsSync(path)) return;
    if (process.platform === 'win32') icacls(path, '/remove:d', EVERYONE);
    else chmodSync(path, 0o600);
  });
  if (process.platform === 'win32') icacls(path, '/deny', `${EVERYONE}:(RD)`);
  else chmodSync(path, 0o000);
  expect(() => readFileSync(path), `reading ${path} fails`).toThrow();
}
