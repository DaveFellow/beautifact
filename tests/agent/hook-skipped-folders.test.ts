import { describe, expect, it } from 'vitest';
import { changedPaths, tree } from '../support/outside-root.js';
import { makeProject } from '../support/project.js';
import { claudeCall, expectNoAgentOutput, HOOK_CONFIG, runHook } from '../support/hook.js';

const SESSION_SOURCE = '## Session timeout\n<!-- bf:sec x8r5 -->\n';
const PAGES = ['beautifact/docs/beautifact/notes.html', 'beautifact/docs/docs/node_modules/notes.html'];

describe('Hook skips the tool folder and node_modules', () => {
  it('001-S03-T1.10 «Unwatched write builds nothing»', async () => {
    // Test 001-S03-T1.10 «Unwatched write builds nothing»: each run gives no agent output. `beautifact/docs/beautifact/notes.html` and `beautifact/docs/docs/node_modules/notes.html` do not exist. No file under `beautifact/` other than `notes.md` is created or changed, and no file holds `x8r5` except the source.
    for (const source of ['beautifact/notes.md', 'docs/node_modules/notes.md']) {
      const project = makeProject({ [source]: SESSION_SOURCE }, { ...HOOK_CONFIG, watch: ['**/*.md'] });
      const before = tree(project, 'beautifact');

      const run = await runHook(project, claudeCall(project.path(source)));

      expectNoAgentOutput(run, source);
      for (const page of PAGES) {
        expect(project.bytes(page), `${page} (${source})`).toBeUndefined();
      }
      const changed = changedPaths(before, tree(project, 'beautifact')).filter((path) => path !== 'beautifact/notes.md');
      expect(changed, `files created or changed under beautifact/ other than notes.md (${source})`).toEqual([]);
      const holders = [...project.snapshot()]
        .filter(([path, bytes]) => path !== source && bytes.toString('utf8').includes('x8r5'))
        .map(([path]) => path);
      expect(holders, `files other than the source that hold x8r5 (${source})`).toEqual([]);
    }
  });
});
