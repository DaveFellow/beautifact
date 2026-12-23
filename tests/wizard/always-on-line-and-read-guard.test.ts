import { describe, expect, it } from 'vitest';
import { at, countOf, DENY_RULES, FRESH_INSTALL, LINE, linesOf, makeRoot, readJson, runBfIn } from '../support/install.js';

describe('Always-on line and read guard', () => {
  it('001-S04-T2.1 «Line is present and short»', async () => {
    // Test 001-S04-T2.1 «Line is present and short»: `CLAUDE.md` and `AGENTS.md` each hold exactly the line and one newline, nothing else
    const { root } = makeRoot();
    await runBfIn(root, FRESH_INSTALL);

    expect(root.text('CLAUDE.md'), 'CLAUDE.md').toBe(`${LINE}\n`);
    expect(root.text('AGENTS.md'), 'AGENTS.md').toBe(`${LINE}\n`);
  });

  it('001-S04-T2.2 «Read of the tool directory is denied»', async () => {
    // Test 001-S04-T2.2 «Read of the tool directory is denied»: `.claude/settings.json` parses as JSON; `permissions.deny` holds each of `Read(./beautifact/*.*)`, `Read(./beautifact/docs/**)`, `Read(./beautifact/history/**)`, `Read(./beautifact/features/**)`, and `Read(./beautifact/node_modules/**)` exactly once, and not `Read(./beautifact/**)`
    const { root } = makeRoot();
    await runBfIn(root, FRESH_INSTALL);

    const settings = readJson(root, '.claude/settings.json');
    expect(settings, '.claude/settings.json parses').toBeDefined();
    for (const rule of DENY_RULES) {
      expect(countOf(at(settings, 'permissions', 'deny'), rule), `${rule} in permissions.deny`).toBe(1);
    }
    expect(countOf(at(settings, 'permissions', 'deny'), 'Read(./beautifact/**)'), 'the old rule').toBe(0);
  });

  it('001-S04-T2.3 «Read of the tool directory is denied»', async () => {
    // Test 001-S04-T2.3 «Read of the tool directory is denied»: `.cursorignore` holds the line `beautifact/*` exactly once and the line `!beautifact/themes/` exactly once
    const { root } = makeRoot();
    await runBfIn(root, FRESH_INSTALL);

    const lines = linesOf(root.text('.cursorignore'));
    expect(lines.filter((line) => line === 'beautifact/*'), 'beautifact/* lines in .cursorignore').toHaveLength(1);
    expect(lines.filter((line) => line === '!beautifact/themes/'), '!beautifact/themes/ lines in .cursorignore').toHaveLength(1);
  });
});
