import { describe, expect, it } from 'vitest';
import {
  CLAUDE_THEMES_SKILL,
  CURSOR_SKILL,
  CURSOR_THEMES_SKILL,
  FRESH_INSTALL,
  isPlainFile,
  LISTED_FILES,
  linesNaming,
  makeRoot,
  runBfIn,
} from '../support/install.js';

const IGNORE = '.cursorignore';
const CURSOR_HOOKS_FILE = '.cursor/hooks.json';

describe('Init', () => {
  it('004-S07-T9.7 «Init leaves a target it cannot add to unchanged»', async () => {
    // Test 004-S07-T9.7 «Init leaves a target it cannot add to unchanged»: `.cursorignore` is byte-identical. Exactly one line names it, and it starts with `W-init`. The other 16 listed files are written, and the exit code is 0.
    const { root } = makeRoot();
    const bytes = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('.env\r\n', 'utf16le')]);
    root.write(IGNORE, bytes);

    const run = await runBfIn(root, FRESH_INSTALL);

    expect(root.bytes(IGNORE), `${IGNORE} keeps its bytes`).toEqual(bytes);
    const naming = linesNaming(run, IGNORE);
    expect(naming, `lines naming ${IGNORE}`).toHaveLength(1);
    expect(naming[0]?.startsWith('W-init'), naming[0]).toBe(true);
    const others = LISTED_FILES.filter((path) => path !== IGNORE);
    expect(others).toHaveLength(16);
    expect(others.filter((path) => !isPlainFile(root, path)), 'listed files not written').toEqual([]);
    expect(run.code, 'exit code').toBe(0);
  });

  it('004-S07-T9.8 «Init leaves a target it cannot add to unchanged»', async () => {
    // Test 004-S07-T9.8 «Init leaves a target it cannot add to unchanged»: `.cursor` still holds `keep`. Exactly one `W-init` line names each of `.cursor/hooks.json` and the two `.cursor/skills/*/SKILL.md` files. The other 14 listed files are written, and the exit code is 0.
    const { root } = makeRoot();
    root.write('.cursor', 'keep');
    const blocked: string[] = [CURSOR_HOOKS_FILE, CURSOR_SKILL, CURSOR_THEMES_SKILL];

    const run = await runBfIn(root, FRESH_INSTALL);

    expect(root.text('.cursor')).toBe('keep');
    for (const path of blocked) {
      expect(
        linesNaming(run, path).filter((line) => line.startsWith('W-init')),
        `W-init lines naming ${path}`,
      ).toHaveLength(1);
    }
    const others = LISTED_FILES.filter((path) => !blocked.includes(path));
    expect(others).toContain(CLAUDE_THEMES_SKILL);
    expect(others).toHaveLength(14);
    expect(others.filter((path) => !isPlainFile(root, path)), 'listed files not written').toEqual([]);
    expect(run.code, 'exit code').toBe(0);
  });
});
