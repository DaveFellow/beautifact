import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { build, diff, index, legend, status } from '../../src/index.js';
import { LOGIN_SOURCE, makeProject, SHARED_CONFIG } from '../support/project.js';

function namesWord(text: string, word: string): boolean {
  return new RegExp(`(^|[^A-Za-z0-9_-])${word}([^A-Za-z0-9_-]|$)`).test(text);
}

function lockout(hint: string): string {
  return `### Requirement: Login lockout
${hint}
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min
`;
}

describe('Agent and status commands', () => {
  it('T8.1 the legend names every type folder of the theme', async () => {
    // Test T8.1 «Legend lists every configured type»: `bf legend` output names every type folder of the theme the config names
    await fc.assert(
      fc.asyncProperty(
        fc.uniqueArray(
          // Windows keeps device names such as `con` and `nul`, so no folder can take one.
          fc.stringMatching(/^[a-z][a-z0-9]{1,7}$/).filter((name) => !/^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/.test(name)),
          { minLength: 1, maxLength: 8 },
        ),
        async (names) => {
          const types = Object.fromEntries(
            names.map((name) => [`beautifact/themes/docs/${name}/default.html`, '<section>{{body}}</section>\n']),
          );
          const project = makeProject(types, { ...SHARED_CONFIG, theme: 'docs' });

          const output = (await legend({ root: project.root })).lines.join('\n');

          expect(names.filter((name) => !namesWord(output, name))).toEqual([]);
        },
      ),
      { numRuns: 30 },
    );
  }, 60_000);

  it('T8.2 the legend names the shared types and states the hint rule', async () => {
    // Test T8.2 «Legend lists every configured type»: the output names `req`, `ac`, `sec`, `steps`, and `diagram`; it tells the agent to write a type hint on every block, and an id only on a block it cites
    const project = makeProject();

    const output = (await legend({ root: project.root })).lines.join('\n');

    expect(['req', 'ac', 'sec', 'steps', 'diagram'].filter((name) => !namesWord(output, name))).toEqual([]);
    expect(output).toMatch(/type hint on every block/i);
    expect(output).toMatch(/\bid only on a block\b[^\n]*\bcite/i);
  });

  it('T8.3 the index prints one id and title line per block', async () => {
    // Test T8.3 «One line per block»: exactly the lines `m4q1 Login` and `x8r5 Session timeout`
    const project = makeProject({
      'docs/login.md': `## Login
<!-- bf:sec m4q1 -->

Users sign in with email.

## Session timeout
<!-- bf:sec x8r5 -->

Sessions end after 30 min idle.
`,
    });
    await build({ root: project.root, files: ['docs/login.md'] });

    const output = await index({ root: project.root });

    expect(output.lines).toEqual(['m4q1 Login', 'x8r5 Session timeout']);
  });

  it('T8.4 manual mode lists a page as stale after its source is edited', async () => {
    // Test T8.4 «Manual edit is listed stale»: `bf status` lists the page for `docs/login.md` as stale
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, { ...SHARED_CONFIG, mode: 'manual' });
    await build({ root: project.root, files: ['docs/login.md'] });
    project.write('docs/login.md', `${LOGIN_SOURCE}\nA note added by hand.\n`);

    const result = await status({ root: project.root });

    expect(result.stale.map((page) => page.source)).toContain('docs/login.md');
  });

  it('T8.5 manual mode does not list a page whose source is unchanged', async () => {
    // Test T8.5 «Manual edit is listed stale»: `bf status` does not list that page
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, { ...SHARED_CONFIG, mode: 'manual' });
    await build({ root: project.root, files: ['docs/login.md'] });

    const result = await status({ root: project.root });

    project.page();
    expect(result.stale.map((page) => page.source)).not.toContain('docs/login.md');
  });

  it('T8.6 a variation change with the same text is style-only', async () => {
    // Test T8.6 «Style-only change»: `bf diff docs/login.md` classifies `k7m2` as style-only
    const project = makeProject({
      'beautifact/themes/default/req/wide.html': '<article class="card wide">{{#if title}}<h3>{{title}}</h3>{{/if}}{{body}}</article>\n',
      'docs/login.md': lockout('<!-- bf:req k7m2 -->'),
    });
    await build({ root: project.root, files: ['docs/login.md'] });
    project.write('docs/login.md', lockout('<!-- bf:req/wide k7m2 -->'));
    await build({ root: project.root, files: ['docs/login.md'] });

    const changes = await diff({ root: project.root, file: 'docs/login.md' });

    expect(changes.blocks['k7m2']).toBe('style-only');
  });

  it('T8.7 the embedded index lists a removed id from another artifact', async () => {
    // Test T8.7 «Index includes a removed id»: the page for `docs/b.md` embeds a JSON index that lists `k7m2` with file `docs/a.md` and status «removed», and `m4q1` with title «Login», file `docs/a.md`, and status «active»
    const login = `## Login
<!-- bf:sec m4q1 -->

Users sign in with email.
`;
    const project = makeProject({
      'docs/a.md': `${login}
### Requirement: Login lockout
<!-- bf:req k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min
`,
      'docs/b.md': `## Session timeout
<!-- bf:sec x8r5 -->

Sessions end after 30 min idle.
`,
    });
    await build({ root: project.root, files: ['docs/a.md'] });
    project.write('docs/a.md', login);
    await build({ root: project.root, files: ['docs/a.md'] });

    await build({ root: project.root, files: ['docs/b.md'] });

    const entries = project.page('docs/b.md').jsonIndex();
    expect(entries['k7m2']).toMatchObject({ file: 'docs/a.md', status: 'removed' });
    expect(entries['m4q1']).toMatchObject({ title: 'Login', file: 'docs/a.md', status: 'active' });
  });
});
