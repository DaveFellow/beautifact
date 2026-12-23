import { rmSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Project } from '../support/project.js';
import {
  at,
  CLAUDE_HOOK_ENTRY,
  countOf,
  DENY_RULES,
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
import { mapLines, modulePath, written } from '../support/skill-modules.js';

const CONFIG = 'beautifact/config.json';
const KEPT = ['CLAUDE.md', 'AGENTS.md', '.claude/settings.json', '.cursor/hooks.json', '.cursorignore'];

const RISK = 'beautifact/themes/default/risk';

/** Adds the type `risk`, with the variation `high`, to the default theme. */
function addRisk(root: Project): void {
  root.write(`${RISK}/default.html`, '<!--\ndescription: A risk.\n-->\n<aside>{{body}}</aside>\n');
  root.write(`${RISK}/high.html`, '<!--\ndescription: A high risk.\n-->\n<aside class="high">{{body}}</aside>\n');
}

/**
 * Writes `beautifact/config.json` back by hand, with no `types` and no `practice`, in a layout init would not produce:
 * `watch` first, tab indent, no final newline. Any rewrite of an existing config changes these bytes.
 */
function relayConfig(root: Project): void {
  const config = readJson(root, CONFIG);
  expect(isRecord(config), `${CONFIG} parses`).toBe(true);
  if (!isRecord(config)) return;
  const reordered: Record<string, unknown> = { watch: config['watch'] };
  for (const [key, value] of Object.entries(config)) {
    if (!['watch', 'types', 'practice'].includes(key)) reordered[key] = value;
  }
  root.write(CONFIG, JSON.stringify(reordered, null, '\t'));
}

describe('Second install run', () => {
  it('001-S04-T7.1 «Second run re-syncs the legend»', async () => {
    // Test 001-S04-T7.1 «Second run re-syncs the legend»: after `risk/default.html` and `risk/high.html` are added to the theme, the map of both skill files names `risk` and `types/risk.md`, and each `types/risk.md` names `high`
    const { root } = makeRoot();
    await runBfIn(root, FRESH_INSTALL);
    addRisk(root);

    await runBfIn(root, FRESH_INSTALL);

    for (const skill of SKILLS) {
      const lines = mapLines(root.text(skill) ?? '', 'risk');
      expect(lines, `map lines of risk in ${skill}`).toHaveLength(1);
      expect(lines[0], `map line of risk in ${skill}`).toContain('types/risk.md');
    }
    for (const folder of ['.claude/skills', '.cursor/skills']) {
      const path = modulePath(folder, 'risk.md');
      expect(written(root, path), `${path} names high`).toMatch(/\bhigh\b/);
    }
  });

  it('001-S04-T7.2 «Second run re-syncs the legend»', async () => {
    // Test 001-S04-T7.2 «Second run re-syncs the legend»: after `risk` is added, synced, deleted, and synced again, both skill files equal the skill files of a fresh install, byte for byte, and neither names `risk`
    const first = makeRoot().root;
    await runBfIn(first, FRESH_INSTALL);
    addRisk(first);
    await runBfIn(first, FRESH_INSTALL);
    for (const skill of SKILLS) expect(first.text(skill) ?? '', `${skill} names risk before the delete`).toMatch(/\brisk\b/);
    rmSync(first.path(RISK), { recursive: true });

    await runBfIn(first, FRESH_INSTALL);
    const fresh = makeRoot().root;
    await runBfIn(fresh, FRESH_INSTALL);

    for (const skill of SKILLS) {
      const bytes = first.bytes(skill);
      expect(bytes, `${skill} exists after the last run`).toBeDefined();
      expect(bytes, `${skill} equals the fresh install's skill`).toEqual(fresh.bytes(skill));
      expect(bytes?.toString('utf8') ?? '', `${skill} names risk`).not.toMatch(/\brisk\b/);
    }
  });

  it('001-S04-T7.3 «Second run re-syncs the legend»', async () => {
    // Test 001-S04-T7.3 «Second run re-syncs the legend»: `beautifact/config.json`, written back by hand with no `types`, has the same bytes after the second run and the legend command
    const { root } = makeRoot();
    await runBfIn(root, FRESH_INSTALL);
    relayConfig(root);
    const afterEdit = root.bytes(CONFIG);

    await runBfIn(root, FRESH_INSTALL);
    await legendText(root);

    expect(afterEdit?.toString('utf8') ?? '', 'the hand-written config').not.toContain('"types"');
    expect(root.bytes(CONFIG), `${CONFIG} bytes`).toEqual(afterEdit);
  });

  it('001-S04-T7.4 «Second run re-syncs the legend»', async () => {
    // Test 001-S04-T7.4 «Second run re-syncs the legend»: after the second run, `CLAUDE.md` and `AGENTS.md` have the same bytes as after the first, each still holding the line once; `.claude/settings.json` has the same bytes, still holding each of the five deny rules and the Claude Code hook entry once; `.cursor/hooks.json` and `.cursorignore` have the same bytes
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
    for (const rule of DENY_RULES) expect(countOf(at(settings, 'permissions', 'deny'), rule), `${rule} count`).toBe(1);
    expect(countOf(at(settings, 'hooks', 'PostToolUse'), CLAUDE_HOOK_ENTRY), 'hook entry count').toBe(1);
  });
});
