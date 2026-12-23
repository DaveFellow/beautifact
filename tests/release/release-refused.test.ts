import { describe, expect, it } from 'vitest';
import type { CommandRun } from '../e2e/support/bf-command.js';
import { makePackage, Origin } from '../support/release-remote.js';

/** The run ended by itself, with an exit code other than 0. */
function expectFailure(run: CommandRun, label = ''): void {
  expect(run.status, `${label}\n${run.stderr}`).not.toBe(0);
  expect(run.status, `${label}: the process ended by itself`).not.toBeNull();
}

describe('Release that fails', { timeout: 120_000 }, () => {
  it('007-S01-T2.7 «Lower version»', () => {
    // Test 007-S01-T2.7 «Lower version»: exit code is not 0; stderr contains `0.0.9` and `0.1.0`; refs are unchanged.
    const origin = new Origin();
    origin.publish('0.1.0');
    const before = origin.refs();

    const run = origin.release(makePackage('0.0.9'));

    expectFailure(run);
    expect(run.stderr).toContain('0.0.9');
    expect(run.stderr).toContain('0.1.0');
    expect(origin.refs()).toEqual(before);
  });

  it('007-S01-T2.8 «Lower version»', () => {
    // Test 007-S01-T2.8 «Lower version»: exit code is not 0; stderr contains `0.9.0` and `0.10.0`; refs are unchanged.
    const origin = new Origin();
    origin.publish('0.9.0');
    origin.publish('0.10.0');
    const before = origin.refs();

    const run = origin.release(makePackage('0.9.0'));

    expectFailure(run);
    expect(run.stderr).toContain('0.9.0');
    expect(run.stderr).toContain('0.10.0');
    expect(origin.refs()).toEqual(before);
  });

  it('007-S01-T2.9 «Version with a suffix»', () => {
    // Test 007-S01-T2.9 «Version with a suffix»: exit code is not 0; stderr contains `0.2.0-beta.1`; refs are unchanged.
    const origin = new Origin();
    origin.publish('0.1.0');
    const before = origin.refs();

    const run = origin.release(makePackage('0.2.0-beta.1'));

    expectFailure(run);
    expect(run.stderr).toContain('0.2.0-beta.1');
    expect(origin.refs()).toEqual(before);
  });

  it('007-S01-T2.10 «Version with a suffix»', () => {
    // Test 007-S01-T2.10 «Version with a suffix»: each of `0.2.0 --force`, `0.2.0;echo x`, `--delete`, `0.2`, `v0.2.0`, and `0.2.0` followed by a newline exits with a code other than 0, and refs are unchanged after each.
    const origin = new Origin();
    const before = origin.refs();

    for (const version of ['0.2.0 --force', '0.2.0;echo x', '--delete', '0.2', 'v0.2.0', '0.2.0\n']) {
      const label = `version ${JSON.stringify(version)}`;

      const run = origin.release(makePackage(version));

      expectFailure(run, label);
      expect(origin.refs(), label).toEqual(before);
    }
  });

  it('007-S01-T2.11 «Release cannot be written»', () => {
    // Test 007-S01-T2.11 «Release cannot be written»: exit code is not 0; `dist` still points to the `0.1.0` commit, and `v0.2.0` does not exist.
    const origin = new Origin();
    const old = origin.publish('0.1.0');
    origin.refuse('refs/tags/v0.2.0');

    const run = origin.release(makePackage('0.2.0'));

    expectFailure(run);
    const refs = origin.refs();
    expect(refs['refs/heads/dist']).toBe(old);
    expect(Object.keys(refs)).not.toContain('refs/tags/v0.2.0');
  });

  it('007-S01-T2.12 «Release cannot be written»', () => {
    // Test 007-S01-T2.12 «Release cannot be written»: exit code is not 0; `dist` still points to the `0.1.0` commit, and `v0.2.0` does not exist.
    const origin = new Origin();
    const old = origin.publish('0.1.0');
    origin.refuse('refs/heads/dist');

    const run = origin.release(makePackage('0.2.0'));

    expectFailure(run);
    const refs = origin.refs();
    expect(refs['refs/heads/dist']).toBe(old);
    expect(Object.keys(refs)).not.toContain('refs/tags/v0.2.0');
  });
});
