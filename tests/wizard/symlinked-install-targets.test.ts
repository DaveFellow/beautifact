import { lstatSync, mkdirSync, readdirSync, readlinkSync, symlinkSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CLAUDE_THEMES_SKILL, FRESH_INSTALL, isPlainFile, LISTED_FILES, linesNaming, makeRoot, OPENSPEC_PROJECT, runBfIn } from '../support/install.js';

/** The listed files except `skipped`. */
const otherFiles = (...skipped: string[]): string[] => LISTED_FILES.filter((file) => !skipped.includes(file));

describe('Symlinked install targets', () => {
  it('001-S04-T6.1 «Init refuses a symlinked target»', async () => {
    // Test 001-S04-T6.1 «Init refuses a symlinked target»: `CLAUDE.md` is still that symlink, and `docs/notes.md` still holds `# Notes`; exactly one output line names `CLAUDE.md`; the other 16 listed files are written, and the command exits with code 0
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, 'docs/notes.md': '# Notes' });
    symlinkSync('docs/notes.md', root.path('CLAUDE.md'), 'file');

    const run = await runBfIn(root, FRESH_INSTALL);

    expect(lstatSync(root.path('CLAUDE.md')).isSymbolicLink(), 'CLAUDE.md is a symlink').toBe(true);
    expect(readlinkSync(root.path('CLAUDE.md')).split('\\').join('/'), 'CLAUDE.md target').toBe('docs/notes.md');
    expect(root.text('docs/notes.md'), 'docs/notes.md').toBe('# Notes');
    expect(linesNaming(run, 'CLAUDE.md'), 'lines naming CLAUDE.md').toHaveLength(1);
    for (const file of otherFiles('CLAUDE.md')) expect(isPlainFile(root, file), `${file} is written`).toBe(true);
    expect(run.code, 'exit code').toBe(0);
  });

  it('001-S04-T6.2 «Init refuses a symlinked target»', async () => {
    // Test 001-S04-T6.2 «Init refuses a symlinked target»: `<root>/../shared-claude/` still holds only `settings.json`, with `{}`; `.claude` is still a symlink to `<root>/../shared-claude`; exactly one output line names `.claude/settings.json`, exactly one names `.claude/skills/beautifact/SKILL.md`, and exactly one names `.claude/skills/beautifact-themes/SKILL.md`; the other 14 listed files are written, and the command exits with code 0
    const { root, parent } = makeRoot(OPENSPEC_PROJECT, { 'shared-claude/settings.json': '{}' });
    const shared = parent.path('shared-claude');
    symlinkSync(shared, root.path('.claude'), 'dir');

    const run = await runBfIn(root, FRESH_INSTALL);

    expect(readdirSync(shared), '<root>/../shared-claude/ entries').toEqual(['settings.json']);
    expect(parent.text('shared-claude/settings.json'), 'shared settings.json').toBe('{}');
    expect(lstatSync(root.path('.claude')).isSymbolicLink(), '.claude is a symlink').toBe(true);
    expect(readlinkSync(root.path('.claude')), '.claude target').toBe(shared);
    expect(linesNaming(run, '.claude/settings.json'), 'lines naming .claude/settings.json').toHaveLength(1);
    expect(linesNaming(run, '.claude/skills/beautifact/SKILL.md'), 'lines naming .claude/skills/beautifact/SKILL.md').toHaveLength(1);
    expect(linesNaming(run, CLAUDE_THEMES_SKILL), `lines naming ${CLAUDE_THEMES_SKILL}`).toHaveLength(1);
    for (const file of otherFiles('.claude/settings.json', '.claude/skills/beautifact/SKILL.md', CLAUDE_THEMES_SKILL)) {
      expect(isPlainFile(root, file), `${file} is written`).toBe(true);
    }
    expect(run.code, 'exit code').toBe(0);
  });

  it('001-S04-T6.3 «Init refuses a symlinked target»', async () => {
    // Test 001-S04-T6.3 «Init refuses a symlinked target»: `<root>/../missing.md` still does not exist, and `AGENTS.md` is still the dangling symlink; exactly one output line names `AGENTS.md`; the other 16 listed files are written, and the command exits with code 0
    const { root, parent } = makeRoot();
    const missing = parent.path('missing.md');
    symlinkSync(missing, root.path('AGENTS.md'), 'file');

    const run = await runBfIn(root, FRESH_INSTALL);

    expect(lstatSync(missing, { throwIfNoEntry: false }), '<root>/../missing.md').toBeUndefined();
    expect(lstatSync(root.path('AGENTS.md')).isSymbolicLink(), 'AGENTS.md is a symlink').toBe(true);
    expect(readlinkSync(root.path('AGENTS.md')), 'AGENTS.md target').toBe(missing);
    expect(linesNaming(run, 'AGENTS.md'), 'lines naming AGENTS.md').toHaveLength(1);
    for (const file of otherFiles('AGENTS.md')) expect(isPlainFile(root, file), `${file} is written`).toBe(true);
    expect(run.code, 'exit code').toBe(0);
  });

  it('001-S04-T6.4 «Init refuses a symlinked target»', async () => {
    // Test 001-S04-T6.4 «Init refuses a symlinked target»: `<root>/../outside.json` still holds `{}`; `beautifact/config.json` is still a symlink to `<root>/../outside.json`; exactly one output line names `beautifact/config.json`; the other 16 listed files are written, and the command exits with code 0
    const { root, parent } = makeRoot(OPENSPEC_PROJECT, { 'outside.json': '{}' });
    const outside = parent.path('outside.json');
    mkdirSync(root.path('beautifact'));
    symlinkSync(outside, root.path('beautifact/config.json'), 'file');

    const run = await runBfIn(root, FRESH_INSTALL);

    expect(parent.text('outside.json'), '<root>/../outside.json').toBe('{}');
    expect(lstatSync(root.path('beautifact/config.json')).isSymbolicLink(), 'beautifact/config.json is a symlink').toBe(true);
    expect(readlinkSync(root.path('beautifact/config.json')), 'beautifact/config.json target').toBe(outside);
    expect(linesNaming(run, 'beautifact/config.json'), 'lines naming beautifact/config.json').toHaveLength(1);
    for (const file of otherFiles('beautifact/config.json')) expect(isPlainFile(root, file), `${file} is written`).toBe(true);
    expect(run.code, 'exit code').toBe(0);
  });
});
