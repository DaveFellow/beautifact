import { describe, expect, it } from 'vitest';
import type { Project } from '../support/project.js';
import {
  at,
  CLAUDE_HOOK_ENTRY,
  countOf,
  DENY_RULE,
  FRESH_INSTALL,
  isRecord,
  LINE,
  linesOf,
  legendText,
  makeRoot,
  readJson,
  runBfIn,
  SKILLS,
} from '../support/install.js';

const CONFIG = 'beautifact/config.json';
const KEPT = ['CLAUDE.md', 'AGENTS.md', '.claude/settings.json', '.cursor/hooks.json', '.cursorignore'];

/**
 * Edits the types in `beautifact/config.json` by hand and writes it back in a layout init would not produce:
 * `types` first, tab indent, no final newline. Any rewrite of an existing config changes these bytes.
 */
function editTypes(root: Project, edit: (types: Record<string, unknown>) => void): void {
  const config = readJson(root, CONFIG);
  const types = at(config, 'types');
  if (isRecord(config) && isRecord(types)) {
    edit(types);
    const reordered: Record<string, unknown> = { types };
    for (const [key, value] of Object.entries(config)) {
      if (key !== 'types') reordered[key] = value;
    }
    root.write(CONFIG, JSON.stringify(reordered, null, '\t'));
  }
}

describe('Second install run', () => {
  it('001-S04-T7.1 «Second run re-syncs the legend»', async () => {
    // Test 001-S04-T7.1 «Second run re-syncs the legend»: both skill files name `risk` and `high`; both skill files hold the whole step 4 legend output, unchanged
    const { root } = makeRoot();
    await runBfIn(root, FRESH_INSTALL);
    editTypes(root, (types) => {
      types.risk = { tag: 'aside', mods: ['high'] };
    });

    await runBfIn(root, FRESH_INSTALL);
    const legend = await legendText(root);

    for (const skill of SKILLS) {
      const text = root.text(skill) ?? '';
      expect(text, `${skill} names risk`).toMatch(/\brisk\b/);
      expect(text, `${skill} names high`).toMatch(/\bhigh\b/);
      expect(text, `${skill} holds the whole legend`).toContain(legend);
    }
  });

  it('001-S04-T7.2 «Second run re-syncs the legend»', async () => {
    // Test 001-S04-T7.2 «Second run re-syncs the legend»: after step 3, both skill files equal the skill files of step 4, byte for byte; neither names `diagram`
    const first = makeRoot().root;
    await runBfIn(first, FRESH_INSTALL);
    editTypes(first, (types) => {
      delete types.diagram;
    });
    const edited = first.text(CONFIG) ?? '';

    await runBfIn(first, FRESH_INSTALL);
    const fresh = makeRoot().root;
    fresh.write(CONFIG, edited);
    await runBfIn(fresh, FRESH_INSTALL);

    for (const skill of SKILLS) {
      const bytes = first.bytes(skill);
      expect(bytes, `${skill} exists after the second run`).toBeDefined();
      expect(bytes, `${skill} equals the fresh install's skill`).toEqual(fresh.bytes(skill));
      expect(bytes?.toString('utf8') ?? '', `${skill} names diagram`).not.toMatch(/\bdiagram\b/);
    }
  });

  it('001-S04-T7.3 «Second run re-syncs the legend»', async () => {
    // Test 001-S04-T7.3 «Second run re-syncs the legend»: `beautifact/config.json` bytes after step 3 equal its bytes after step 2
    const { root } = makeRoot();
    await runBfIn(root, FRESH_INSTALL);
    editTypes(root, (types) => {
      types.risk = { tag: 'aside', mods: ['high'] };
    });
    const afterEdit = root.bytes(CONFIG);

    await runBfIn(root, FRESH_INSTALL);
    await legendText(root);

    expect(afterEdit?.toString('utf8') ?? '', 'the hand edit holds risk').toContain('"risk"');
    expect(root.bytes(CONFIG), `${CONFIG} bytes`).toEqual(afterEdit);
  });

  it('001-S04-T7.4 «Second run re-syncs the legend»', async () => {
    // Test 001-S04-T7.4 «Second run re-syncs the legend»: after the second run, `CLAUDE.md` and `AGENTS.md` have the same bytes as after the first, each still holding the line once; `.claude/settings.json` has the same bytes, still holding the deny rule and the Claude Code hook entry once each; `.cursor/hooks.json` and `.cursorignore` have the same bytes
    const { root } = makeRoot();
    await runBfIn(root, FRESH_INSTALL);
    const first = new Map(KEPT.map((path) => [path, root.bytes(path)]));

    await runBfIn(root, FRESH_INSTALL);

    for (const path of KEPT) {
      expect(first.get(path), `${path} exists after the first run`).toBeDefined();
      expect(root.bytes(path), `${path} bytes`).toEqual(first.get(path));
    }
    for (const path of ['CLAUDE.md', 'AGENTS.md']) {
      expect(linesOf(root.text(path)).filter((line) => line === LINE), `the line in ${path}`).toHaveLength(1);
    }
    const settings = readJson(root, '.claude/settings.json');
    expect(countOf(at(settings, 'permissions', 'deny'), DENY_RULE), 'deny rule count').toBe(1);
    expect(countOf(at(settings, 'hooks', 'PostToolUse'), CLAUDE_HOOK_ENTRY), 'hook entry count').toBe(1);
  });
});
