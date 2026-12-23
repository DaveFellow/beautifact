// Runs `scripts/check-install.mjs` of this repository on a package folder. Test support only.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import type { CommandRun } from '../e2e/support/bf-command.js';
import { REPO, tempFolder } from './package-repo.js';

/** Its temporary project and repository land in a folder that is removed when the test ends. */
export function checkInstall(folder: string, env: NodeJS.ProcessEnv): CommandRun {
  const temporary = tempFolder('bf-check-');
  const kept = Object.entries(env).filter(([name]) => !/^(temp|tmp|tmpdir)$/i.test(name));
  const run = spawnSync(process.execPath, [join(REPO, 'scripts', 'check-install.mjs'), folder], {
    cwd: REPO,
    env: { ...Object.fromEntries(kept), TEMP: temporary, TMP: temporary, TMPDIR: temporary },
    encoding: 'utf8',
    timeout: 540_000,
  });
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}
