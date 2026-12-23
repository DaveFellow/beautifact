import { describe, expect, it } from 'vitest';
import { FRESH_INSTALL, linesOf, makeRoot, runBfIn, SKILLS } from '../support/install.js';

const HINT_LINE = 'Hint, on its own line: <!-- bf:type/variation id ^depends ~mentions >builds #slot $name:value -->';
const HEADING_LINE = 'A heading takes a hint only as the first line right under it; that hint types the section with its heading.';

describe('Skill hint shape', () => {
  it('001-S04-T13.4 «Skill carries the three sentence shapes»', async () => {
    // Test 001-S04-T13.4 «Skill carries the three sentence shapes»: `.claude/skills/beautifact/SKILL.md` and `.cursor/skills/beautifact/SKILL.md` each hold the line `Hint, on its own line: <!-- bf:type/variation id ^depends ~mentions >builds #slot $name:value -->` and the line `A heading takes a hint only as the first line right under it; that hint types the section with its heading.`
    const { root } = makeRoot();

    await runBfIn(root, FRESH_INSTALL);

    for (const skill of SKILLS) {
      const lines = linesOf(root.text(skill));
      expect(lines, `${skill} holds the hint line`).toContain(HINT_LINE);
      expect(lines, `${skill} holds the heading line`).toContain(HEADING_LINE);
    }
  });
});
