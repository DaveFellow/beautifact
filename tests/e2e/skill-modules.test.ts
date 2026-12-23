import { rmSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { exists, freshWith } from '../support/agents.js';
import { linesOf, makeRoot } from '../support/install.js';
import {
  addDiagramTheme,
  addRiskTheme,
  CLAUDE_FOLDER,
  FLOW_DESCRIPTION,
  LAYERS_DESCRIPTION,
  mainSkill,
  mapLines,
  modulePath,
  SHARED_FOLDER,
  variationLines,
  written,
} from '../support/skill-modules.js';
import { buildBfCommand, type BuiltCommand } from './support/bf-command.js';
import { runBfWithInput } from './support/bf-processes.js';

describe('Skill modules, built', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('006-S02-T5.1 «One module per type with variations»', () => {
    // Test 006-S02-T5.1 «One module per type with variations»: Exit 0. `.agents/skills/beautifact/types/diagram.md` lists `flow` and `layers`, the `SKILL.md` map line names it, and no `types/code.md` exists.
    const { root } = makeRoot();
    addDiagramTheme(root);

    const run = runBfWithInput(command, root.root, freshWith('codex'), '');

    expect(run.status, 'exit code').toBe(0);
    expect(variationLines(written(root, modulePath(SHARED_FOLDER, 'diagram.md'))), 'variation lines').toEqual([
      `- flow: ${FLOW_DESCRIPTION}`,
      `- layers: ${LAYERS_DESCRIPTION}`,
    ]);
    const map = mapLines(written(root, mainSkill(SHARED_FOLDER)), 'diagram');
    expect(map, 'diagram map lines').toHaveLength(1);
    expect(map[0], 'diagram map line').toContain('types/diagram.md');
    expect(exists(root, modulePath(SHARED_FOLDER, 'code.md')), 'types/code.md exists').toBe(false);
  }, 60_000);

  it('006-S02-T5.2 «An old module is removed»', () => {
    // Test 006-S02-T5.2 «An old module is removed»: Exit 0. stdout holds `deleted: .claude/skills/beautifact/types/risk.md`, that file is gone, and your `types/notes.md` keeps its bytes.
    const { root } = makeRoot();
    addRiskTheme(root);
    const install = runBfWithInput(command, root.root, freshWith('claude'), '');
    expect(install.status, 'install exit code').toBe(0);
    const risk = modulePath(CLAUDE_FOLDER, 'risk.md');
    written(root, risk);
    const notes = modulePath(CLAUDE_FOLDER, 'notes.md');
    root.write(notes, 'My notes.\n');
    rmSync(root.path('beautifact/themes/default/risk'), { recursive: true });

    const run = runBfWithInput(command, root.root, ['init'], '');

    expect(run.status, 'exit code').toBe(0);
    expect(linesOf(run.stdout), 'stdout lines').toContain('deleted: .claude/skills/beautifact/types/risk.md');
    expect(exists(root, risk), `${risk} exists`).toBe(false);
    expect(root.text(notes), notes).toBe('My notes.\n');
  }, 60_000);
});
