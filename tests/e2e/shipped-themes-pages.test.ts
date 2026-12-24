import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pageHashes, pinnedProject } from '../support/pinned-pages.js';
import { buildBfCommand, runBf, type BuiltCommand } from './support/bf-command.js';

let built: BuiltCommand;

beforeAll(() => {
  built = buildBfCommand();
}, 120_000);

afterAll(() => {
  built.dispose();
});

/** SHA-256 of each demo page, as built before change 008. */
const PINNED = {
  default: {
    '1-proposal': '29167b5b265fb853ea64636e09f29b9d13112eecba77add27dcd5ebf13b86006',
    '2-spec': 'bcc268fb43220c474b4d4ccf41416eea1a95c6f5ba374809ecebaf171c9d5c05',
    '3-design': '1453dcf5ea30cc801d98178974d7f9d58b8905ae738eb8dbbcc8cd573c596df4',
    '4-tasks': 'daa02e00513b08c282cbacf920a9b8d2afd56605d98f5ac8f7949459d89e186d',
    '5-review': 'c082d67a8fb9532a7a55a0809accc056fc3c357410e5b34f8decb98b55f29722',
  },
  webawesome: {
    '1-proposal': '780d1d459a199cd590d5e61fa79e3878937193f7d29cdf3015c9600757ca0cba',
    '2-spec': 'd520ddce1079f8621bb50178d16e7eb6431d5571ed82adc76d24e8eecaddcef8',
    '3-design': '5e568fd2cb7a1bf7653fb718e673c5754596107b8a56248df6f84651caedbc17',
    '4-tasks': '53cc2a9d7b9b85b64c0ce76681ae09834d756b9ca9c2b78f6a9ab833845cdb54',
    '5-review': 'a096f7fca94a6b420b64c3cae5d562a2db14a84159979fb3cf6ecc05b0b38402',
  },
};

describe('Pages of the shipped themes', { timeout: 120_000 }, () => {
  it('008-S01-T1.1 «Shipped themes are unchanged»', () => {
    // Test 008-S01-T1.1 «Shipped themes are unchanged»: exit 0; each of the 10 pages under `beautifact/docs/` has its pinned bytes.
    for (const theme of ['default', 'webawesome'] as const) {
      const root = pinnedProject(theme, 'demo/waitlist', 'waitlist');

      const run = runBf(built, root, ['build', '--all']);

      expect(run.status, `${theme}\n${run.stderr}`).toBe(0);
      expect(pageHashes(root, 'waitlist', Object.keys(PINNED[theme])), theme).toEqual(PINNED[theme]);
    }
  });
});
