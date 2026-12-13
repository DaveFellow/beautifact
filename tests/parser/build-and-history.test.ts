import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { hintedMarkdown } from '../support/markdown.js';
import { LOGIN_SOURCE, makeProject, pagePathFor } from '../support/project.js';

const PAGE = pagePathFor('docs/login.md');

describe('Build and history', () => {
  it('T6.1 a build leaves every generated source byte-identical', async () => {
    // Test T6.1 «Source bytes survive a build»: after a build, each source file's bytes equal its bytes from before the build
    await fc.assert(
      fc.asyncProperty(hintedMarkdown(true), async ({ bytes }) => {
        const project = makeProject({ 'docs/login.md': bytes });

        await build({ root: project.root, files: ['docs/login.md'] });

        expect(project.bytes(PAGE), 'page is written').toBeDefined();
        expect(project.bytes('docs/login.md')).toEqual(bytes);
      }),
      { numRuns: 30 },
    );
  }, 60_000);

  it('T6.3 the page mirrors the source path and the build writes only under beautifact/', async () => {
    // Test T6.3 «Mirrored page and unchanged source»: the page is `beautifact/docs/docs/login.html`, and every path the build creates or changes is under `beautifact/`
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE });
    const before = project.snapshot();

    await build({ root: project.root, files: ['docs/login.md'] });

    const after = project.snapshot();
    expect(after.has('beautifact/docs/docs/login.html')).toBe(true);
    const touched = [...new Set([...before.keys(), ...after.keys()])].filter((path) => {
      const old = before.get(path);
      const now = after.get(path);
      return old === undefined || now === undefined || !old.equals(now);
    });
    expect(touched.filter((path) => !path.startsWith('beautifact/'))).toEqual([]);
  });

  it('T6.4 the same source and config build byte-identical pages', async () => {
    // Test T6.4 «Same input same page»: the two pages are byte-identical
    await fc.assert(
      fc.asyncProperty(hintedMarkdown(true), async ({ bytes }) => {
        const project = makeProject({ 'docs/login.md': bytes });

        await build({ root: project.root, files: ['docs/login.md'] });
        const first = project.bytes(PAGE);
        await build({ root: project.root, files: ['docs/login.md'] });
        const second = project.bytes(PAGE);

        expect(first, 'first page is written').toBeDefined();
        expect(second).toEqual(first);
      }),
      { numRuns: 30 },
    );
  }, 60_000);

  it('T6.5 a rebuild saves the previous source and page in history', async () => {
    // Test T6.5 «Rebuild keeps the previous pair»: `beautifact/history/` holds the first source bytes and the first page bytes
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE });
    await build({ root: project.root, files: ['docs/login.md'] });
    const firstSource = project.bytes('docs/login.md');
    const firstPage = project.bytes(PAGE);
    project.write('docs/login.md', LOGIN_SOURCE.replace('15 min', '30 min'));

    await build({ root: project.root, files: ['docs/login.md'] });

    const history = [...project.snapshot('beautifact/history').values()];
    expect(firstPage, 'first page is written').toBeDefined();
    expect(history.some((file) => firstSource !== undefined && file.equals(firstSource))).toBe(true);
    expect(history.some((file) => firstPage !== undefined && file.equals(firstPage))).toBe(true);
  });

  it('T6.7 a hint followed by nothing is reported as dangling', async () => {
    // Test T6.7 «Dangling hint is reported»: the report calls `z5c2` dangling, and the source bytes are unchanged
    const source = `${LOGIN_SOURCE}\n<!-- bf:sec z5c2 -->\n`;
    const project = makeProject({ 'docs/login.md': source });

    const result = await build({ root: project.root, files: ['docs/login.md'] });

    expect(result.report.some((line) => line.includes('z5c2') && /dangling/i.test(line))).toBe(true);
    expect(project.text('docs/login.md')).toBe(source);
  });
});
