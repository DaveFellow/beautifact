import { describe, expect, it } from 'vitest';
import { build, identify } from '../../src/index.js';
import { attr, textOf } from '../support/html.js';
import { runCli } from '../support/outside-root.js';
import { idSource, LOGIN_SOURCE, makeProject, type Project } from '../support/project.js';

const IDS = 'beautifact/ids.json';

interface RegistryEntry {
  title?: unknown;
  file?: unknown;
  status?: unknown;
}

/** The parsed `beautifact/ids.json` entries. */
function registryIds(project: Project): Record<string, RegistryEntry> {
  const parsed = JSON.parse(project.text(IDS) ?? '{}') as { ids?: Record<string, RegistryEntry> };
  return parsed.ids ?? {};
}

/** The id of every hint in `source`, in order, or `undefined` for a hint with no id. */
function hintIds(source: string): (string | undefined)[] {
  return [...source.matchAll(/<!-- bf:\S+(?: (\S+))? -->/g)].map((match) => match[1]);
}

const OTHER_SOURCE = `#### Scenario: Fifth failure
<!-- bf:ac p9w3 -->
- **Given** 4 failed attempts
- **When** the user fails once more
- **Then** login is blocked
`;

describe('Citations and ids, edge cases', () => {
  it('T35.1 only the citation that matches no block in any watched file is unknown', async () => {
    // Test T35.1 «Citation to an unknown id»: exactly one `unknown-id` line, and it names `zz99`. No report line calls `k7m2` or `p9w3` unknown. Exit code 0.
    const source = LOGIN_SOURCE.replace('<!-- bf:steps t2n8 >k7m2 -->', '<!-- bf:steps t2n8 >k7m2 ^p9w3 ~zz99 -->');
    expect(source, 'the t2n8 hint is replaced').toContain('^p9w3 ~zz99');
    const project = makeProject({ 'docs/login.md': source, 'docs/other.md': OTHER_SOURCE });

    const run = await runCli(project, ['build', 'docs/login.md']);

    const unknown = run.lines.filter((line) => /unknown-id/i.test(line));
    expect(unknown, 'unknown-id lines').toHaveLength(1);
    expect(unknown[0]).toContain('zz99');
    const calledUnknown = run.lines.filter((line) => /unknown/i.test(line) && /\b(k7m2|p9w3)\b/.test(line));
    expect(calledUnknown, 'lines calling k7m2 or p9w3 unknown').toEqual([]);
    expect(run.code).toBe(0);
  });

  it('T35.9 identify skips a proposal already used in the file and a repeated proposal', async () => {
    // Test T35.9 «Typed blocks get ids»: the two new ids are `h6c4` and `q1w2`. The three hint ids in the file are all different.
    const project = makeProject({
      'docs/a.md': `### Requirement: Login lockout
<!-- bf:req k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

### Requirement: Session timeout
<!-- bf:req -->
WHEN 30 min pass THE SYSTEM SHALL end the session

### Requirement: Password reset
<!-- bf:req -->
WHEN a reset is asked THE SYSTEM SHALL send a link
`,
    });

    await identify({ root: project.root, files: ['docs/a.md'], newId: idSource(['k7m2', 'h6c4', 'h6c4', 'q1w2']) });

    const ids = hintIds(project.text('docs/a.md') ?? '');
    expect(ids, 'hint ids in the file').toHaveLength(3);
    expect(ids.slice(1).sort(), 'the two new ids').toEqual(['h6c4', 'q1w2']);
    expect(new Set(ids).size, 'distinct hint ids').toBe(3);
  });

  it('T35.10 a retired id still in the source is replaced on the page and stays retired', async () => {
    // Test T35.10 «Duplicate id is replaced only on the page»: the page block for that hint has an id other than `k7m2`. The registry still lists `k7m2` as `removed`.
    const project = makeProject({
      'docs/login.md': `### Requirement: Login lockout
<!-- bf:req k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

### Requirement: Session timeout
<!-- bf:req -->
WHEN 30 min pass THE SYSTEM SHALL end the session
`,
      [IDS]: `${JSON.stringify({ ids: { k7m2: { title: 'Login lockout', file: 'docs/login.md', status: 'removed' } } })}\n`,
    });

    await identify({ root: project.root, files: ['docs/login.md'], newId: idSource([]) });
    await runCli(project, ['build', 'docs/login.md']);

    const block = project.page().blockByHeading('Requirement: Login lockout', 'article');
    expect(attr(block, 'id'), 'page id of the k7m2 hint').toBeTypeOf('string');
    expect(attr(block, 'id')).not.toBe('k7m2');
    expect(registryIds(project).k7m2?.status, 'registry status of k7m2').toBe('removed');
  });

  it('T35.11 the index prints the plain heading text and the first item, and leaves out a removed id', async () => {
    // Test T35.11 «One line per block»: the lines are exactly `k7m2 Requirement: Login lockout` and `t2n8 Write the lock rule`. No line has `p9w3`.
    const project = makeProject({
      'docs/index.md': `### Requirement: Login [lockout](docs/x.md)
<!-- bf:req k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

<!-- bf:steps t2n8 -->
1. Write the lock rule
2. Show the timer
`,
      [IDS]: `${JSON.stringify({ ids: { p9w3: { title: 'Fifth failure', file: 'docs/old.md', status: 'removed' } } })}\n`,
    });
    await runCli(project, ['build', 'docs/index.md']);

    const run = await runCli(project, ['index']);

    expect([...run.lines].sort()).toEqual(['k7m2 Requirement: Login lockout', 't2n8 Write the lock rule']);
    expect(run.lines.filter((line) => line.includes('p9w3')), 'lines with p9w3').toEqual([]);
  });

  it('T35.22 duplicate ids get distinct stable replacements, another file keeps its id, and taken proposals are skipped', async () => {
    // Test T35.22 «Duplicate id is replaced only on the page»: case 1: the first `k7m2` and the first `x8r5` are kept, the three replacements differ from each other and from every other id, the registry lists them `active`, and the second build gives the same ids; case 2: `docs/a.md`'s page does not use `k7m2`, and `docs/b.md` keeps it; case 3: the replacement is `q1w2`
    // Case 1.
    const titles = ['Alpha one', 'Alpha two', 'Alpha three', 'Beta one', 'Beta two'];
    const hinted = ['k7m2', 'k7m2', 'k7m2', 'x8r5', 'x8r5'];
    const many = makeProject({
      'docs/a.md': titles.map((title, n) => `## ${title}\n<!-- bf:sec ${hinted[n] ?? ''} -->\n\n${title} text.\n`).join('\n'),
    });
    await runCli(many, ['build', 'docs/a.md']);
    const pageIds = (): (string | undefined)[] => titles.map((title) => attr(many.page('docs/a.md').blockByHeading(title, 'section'), 'id'));
    const first = pageIds();
    expect(first[0], 'first k7m2').toBe('k7m2');
    expect(first[3], 'first x8r5').toBe('x8r5');
    const replacements = [first[1], first[2], first[4]];
    for (const id of replacements) expect(id, 'replacement id').toBeTypeOf('string');
    expect(new Set(first).size, 'all five page ids differ').toBe(5);
    const registry = registryIds(many);
    for (const id of replacements) expect(registry[id ?? '']?.status, `registry status of ${id}`).toBe('active');
    await runCli(many, ['build', 'docs/a.md']);
    expect(pageIds(), 'ids on the second build').toEqual(first);

    // Case 2.
    const shared = makeProject({
      'docs/b.md': '## Login lockout\n<!-- bf:sec k7m2 -->\n\nOwned by b.\n',
      'docs/a.md': '## Session timeout\n<!-- bf:sec k7m2 -->\n\nAlso hinted k7m2.\n',
    });
    await runCli(shared, ['build', 'docs/b.md']);
    await runCli(shared, ['build', 'docs/a.md']);
    expect(shared.page('docs/a.md').find('k7m2'), 'k7m2 on the docs/a.md page').toBeUndefined();
    await runCli(shared, ['build', 'docs/b.md']);
    expect(textOf(shared.page('docs/b.md').get('k7m2')), 'k7m2 on the docs/b.md page').toContain('Owned by b.');

    // Case 3: the duplicate's replacement skips the registered, the other file's, and the file's own ids.
    const taken = makeProject({
      // `m4q1` comes after the duplicate, so only the file's own ids, not the registry, hold it when the replacement is chosen.
      'docs/a.md': '## Login lockout\n<!-- bf:sec k7m2 -->\n\nLock after 5 tries.\n\n## Session timeout\n<!-- bf:sec k7m2 -->\n\nSessions end.\n\n## Login\n<!-- bf:sec m4q1 -->\n\nUsers sign in.\n',
      'docs/b.md': OTHER_SOURCE,
      [IDS]: `${JSON.stringify({ ids: { x8r5: { title: 'Old timeout', file: 'docs/old.md', status: 'removed' } } })}\n`,
    });
    await build({ root: taken.root, files: ['docs/a.md'], newId: idSource(['x8r5', 'p9w3', 'm4q1', 'q1w2']) });
    const takenPage = taken.page('docs/a.md');
    expect(attr(takenPage.blockByHeading('Session timeout', 'section'), 'id'), 'page id of the duplicate').toBe('q1w2');
    expect(attr(takenPage.blockByHeading('Login', 'section'), 'id'), 'page id of «Login»').toBe('m4q1');
  });

  it('T35.29 several depends and a mention on a block with no id become hooks, not text', async () => {
    // Test T35.29 «Depends and mentions»: `data-depends="k7m2 x8r5"` and `data-mentions="m4q1"`, with no visible sentence.
    const project = makeProject({
      'docs/login.md': `## Login
<!-- bf:sec m4q1 -->

### Requirement: Login lockout
<!-- bf:req k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

### Requirement: Session timeout
<!-- bf:req x8r5 -->
WHEN 30 min pass THE SYSTEM SHALL end the session

<!-- bf:steps ^k7m2 ^x8r5 ~m4q1 -->
1. Add lockout counter
2. Show the timer
`,
    });

    await runCli(project, ['build', 'docs/login.md']);

    const steps = project.page().elements().find((element) => element.tag === 'ol');
    expect(steps, 'the steps list').toBeDefined();
    expect(attr(steps ?? project.page().doc, 'data-depends')).toBe('k7m2 x8r5');
    expect(attr(steps ?? project.page().doc, 'data-mentions')).toBe('m4q1');
    expect(textOf(steps ?? project.page().doc)).toBe('Add lockout counter Show the timer');
  });

  it('T35.30 two top-level blocks with no id get two different routes', async () => {
    // Test T35.30 «Routes ids and references»: each has a non-empty `data-route`, and the two values differ.
    const project = makeProject({ 'docs/login.md': '<!-- bf:sec -->\nFirst part.\n\n<!-- bf:sec -->\nSecond part.\n' });

    await runCli(project, ['build', 'docs/login.md']);

    const page = project.page();
    const routes = ['First part.', 'Second part.'].map((text) => {
      const block = page.elements().find((element) => element.tag === 'section' && textOf(element) === text);
      expect(block, `section holding «${text}»`).toBeDefined();
      return block === undefined ? undefined : attr(block, 'data-route');
    });
    for (const route of routes) expect(route, 'data-route').toMatch(/\S/);
    expect(routes[0]).not.toBe(routes[1]);
  });
});
