import { linkSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CLAUDE_SKILL, FRESH_INSTALL, isPlainFile, LISTED_FILES, linesNaming, makeRoot, runBfIn } from '../support/install.js';

/** The bytes of the file outside the project root that the target is hard-linked to. */
const OUTSIDE_TEXT = '# Outside notes\nShared by another project.\n';

/** The listed files except `skipped`. */
const otherFiles = (skipped: string): string[] => LISTED_FILES.filter((file) => file !== skipped);

/**
 * Makes `path` a hard link to `<root>/../outside.md`, runs the fresh install, and checks: the file outside keeps its
 * bytes; exactly one output line names `path`; the other 16 listed files are written, and the command exits with code 0.
 */
async function expectHardLinkKept(path: string): Promise<void> {
  const { root, parent } = makeRoot();
  parent.write('outside.md', OUTSIDE_TEXT);
  root.write(path, '');
  root.remove(path);
  linkSync(parent.path('outside.md'), root.path(path));

  const run = await runBfIn(root, FRESH_INSTALL);

  expect(parent.text('outside.md'), `<root>/../outside.md, hard-linked as ${path}`).toBe(OUTSIDE_TEXT);
  expect(linesNaming(run, path), `lines naming ${path}`).toHaveLength(1);
  for (const file of otherFiles(path)) expect(isPlainFile(root, file), `${file} is written`).toBe(true);
  expect(run.code, 'exit code').toBe(0);
}

describe('Hard-linked install targets', () => {
  it('001-S04-T11.1 «Init leaves a hard-linked target unchanged»', async () => {
    // Test 001-S04-T11.1 «Init leaves a hard-linked target unchanged»: the file outside keeps its bytes; exactly one output line names the target; the other 16 listed files are written, and the command exits with code 0
    await expectHardLinkKept(CLAUDE_SKILL);
    await expectHardLinkKept('CLAUDE.md');
  });
});
