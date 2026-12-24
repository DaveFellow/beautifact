import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runBfIn } from '../support/install.js';
import { link, makeNestedProject } from '../support/outside-root.js';
import type { Project } from '../support/project.js';
import {
  AFTER,
  BEFORE,
  BLOCK,
  buildSources,
  builtProject,
  ended,
  IDS,
  LOGIN,
  NEW_BLOCK,
  patched,
  refused,
  shown,
  SOURCE,
} from '../support/show-and-patch.js';
import { namesWord, type SplitRun } from '../support/split-run.js';

const CONFIG_FILE = 'beautifact/config.json';
const LOCK = 'beautifact/.lock';
const BOM = '\uFEFF';

const starting = (lines: string[], prefix: string): string[] => lines.filter((line) => line.startsWith(prefix));

const sourceBytes = (project: Project): Buffer => readFileSync(project.path(SOURCE));

/** Asserts exit 1, one `W-` line on the standard output that names `file`, and one `E-` line on the error stream that names `k7m2`. */
function expectWarnedRefusal(run: SplitRun, file: string, label: string): void {
  expect(run.code, `exit code of ${label}`).toBe(1);
  const warnings = starting(run.out, 'W-');
  expect(warnings, `W- lines of ${label}`).toHaveLength(1);
  expect(warnings[0], `warning of ${label}`).toContain(file);
  const errors = starting(run.err, 'E-');
  expect(errors, `E- lines of ${label}`).toHaveLength(1);
  expect(namesWord(errors[0] ?? '', 'k7m2'), `error of ${label} names k7m2: ${errors[0] ?? ''}`).toBe(true);
}

describe('Show and patch mutation gaps', () => {
  it('008-S09-T1.11 «One block is printed»: after an empty first line, and after a byte order mark', async () => {
    // Test 008-S09-T1.11 «One block is printed»: exit 0; each output is exactly the hint line and the text of `k7m2`, with no byte order mark and no text of `n1a2`
    const sources = {
      'an empty first line': `\n${BLOCK}${AFTER}`,
      'a byte order mark': `${BOM}${BLOCK}${AFTER}`,
    };

    for (const [start, source] of Object.entries(sources)) {
      const project = await builtProject({ [SOURCE]: source });

      expect(await shown(project, 'k7m2'), `source that starts with ${start}`).toBe('<!-- bf:req k7m2 -->\nThe old rule.');
    }
  });

  it('008-S09-T1.12 «Symlinked id registry is not read»: the warning is printed, for a linked config and a folder as the lock too', async () => {
    // Test 008-S09-T1.12 «Symlinked id registry is not read»: (a) and (b): each run exits 1, standard output holds exactly one `W-` line, which names the linked file, the error stream holds exactly one `E-` line, which names `k7m2`, and the source keeps its bytes; (c): exit 0, exactly one `W-` line, which names `beautifact/.lock`, and the source holds the new block
    for (const file of [IDS, CONFIG_FILE]) {
      const { parent, project } = makeNestedProject({ [SOURCE]: LOGIN });
      await buildSources(project);
      parent.write('outside.json', project.text(file) ?? '');
      rmSync(project.path(file));
      link(project, file, parent.path('outside.json'));

      for (const [argv, input] of [[['show', 'k7m2'], undefined], [['patch', 'k7m2'], NEW_BLOCK]] as const) {
        const run = await runBfIn(project, [...argv], input);

        expectWarnedRefusal(run, file, `bf ${argv.join(' ')} with ${file} as a symlink`);
        expect(project.text(SOURCE)).toBe(LOGIN);
      }
    }

    const project = await builtProject();
    rmSync(project.path(LOCK), { recursive: true, force: true });
    mkdirSync(project.path(LOCK));

    const run = await patched(project, 'k7m2', NEW_BLOCK);

    const warnings = starting(run.lines, 'W-');
    expect(warnings, 'W- lines with a folder as the lock').toHaveLength(1);
    expect(warnings[0]).toContain(LOCK);
    expect(project.text(SOURCE)).toBe(`${BEFORE}${NEW_BLOCK}${AFTER}`);
  });

  it('008-S09-T2.17 «One block is replaced»: a byte order mark before the block stays', async () => {
    // Test 008-S09-T2.17 «One block is replaced»: exit 0; the source is the byte order mark, the new block, and the unchanged rest, byte for byte
    const project = await builtProject({ [SOURCE]: `${BOM}${BLOCK}${AFTER}` });

    await patched(project, 'k7m2', NEW_BLOCK);

    expect(sourceBytes(project)).toEqual(Buffer.from(`${BOM}${NEW_BLOCK}${AFTER}`, 'utf8'));
  });

  it('008-S09-T2.18 «One block is replaced»: a later last block without a final line ending', async () => {
    // Test 008-S09-T2.18 «One block is replaced»: exit 0; the new block keeps its final line ending, the blank line stays, and the file still ends with no line ending
    for (const eol of ['\n', '\r\n']) {
      const open = (text: string): string => text.replace(/\n$/, '').replaceAll('\n', eol);
      const project = await builtProject({ [SOURCE]: open(`${BEFORE}${BLOCK}${AFTER}`) });

      await patched(project, 'k7m2', NEW_BLOCK);

      expect(sourceBytes(project), `with ${JSON.stringify(eol)}`).toEqual(Buffer.from(open(`${BEFORE}${NEW_BLOCK}${AFTER}`), 'utf8'));
    }
  });

  it('008-S09-T2.19 «Text that swallows the next block is refused»: a raised or lowered heading level', async () => {
    // Test 008-S09-T2.19 «Text that swallows the next block is refused»: both are refused: exit 1, one `E-` line that names `k7m2`, and no file changes
    const logIn = ['### Log in', '<!-- bf:req k7m2 -->', 'The old rule.', ''];
    const logOut = ['### Log out', '<!-- bf:req n1a2 -->', 'The last rule.'];
    const cases = [
      {
        source: ended(['## Login', '<!-- bf:sec m4q1 -->', '', ...logIn, ...logOut]),
        text: ended(['## Log in', '<!-- bf:req k7m2 -->', 'The new rule.', '<!-- /bf k7m2 -->']),
      },
      {
        source: ended(['### Intro', '<!-- bf:req m4q1 -->', 'The first rule.', '', ...logIn, ...logOut]),
        text: ended(['#### Log in', '<!-- bf:req k7m2 -->', 'The new rule.']),
      },
    ];

    for (const { source, text } of cases) {
      const project = await builtProject({ [SOURCE]: source });

      await refused(project, ['patch', 'k7m2'], text);
    }
  });
});
