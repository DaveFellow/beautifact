import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LOGIN_SOURCE, makeProject } from '../support/project.js';
import { runSplit } from '../support/split-run.js';
import { HOOK_CONFIG } from '../support/hook.js';

const LOCK = 'beautifact/.lock';

describe('Lock owner', () => {
  it('001-S03-T5.10 «Two rebuilds at once keep both history versions»', async () => {
    // Test 001-S03-T5.10 «Two rebuilds at once keep both history versions»: the first build exits with code 0 and leaves no `beautifact/.lock`; the second build exits with code 0, and `beautifact/.lock` is still there and still holds the other process id
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
    const lock = project.path(LOCK);

    const first = await runSplit(project, ['build', 'docs/login.md']);
    expect(first.code, 'exit code of the first build').toBe(0);
    expect(existsSync(lock), 'beautifact/.lock after the first build').toBe(false);

    project.write('docs/login.md', LOGIN_SOURCE.replace('15 min', '30 min'));
    // Another live process: the parent of this test process. Its id replaces the build's own id while the build holds the lock.
    const other = String(process.ppid);
    let swapped = false;
    let polling = true;
    const poll = (): void => {
      if (!polling) return;
      try {
        if (readFileSync(lock, 'utf8') !== other) {
          writeFileSync(lock, other);
          swapped = true;
        }
      } catch {
        // No lock yet.
      }
      setImmediate(poll);
    };
    setImmediate(poll);
    let second;
    try {
      second = await runSplit(project, ['build', 'docs/login.md']);
    } finally {
      polling = false;
    }

    expect(swapped, 'the lock was seen and its process id replaced during the second build').toBe(true);
    expect(second.code, 'exit code of the second build').toBe(0);
    expect(existsSync(lock), 'beautifact/.lock after the second build').toBe(true);
    expect(existsSync(lock) ? readFileSync(lock, 'utf8') : undefined, 'content of beautifact/.lock').toBe(other);
  });
});
