import { describe, expect, it } from 'vitest';
import { deletedLines, freshWith, installAgents, rootTree } from '../support/agents.js';
import { makeRoot, runBfIn } from '../support/install.js';

describe('Unknown agent names', () => {
  it('006-S01-T5.1 «Unknown agent name»', async () => {
    // Test 006-S01-T5.1 «Unknown agent name»: No file is created. Exactly one line is printed; it names `foo`. Exit 1.
    for (const agents of ['foo', 'claude,foo']) {
      const { root } = makeRoot();
      const before = rootTree(root);

      const run = await runBfIn(root, freshWith(agents));

      expect(rootTree(root), `--agents ${agents}: files and folders`).toEqual(before);
      expect(run.lines, `--agents ${agents}: printed lines`).toHaveLength(1);
      expect(run.lines[0], `--agents ${agents}: the line`).toContain('foo');
      expect(run.code, `--agents ${agents}: exit code`).toBe(1);
    }
  });

  it('006-S01-T5.2 «Unknown agent name»', async () => {
    // Test 006-S01-T5.2 «Unknown agent name»: Every file keeps its bytes, nothing is deleted, exit 1.
    const { root } = makeRoot();
    await installAgents(root, 'claude,cursor');
    const before = rootTree(root);

    const run = await runBfIn(root, ['init', '--agents', 'claude,foo']);

    expect(rootTree(root), 'files and folders').toEqual(before);
    expect(deletedLines(run), 'deleted: lines').toEqual([]);
    expect(run.code, 'exit code').toBe(1);
  });

  it('006-S01-T5.3 «Unknown agent name»', async () => {
    // Test 006-S01-T5.3 «Unknown agent name»: Nothing is written, output holds the usage line with `--agents`, exit 1.
    const cases: [string, string[]][] = [
      ['no value', ['init', '--agents']],
      ['empty value', ['init', '--agents', '']],
    ];
    for (const [label, argv] of cases) {
      const { root } = makeRoot();
      const before = rootTree(root);

      const run = await runBfIn(root, argv);

      expect(rootTree(root), `${label}: files and folders`).toEqual(before);
      expect(
        run.lines.filter((line) => line.startsWith('usage:') && line.includes('--agents')),
        `${label}: usage lines with --agents`,
      ).toHaveLength(1);
      expect(run.code, `${label}: exit code`).toBe(1);
    }
  });
});
