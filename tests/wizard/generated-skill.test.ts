import { describe, expect, it } from 'vitest';
import { CLAUDE_SKILL, CURSOR_SKILL, FRESH_INSTALL, linesOf, makeRoot, runBfIn } from '../support/install.js';
import { mapLines, SHIPPED_TYPES } from '../support/skill-modules.js';

const WATCH_ADD_LINE = 'If you write an approval file that no watch pattern matches, run bf watch add <glob>.';

const PRACTICE_LINES = [
  'Cite every .must requirement from a task: put >id in the task\'s hint.',
  'Write "done when" on every task.',
  'When you remove a requirement, give the reason.',
];

describe('Generated skill', () => {
  it('001-S04-T1.1 «Skill carries the three sentence shapes»', async () => {
    // Test 001-S04-T1.1 «Skill carries the three sentence shapes»: both skill files exist and their bytes are equal; each tells the agent to hint every block and write an id only on a block it cites, and has one map line for each shipped type
    const { root } = makeRoot();
    await runBfIn(root, FRESH_INSTALL);

    const claude = root.bytes(CLAUDE_SKILL);
    const cursor = root.bytes(CURSOR_SKILL);
    expect(claude, `${CLAUDE_SKILL} exists`).toBeDefined();
    expect(cursor, `${CURSOR_SKILL} exists`).toBeDefined();
    expect(cursor, 'the two skill files have equal bytes').toEqual(claude);
    for (const [path, bytes] of [
      [CLAUDE_SKILL, claude],
      [CURSOR_SKILL, cursor],
    ] as const) {
      const skill = bytes?.toString('utf8') ?? '';
      expect(skill, `${path} tells the agent to hint every block`).toMatch(/hint on every block/i);
      expect(skill, `${path} tells the agent to write an id only on a block it cites`).toMatch(/id only on a block you cite/i);
      for (const type of SHIPPED_TYPES) expect(mapLines(skill, type), `map lines of ${type} in ${path}`).toHaveLength(1);
    }
  });

  it('001-S04-T1.2 «Skill carries the three sentence shapes»', async () => {
    // Test 001-S04-T1.2 «Skill carries the three sentence shapes»: `.claude/skills/beautifact/SKILL.md` holds the line `If you write an approval file that no watch pattern matches, run bf watch add <glob>.`, and none of these lines: `Cite every .must requirement from a task: put >id in the task's hint.`, `Write "done when" on every task.`, `When you remove a requirement, give the reason.`
    const { root } = makeRoot();
    await runBfIn(root, FRESH_INSTALL);

    const lines = linesOf(root.text(CLAUDE_SKILL));
    expect(lines, `skill line «${WATCH_ADD_LINE}»`).toContain(WATCH_ADD_LINE);
    for (const line of PRACTICE_LINES) expect(lines, `skill line «${line}»`).not.toContain(line);
  });

  it('001-S04-T1.3 «Skill carries the three sentence shapes»', async () => {
    // Test 001-S04-T1.3 «Skill carries the three sentence shapes»: `.claude/skills/beautifact/SKILL.md` starts with a front matter block (the `---` header a skill loader reads) that holds `name: beautifact` and `description: "Use when you write or edit an SDD artifact in Markdown: a spec, design, plan, or task list."`
    const { root } = makeRoot();
    await runBfIn(root, FRESH_INSTALL);

    const lines = linesOf(root.text(CLAUDE_SKILL));
    expect(lines[0], 'first line opens the front matter').toBe('---');
    const close = lines.indexOf('---', 1);
    expect(close, 'front matter closes').toBeGreaterThan(0);
    const header = lines.slice(1, close);
    expect(header, 'front matter name').toContain('name: beautifact');
    expect(header, 'front matter description').toContain(
      'description: "Use when you write or edit an SDD artifact in Markdown: a spec, design, plan, or task list."',
    );
  });
});
