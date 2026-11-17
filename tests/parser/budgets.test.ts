import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { makeProject, pagePathFor } from '../support/project.js';

function bigSource(blocks: number): string {
  const parts: string[] = [];
  for (let n = 0; n < blocks; n += 1) {
    const id = `r${n.toString(36).padStart(3, '0')}`;
    parts.push(`### Requirement: Item ${n}
<!-- bf:req.must ${id} -->
WHEN attempt ${n} fails THE SYSTEM SHALL lock for 15 min
`);
  }
  return parts.join('\n');
}

describe('Budgets', () => {
  it('T11.3 a build of 1000 blocks finishes within 500 ms', async () => {
    // Test T11.3 «Mirrored page and unchanged source»: the build finishes within `500 ms`
    const project = makeProject({ 'docs/big.md': bigSource(1000) });

    const start = performance.now();
    await build({ root: project.root, files: ['docs/big.md'] });
    const elapsed = performance.now() - start;

    expect(project.bytes(pagePathFor('docs/big.md')), 'page is written').toBeDefined();
    expect(elapsed).toBeLessThan(500);
  });
});
