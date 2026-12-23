import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  at,
  FRESH_INSTALL,
  legendText,
  linesOf,
  LISTED_FILES,
  listTree,
  makeRoot,
  readJson,
  runBfIn,
  SKILLS,
  THEME_FILES,
} from '../support/install.js';
import { isSymlink, link } from '../support/outside-root.js';
import { SHIPPED_THEME, type Project } from '../support/project.js';
import { mapLines, modulePath, written } from '../support/skill-modules.js';
import { namesWord, type SplitRun } from '../support/split-run.js';

const REQ_TEMPLATE = 'beautifact/themes/default/req/default.html';
const PACKAGE = 'beautifact/package.json';

async function install(root: Project): Promise<SplitRun> {
  const run = await runBfIn(root, FRESH_INSTALL);
  expect(run.code, 'exit code').toBe(0);
  return run;
}

function shipped(path: string): Buffer {
  return readFileSync(join(SHIPPED_THEME, path.slice('beautifact/themes/default/'.length)));
}

describe('Init', () => {
  it('004-S07-T9.2 «Yes flag writes without questions»', async () => {
    // Test 004-S07-T9.2 «Yes flag writes without questions»: The new files are exactly the 17 listed files. `beautifact/package.json` parses to exactly `{"private": true}`. The config has `framework`, `mode`, and `watch`, and no `types`, `practice`, or `theme`.
    const { root } = makeRoot();
    const before = listTree(root.root).files;

    await install(root);

    const added = [...listTree(root.root).files.keys()].filter((path) => !before.has(path));
    expect(LISTED_FILES).toHaveLength(17);
    expect(added.sort()).toEqual([...LISTED_FILES].sort());
    expect(readJson(root, PACKAGE)).toEqual({ private: true });
    const config = readJson(root, 'beautifact/config.json');
    for (const key of ['framework', 'mode', 'watch']) expect(at(config, key), key).toBeDefined();
    for (const key of ['types', 'practice', 'theme']) expect(at(config, key), key).toBeUndefined();
  });

  it('004-S07-T9.3 «Yes flag writes without questions»', async () => {
    // Test 004-S07-T9.3 «Yes flag writes without questions»: The outside folder stays empty, and the symlink stays. One `W-init` line names each of the six theme files. The other 11 listed files are written, and the exit code is 0.
    const { parent, root } = makeRoot();
    mkdirSync(parent.path('outside-themes'));
    link(root, 'beautifact/themes', parent.path('outside-themes'));

    const run = await install(root);

    expect(readdirSync(parent.path('outside-themes'))).toEqual([]);
    expect(isSymlink(root, 'beautifact/themes')).toBe(true);
    for (const path of THEME_FILES) {
      expect(
        run.lines.filter((line) => line.startsWith('W-init') && line.includes(path)),
        `W-init lines for ${path}`,
      ).toHaveLength(1);
    }
    const others = LISTED_FILES.filter((path) => !path.startsWith('beautifact/themes/'));
    expect(others).toHaveLength(11);
    expect(others.filter((path) => root.bytes(path) === undefined), 'listed files not written').toEqual([]);
  });

  it('004-S07-T9.4 «Second run re-syncs the legend»', async () => {
    // Test 004-S07-T9.4 «Second run re-syncs the legend»: The legend names `risk` with `A risk.` and `high` with `A high risk.` The map line of both `beautifact` skills has `risk` with `A risk.`, and each `types/risk.md` has `high` with `A high risk.`
    const { root } = makeRoot();
    await install(root);
    root.write('beautifact/themes/default/risk/default.html', '<!--\ndescription: A risk.\n-->\n<article>{{body}}</article>\n');
    root.write('beautifact/themes/default/risk/high.html', '<!--\ndescription: A high risk.\n-->\n<article>{{body}}</article>\n');

    await install(root);
    const legend = await legendText(root);

    const names = (label: string, text: string, name: string, description: string): void => {
      expect(
        linesOf(text).some((line) => namesWord(line, name) && line.includes(description)),
        `${label} names ${name} with «${description}»`,
      ).toBe(true);
    };
    names('legend', legend, 'risk', 'A risk.');
    names('legend', legend, 'high', 'A high risk.');
    for (const path of SKILLS) {
      const lines = mapLines(root.text(path) ?? '', 'risk');
      expect(lines, `map lines of risk in ${path}`).toHaveLength(1);
      expect(lines[0], `map line of risk in ${path}`).toContain('A risk.');
    }
    for (const folder of ['.claude/skills', '.cursor/skills']) {
      const path = modulePath(folder, 'risk.md');
      names(path, written(root, path), 'high', 'A high risk.');
    }
  });

  it('004-S07-T9.5 «Existing theme files are kept»', async () => {
    // Test 004-S07-T9.5 «Existing theme files are kept»: Both files are byte-identical to the edited versions, and no line says `wrote:` for either.
    const { root } = makeRoot();
    await install(root);
    for (const path of [REQ_TEMPLATE, PACKAGE]) expect(root.bytes(path), `${path} after the first install`).toBeDefined();
    root.write(REQ_TEMPLATE, '<!--\r\ndescription: My requirement.\r\n-->\r\n<bf-mine>{{body}}</bf-mine>\r\n');
    root.write(PACKAGE, '{\r\n  "private": true,\r\n  "dependencies": { "left-pad": "1.3.0" }\r\n}\r\n');
    const edited = [REQ_TEMPLATE, PACKAGE].map((path) => [path, root.bytes(path)] as const);

    const run = await install(root);

    for (const [path, bytes] of edited) {
      expect(root.bytes(path), path).toEqual(bytes);
      expect(run.lines.filter((line) => line.startsWith('wrote:') && line.includes(path))).toEqual([]);
    }
  });

  it('004-S07-T9.6 «Existing theme files are kept»', async () => {
    // Test 004-S07-T9.6 «Existing theme files are kept»: All three keep their bytes. The missing shipped files are written, and the exit code is 0.
    const own: Record<string, string> = {
      [REQ_TEMPLATE]: '',
      'beautifact/themes/default/note/default.html': '<aside>{{body}}</aside>\n',
      [PACKAGE]: '{ this is not JSON\n',
    };
    const { root } = makeRoot();
    for (const [path, text] of Object.entries(own)) root.write(path, text);

    await install(root);

    for (const [path, text] of Object.entries(own)) expect(root.text(path), path).toBe(text);
    for (const path of THEME_FILES.filter((file) => file !== REQ_TEMPLATE)) {
      expect(root.bytes(path), path).toEqual(shipped(path));
    }
  });
});
