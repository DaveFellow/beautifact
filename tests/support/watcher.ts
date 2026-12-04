// Starts and stops the file watcher, and writes files from another process. Test support only.
import { spawnSync } from 'node:child_process';
import { expect } from 'vitest';
import { startWatcher } from '../../src/index.js';
import type { Project } from './project.js';

/** Starts the watcher on the project, runs `body`, and always stops the watcher. */
export async function whileWatching(project: Project, body: () => Promise<void>): Promise<void> {
  const watcher = await startWatcher({ root: project.root });
  try {
    await body();
  } finally {
    await watcher.close();
  }
}

/** Writes a file from another process, not through the hook. */
export function writeFromAnotherProcess(path: string, content: string): void {
  const run = spawnSync(process.execPath, ['-e', 'require("node:fs").writeFileSync(process.argv[1], process.argv[2])', path, content]);
  expect(run.status, 'the writing process exits with code 0').toBe(0);
}
