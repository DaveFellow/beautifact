import { describe, expect, it } from 'vitest';
import { at, countOf, DENY_RULE, FRESH_INSTALL, LINE, linesOf, makeRoot, readJson, runBfIn } from '../support/install.js';

describe('Always-on line and read guard', () => {
  it('001-S04-T2.1 «Line is present and short»', async () => {
    // Test 001-S04-T2.1 «Line is present and short»: `CLAUDE.md` and `AGENTS.md` each hold exactly the line and one newline, nothing else
    const { root } = makeRoot();
    await runBfIn(root, FRESH_INSTALL);

    expect(root.text('CLAUDE.md'), 'CLAUDE.md').toBe(`${LINE}\n`);
    expect(root.text('AGENTS.md'), 'AGENTS.md').toBe(`${LINE}\n`);
  });

  it('001-S04-T2.2 «Read of the tool directory is denied»', async () => {
    // Test 001-S04-T2.2 «Read of the tool directory is denied»: `.claude/settings.json` parses as JSON, and `permissions.deny` holds `Read(./beautyfact/**)` exactly once
    const { root } = makeRoot();
    await runBfIn(root, FRESH_INSTALL);

    const settings = readJson(root, '.claude/settings.json');
    expect(settings, '.claude/settings.json parses').toBeDefined();
    expect(countOf(at(settings, 'permissions', 'deny'), DENY_RULE), `${DENY_RULE} in permissions.deny`).toBe(1);
  });

  it('001-S04-T2.3 «Read of the tool directory is denied»', async () => {
    // Test 001-S04-T2.3 «Read of the tool directory is denied»: `.cursorignore` holds the line `beautyfact/` exactly once
    const { root } = makeRoot();
    await runBfIn(root, FRESH_INSTALL);

    const lines = linesOf(root.text('.cursorignore'));
    expect(lines.filter((line) => line === 'beautyfact/'), 'beautyfact/ lines in .cursorignore').toHaveLength(1);
  });
});
