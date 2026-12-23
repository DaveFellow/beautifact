import { describe, expect, it } from 'vitest';
import {
  actionSteps,
  combinationsOf,
  commandsOf,
  conditionOf,
  expectOneCommand,
  folderPath,
  inMatrix,
  installWorkflow,
  jobOf,
  mapping,
  needsOf,
  runsFor,
  scriptStep,
  stepsOf,
  text,
  type Mapping,
} from '../support/workflow.js';

/** A whole value that is one matrix expression. */
const MATRIX_VALUE = /^\$\{\{\s*matrix\.[\w-]+\s*\}\}$/;

/** The `check` job, its combinations, and its `setup-node` step. */
function checkJob(): { job: Mapping; combinations: Mapping[]; setupNode: Mapping } {
  const job = jobOf(installWorkflow(), 'check');
  const steps = stepsOf(job);
  const [setup = -1] = actionSteps(steps, 'setup-node');
  expect(setup, '`check` uses actions/setup-node').toBeGreaterThanOrEqual(0);
  return { job, combinations: combinationsOf(job), setupNode: steps[setup] ?? {} };
}

/** True when `command` installs a version of npm globally. */
function installsNpm(command: string, version: string): boolean {
  const plain = command.replace(/["']/g, '');
  return (
    /^(sudo )?npm(\.cmd)? (install|i)\b/.test(plain) &&
    /\s(-g|--global)(\s|$)/.test(plain) &&
    new RegExp(`\\snpm@${version}(\\s|$)`).test(plain)
  );
}

describe('Checks before a release', () => {
  it('007-S02-T1.1 «Required check fails»', () => {
    // Test 007-S02-T1.1 «Required check fails»: `release` needs exactly `package` and `check`; `check` needs `package`; `release.if` has no `always()`, `failure()`, or `cancelled()`; `package` and `check` have no `continue-on-error`, on the job or a step.
    const workflow = installWorkflow();
    const release = jobOf(workflow, 'release');
    const check = jobOf(workflow, 'check');
    const pack = jobOf(workflow, 'package');

    expect(needsOf(release).sort()).toEqual(['check', 'package']);
    expect(needsOf(check)).toContain('package');
    expect(text(release['if'])).not.toMatch(/\b(always|failure|cancelled)\s*\(/i);
    const tolerated = [pack, check].flatMap((job) => [job, ...stepsOf(job)]).filter((part) => 'continue-on-error' in part);
    expect(tolerated).toEqual([]);
  });

  it('007-S02-T1.2 «Required check fails»', () => {
    // Test 007-S02-T1.2 «Required check fails»: `ubuntu-latest` and `windows-latest` each run Node 22, 24, and 26 with the bundled npm, plus one separate npm 12 run; `runs-on` and `node-version` use the matrix values.
    const { job, combinations, setupNode } = checkJob();
    const runsOn = text(job['runs-on']);
    const nodeVersion = text(mapping(setupNode['with'])['node-version']);

    expect(runsOn).toMatch(MATRIX_VALUE);
    expect(nodeVersion).toMatch(MATRIX_VALUE);
    const runs = combinations.map((combination) => ({
      os: inMatrix(runsOn, combination),
      node: inMatrix(nodeVersion, combination),
      npm: text(combination['npm']),
    }));
    const bundled = runs.filter((run) => run.npm === '').map((run) => `${run.os} node ${run.node}`);
    expect(bundled.sort()).toEqual([
      'ubuntu-latest node 22',
      'ubuntu-latest node 24',
      'ubuntu-latest node 26',
      'windows-latest node 22',
      'windows-latest node 24',
      'windows-latest node 26',
    ]);
    const extra = runs.filter((run) => run.npm !== '');
    expect(extra.map((run) => `${run.os} npm ${run.npm}`).sort()).toEqual(['ubuntu-latest npm 12', 'windows-latest npm 12']);
    for (const run of extra) expect(['22', '24', '26']).toContain(run.node);
    expect(combinations.filter((combination) => !runsFor(setupNode, combination))).toEqual([]);
  });

  it('007-S02-T1.3 «Required check fails»', () => {
    // Test 007-S02-T1.3 «Required check fails»: the npm 12 combination installs `npm@12` globally after `setup-node` and before `scripts/check-install.mjs`; the bundled one skips that step.
    const { job, combinations } = checkJob();
    const npm12 = combinations.filter((combination) => text(combination['npm']) === '12');
    const bundled = combinations.filter((combination) => combination['npm'] === undefined);
    expect(npm12.length, 'combinations with npm 12').toBeGreaterThan(0);
    expect(bundled.length, 'combinations with the bundled npm').toBeGreaterThan(0);
    const activeSteps = (combination: Mapping): Mapping[] => stepsOf(job).filter((step) => runsFor(step, combination));
    const commands = (step: Mapping, combination: Mapping): string[] => commandsOf(inMatrix(step['run'], combination));

    for (const combination of npm12) {
      const steps = activeSteps(combination);
      const [setup = -1] = actionSteps(steps, 'setup-node');
      const install = steps.findIndex((step) => commands(step, combination).some((command) => installsNpm(command, '12')));
      const check = scriptStep(steps, 'check-install.mjs')?.index ?? -1;
      expect(setup, 'setup-node runs').toBeGreaterThanOrEqual(0);
      expect(install, 'npm@12 is installed after setup-node').toBeGreaterThan(setup);
      expect(check, 'check-install.mjs runs after npm@12 is installed').toBeGreaterThan(install);
    }
    for (const combination of bundled) {
      const steps = activeSteps(combination);
      expect(scriptStep(steps, 'check-install.mjs'), 'check-install.mjs runs').toBeDefined();
      const installs = steps.flatMap((step) => commands(step, combination)).filter((command) => /\bnpm@/.test(command));
      expect(installs, 'no other npm is installed').toEqual([]);
    }
    for (const combination of combinations) {
      const steps = activeSteps(combination);
      expectOneCommand(steps[scriptStep(steps, 'check-install.mjs')?.index ?? -1]);
    }
  });

  it('007-S02-T1.4 «Required check fails»', () => {
    // Test 007-S02-T1.4 «Required check fails»: `package` uploads the folder `build-package.mjs` wrote; the other jobs download that artifact name with no `run-id` or `repository`; `check-install.mjs` and `release.mjs` get the downloaded folder.
    const workflow = installWorkflow();
    const steps = stepsOf(jobOf(workflow, 'package'));
    const build = scriptStep(steps, 'build-package.mjs');
    const uploads = actionSteps(steps, 'upload-artifact');
    expect(build, '`package` runs build-package.mjs').toBeDefined();
    expect(uploads, '`package` uploads one artifact').toHaveLength(1);
    const [upload = -1] = uploads;
    const uploaded = mapping(steps[upload]?.['with']);
    const name = text(uploaded['name']);

    expect(name, 'the artifact has a name').not.toBe('');
    expect(folderPath(text(uploaded['path']))).toBe(build?.folder);
    expect(upload, 'the upload comes after the build').toBeGreaterThan(build?.index ?? Infinity);
    const checkouts = actionSteps(steps, 'checkout');
    expect(checkouts.length, '`package` checks out the repository').toBeGreaterThan(0);
    const firstRun = steps.findIndex((step) => step['run'] !== undefined);
    expect(Math.max(...checkouts), '`package` checks out before it runs anything').toBeLessThan(firstRun);

    const consumers = { check: 'check-install.mjs', 'check-macos': 'check-install.mjs', release: 'release.mjs' };
    for (const [job, script] of Object.entries(consumers)) {
      const others = stepsOf(jobOf(workflow, job));
      const downloads = actionSteps(others, 'download-artifact');
      expect(downloads, `\`${job}\` downloads one artifact`).toHaveLength(1);
      const [download = -1] = downloads;
      // A checkout cleans the workspace, so one after the download would remove the package.
      const checkedOut = actionSteps(others, 'checkout');
      expect(checkedOut.length, `\`${job}\` checks out the repository`).toBeGreaterThan(0);
      expect(Math.max(...checkedOut), `\`${job}\` checks out before the download`).toBeLessThan(download);
      const options = mapping(others[download]?.['with']);
      expect(text(options['name']), `the artifact of \`${job}\``).toBe(name);
      expect(Object.keys(options), `\`${job}\` takes it from this run`).not.toContain('run-id');
      expect(Object.keys(options), `\`${job}\` takes it from this repository`).not.toContain('repository');
      const use = scriptStep(others, script);
      expect(use?.folder, `\`${job}\` gives ${script} the downloaded folder`).toBe(folderPath(text(options['path']) || '.'));
      expect(use?.index ?? -1, `\`${job}\` downloads before it runs ${script}`).toBeGreaterThan(download);
    }
  });

  it('007-S02-T1.6 «Required check fails»', () => {
    // Test 007-S02-T1.6 «Required check fails»: the workflow has exactly `contents: read`; `release` has exactly `contents: write`; no other job has any write permission.
    const workflow = installWorkflow();
    const release = jobOf(workflow, 'release');

    expect(workflow['permissions']).toEqual({ contents: 'read' });
    expect(release['permissions']).toEqual({ contents: 'write' });
    const writers = Object.entries(mapping(workflow['jobs']))
      .filter(([name]) => name !== 'release')
      .filter(([, job]) => {
        const permissions = mapping(job)['permissions'];
        return permissions === 'write-all' || Object.values(mapping(permissions)).includes('write');
      })
      .map(([name]) => name);
    expect(writers).toEqual([]);
  });

  it('007-S02-T1.7 «Required check fails»', () => {
    // Test 007-S02-T1.7 «Required check fails»: triggers are only `push` to `master` and `workflow_dispatch`; `release.if` joins with `&&` only: event `push`, ref `refs/heads/master`, and repository `DaveFellow/beautifact`.
    const workflow = installWorkflow();
    const release = jobOf(workflow, 'release');
    const triggers = mapping(workflow['on']);

    expect(Object.keys(triggers).sort()).toEqual(['push', 'workflow_dispatch']);
    expect(triggers['push']).toEqual({ branches: ['master'] });
    const condition = conditionOf(release['if']);
    const clauses = condition.split('&&').map((clause) => clause.trim().replace(/\s*==\s*/, ' == '));
    expect(clauses.sort()).toEqual([
      "github.event_name == 'push'",
      "github.ref == 'refs/heads/master'",
      "github.repository == 'DaveFellow/beautifact'",
    ]);
  });

  it('007-S02-T1.8 «Required check fails»', () => {
    // Test 007-S02-T1.8 «Required check fails»: `package` runs `npm ci --ignore-scripts`, then `npm run build`, then `build-package.mjs`; `release` runs no `npm` or `npx`; every `uses` in the workflow starts with `actions/`.
    const workflow = installWorkflow();
    const commands = (job: Mapping): string[] => stepsOf(job).flatMap((step) => commandsOf(text(step['run'])));
    const pack = commands(jobOf(workflow, 'package'));
    const release = commands(jobOf(workflow, 'release'));

    expect(pack.filter((command) => /\b(npm|npx)\b/.test(command))).toEqual(['npm ci --ignore-scripts', 'npm run build']);
    const build = pack.findIndex((command) => /scripts\/build-package\.mjs\s/.test(command));
    expect(build, 'build-package.mjs runs after the build').toBeGreaterThan(pack.indexOf('npm run build'));
    expect(release.some((command) => /scripts\/release\.mjs\s/.test(command))).toBe(true);
    const releaseSteps = stepsOf(jobOf(workflow, 'release'));
    expectOneCommand(releaseSteps[scriptStep(releaseSteps, 'release.mjs')?.index ?? -1]);
    expect(release.filter((command) => /\b(npm|npx)\b/.test(command))).toEqual([]);
    const actions = Object.values(mapping(workflow['jobs']))
      .map(mapping)
      .flatMap((job) => [job, ...stepsOf(job)])
      .filter((part) => part['uses'] !== undefined)
      .map((part) => text(part['uses']));
    expect(actions.length).toBeGreaterThan(0);
    expect(actions.filter((action) => !action.startsWith('actions/'))).toEqual([]);
  });

  it('007-S02-T1.9 «macOS is not available»', () => {
    // Test 007-S02-T1.9 «macOS is not available»: `check-macos` runs `check-install.mjs` on `macos-latest` and needs only `package`; it has no `continue-on-error`, so a failure shows; `release` does not reach it, directly or through another job.
    const workflow = installWorkflow();
    const macos = jobOf(workflow, 'check-macos');
    const steps = stepsOf(macos);
    const check = scriptStep(steps, 'check-install.mjs');

    expect(check, '`check-macos` runs check-install.mjs').toBeDefined();
    const systems = combinationsOf(macos).map((combination) => inMatrix(macos['runs-on'], combination));
    expect([...new Set(systems)]).toEqual(['macos-latest']);
    expect(macos['if'], 'the job always runs').toBeUndefined();
    expect(steps[check?.index ?? -1]?.['if'], 'the check always runs').toBeUndefined();
    expectOneCommand(steps[check?.index ?? -1]);
    expect(needsOf(macos)).toEqual(['package']);
    expect([macos, ...steps].filter((part) => 'continue-on-error' in part)).toEqual([]);

    jobOf(workflow, 'release');
    const reached = new Set<string>();
    const visit = (name: string): void => {
      for (const needed of needsOf(mapping(mapping(workflow['jobs'])[name]))) {
        if (reached.has(needed)) continue;
        reached.add(needed);
        visit(needed);
      }
    };
    visit('release');
    expect([...reached]).toContain('package');
    expect([...reached]).not.toContain('check-macos');
  });

  it('007-S02-T1.10 «macOS is not available»', () => {
    // Test 007-S02-T1.10 «macOS is not available»: `release` has a fixed group, with `cancel-in-progress` false or absent; the workflow itself has no `concurrency`.
    const workflow = installWorkflow();
    const concurrency = jobOf(workflow, 'release')['concurrency'];
    const group = typeof concurrency === 'string' ? concurrency : text(mapping(concurrency)['group']);

    expect(group, '`release` has a concurrency group').not.toBe('');
    expect(group).not.toContain('${{');
    expect([undefined, false]).toContain(mapping(concurrency)['cancel-in-progress']);
    expect(workflow['concurrency']).toBeUndefined();
  });
});
