import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { identify } from '../../src/index.js';
import { hintedMarkdown } from '../support/markdown.js';
import { idSource, makeProject } from '../support/project.js';

const IDS = 'beautifact/ids.json';

/** Removes the id written right after the type, variant, and modifiers of a hint line. */
function withoutInsertedId(line: string): string {
  return line.replace(/^(<!-- bf:[^\s|]*) ([^\s|]+)/, '$1');
}

describe('Identify command', () => {
  it('T14.1 typed blocks with no id get two different ids, registered and reported', async () => {
    // Test T14.1 «Typed blocks get ids»: each hint now holds an id, and the two ids differ; `beautifact/ids.json` lists both ids; the output is exactly two lines, `wrote: docs/login.md <id>`, one for each new id
    const project = makeProject({
      'docs/login.md': `### Requirement: Login lockout
<!-- bf:req -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

#### Scenario: Fifth failure
<!-- bf:ac -->
- **Given** 4 failed attempts
- **When** the user fails once more
- **Then** login is blocked
`,
    });

    const output = await identify({ root: project.root, files: ['docs/login.md'] });

    const source = project.text('docs/login.md') ?? '';
    const reqId = /<!-- bf:req (\S+) -->/.exec(source)?.[1];
    const acId = /<!-- bf:ac (\S+) -->/.exec(source)?.[1];
    expect(reqId).toBeTypeOf('string');
    expect(acId).toBeTypeOf('string');
    expect(reqId).not.toBe(acId);
    const registry = project.text(IDS) ?? '';
    expect(registry).toContain(reqId ?? '(no req id)');
    expect(registry).toContain(acId ?? '(no ac id)');
    expect([...output.lines].sort()).toEqual([`wrote: docs/login.md ${reqId}`, `wrote: docs/login.md ${acId}`].sort());
  });

  it('T14.2 identify changes only the hints, byte for byte', async () => {
    // Test T14.2 «Only hints change»: removing each inserted ` <id>` from its hint gives back the original file byte for byte. Fenced lines are unchanged.
    await fc.assert(
      fc.asyncProperty(hintedMarkdown(false), async ({ bytes, hintLines }) => {
        const project = makeProject({ 'docs/login.md': bytes });

        await identify({ root: project.root, files: ['docs/login.md'] });

        const before = bytes.toString('utf8').split('\n');
        const after = (project.bytes('docs/login.md') ?? Buffer.alloc(0)).toString('utf8').split('\n');
        expect(after).toHaveLength(before.length);
        for (const index of hintLines) expect(after[index], `hint line ${index} gains an id`).not.toBe(before[index]);
        const restored = after.map((line, index) => (hintLines.includes(index) ? withoutInsertedId(line) : line));
        expect(Buffer.from(restored.join('\n'), 'utf8')).toEqual(bytes);
      }),
      { numRuns: 30 },
    );
  }, 60_000);

  it('T14.3 a file whose blocks already have ids is left unchanged and nothing is printed', async () => {
    // Test T14.3 «Existing ids are kept»: the source bytes are unchanged, and the command prints nothing
    const source = `## Login
<!-- bf:sec m4q1 -->

### Requirement: Login lockout
<!-- bf:req k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min
`;
    const project = makeProject({ 'docs/login.md': source });

    const output = await identify({ root: project.root, files: ['docs/login.md'] });

    // identify registers every id it reads, so the registry proves the command ran.
    expect(project.text(IDS) ?? '').toContain('m4q1');
    expect(project.text('docs/login.md')).toBe(source);
    expect(output.lines).toEqual([]);
  });

  it('T14.4 the ids an agent wrote for citations are kept', async () => {
    // Test T14.4 «Cited block keeps the agent's id»: the lines `<!-- bf:sec m4q1 -->` and `<!-- bf:req k7m2 ^m4q1 -->` are unchanged; only the `ac` hint gains an id, and the one `wrote:` line names neither `m4q1` nor `k7m2`; `beautifact/ids.json` lists `m4q1`, `k7m2`, and the new id
    const project = makeProject({
      'docs/login.md': `## Login
<!-- bf:sec m4q1 -->

### Requirement: Login lockout
<!-- bf:req k7m2 ^m4q1 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

#### Scenario: Fifth failure
<!-- bf:ac -->
- **Given** 4 failed attempts
- **When** the user fails once more
- **Then** login is blocked
`,
    });

    const output = await identify({ root: project.root, files: ['docs/login.md'] });

    const lines = (project.text('docs/login.md') ?? '').split('\n');
    expect(lines).toContain('<!-- bf:sec m4q1 -->');
    expect(lines).toContain('<!-- bf:req k7m2 ^m4q1 -->');
    const newId = lines.map((line) => /^<!-- bf:ac (\S+) -->$/.exec(line)?.[1]).find((id) => id !== undefined);
    expect(newId).toBeTypeOf('string');
    expect(output.lines).toHaveLength(1);
    expect(output.lines[0]).not.toContain('m4q1');
    expect(output.lines[0]).not.toContain('k7m2');
    const registry = project.text(IDS) ?? '';
    for (const id of ['m4q1', 'k7m2', newId ?? '(no new id)']) expect(registry).toContain(id);
  });

  it('T14.5 the id goes after the type, variant, and modifiers and before events and citations', async () => {
    // Test T14.5 «Typed blocks get ids»: the requirement hint is exactly `<!-- bf:req/card.must h6c4|openModal ^m4q1 -->`. The id sits after the type, variant, and modifiers, and before the event and the citation.
    const project = makeProject({
      'docs/login.md': `## Login
<!-- bf:sec m4q1 -->

### Requirement: Login lockout
<!-- bf:req/card.must|openModal ^m4q1 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min
`,
    });

    await identify({ root: project.root, files: ['docs/login.md'], newId: idSource(['h6c4']) });

    const lines = (project.text('docs/login.md') ?? '').split('\n');
    expect(lines.filter((line) => line.startsWith('<!-- bf:req'))).toEqual(['<!-- bf:req/card.must h6c4|openModal ^m4q1 -->']);
  });
});
