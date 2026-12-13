import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { ancestors, textOf, type HtmlElement } from '../support/html.js';
import { runCli, type CliRun } from '../support/outside-root.js';
import { makeProject, pagePathFor, type Project } from '../support/project.js';

/** Runs `bf build <source>` in a fresh project holding `content` at `source`, and times it. */
async function timedBuild(source: string, content: string): Promise<{ project: Project; run: CliRun; elapsed: number }> {
  const project = makeProject({ [source]: content });
  const start = performance.now();
  const run = await runCli(project, ['build', source]);
  const elapsed = performance.now() - start;
  return { project, run, elapsed };
}

/** The list item with the most `listTag` ancestors, and that count. */
function deepestItem(project: Project, listTag: string): { item: HtmlElement | undefined; depth: number } {
  const items = project
    .page('docs/deep.md')
    .elements()
    .filter((element) => element.tag === 'li');
  let deepest: { item: HtmlElement | undefined; depth: number } = { item: undefined, depth: 0 };
  for (const item of items) {
    const depth = ancestors(item).filter((element) => element.tag === listTag).length;
    if (depth > deepest.depth) deepest = { item, depth };
  }
  return deepest;
}

function plainText(element: HtmlElement | undefined): string {
  return element === undefined ? '' : textOf(element).replace(/\s+/g, ' ').trim();
}

describe('Deep lists and long brackets', () => {
  it('T29.1 a line of 50,000 nested bullet markers builds within 500 ms', async () => {
    // Test T29.1 «Deeply nested list line still builds»: within `500 ms`, `beautifact/docs/docs/deep.html` is written and the command exits with code 0
    const { project, run, elapsed } = await timedBuild('docs/deep.md', `${'- '.repeat(50_000)}x`);

    expect(project.bytes(pagePathFor('docs/deep.md')), 'deep page is written').toBeDefined();
    expect(run.code).toBe(0);
    expect(elapsed).toBeLessThan(500);
  }, 60_000);

  it('T29.2 a line of 33,000 nested ordered markers builds within 500 ms', async () => {
    // Test T29.2 «Deeply nested list line still builds»: within `500 ms`, `beautifact/docs/docs/deep.html` is written and the command exits with code 0
    const { project, run, elapsed } = await timedBuild('docs/deep.md', `${'1. '.repeat(33_000)}x`);

    expect(project.bytes(pagePathFor('docs/deep.md')), 'deep page is written').toBeDefined();
    expect(run.code).toBe(0);
    expect(elapsed).toBeLessThan(500);
  }, 60_000);

  it('T29.3 bullet lists nest 32 levels deep and deeper markers stay text', async () => {
    // Test T29.3 «Deeply nested list line still builds»: the deepest list item on the page sits inside exactly `32` nested `ul` elements; its text is `- - - - - - - - x`: the 8 markers past level 32 stay text
    const { project } = await timedBuild('docs/deep.md', `${'- '.repeat(40)}x`);

    const { item, depth } = deepestItem(project, 'ul');
    expect(depth, 'ul elements around the deepest item').toBe(32);
    expect(plainText(item)).toBe('- - - - - - - - x');
  }, 60_000);

  it('T29.4 ordered lists nest 32 levels deep and deeper markers stay text', async () => {
    // Test T29.4 «Deeply nested list line still builds»: the deepest list item on the page sits inside exactly `32` nested `ol` elements; its text is `1. 1. 1. 1. 1. 1. 1. 1. x`: the 8 markers past level 32 stay text
    const { project } = await timedBuild('docs/deep.md', `${'1. '.repeat(40)}x`);

    const { item, depth } = deepestItem(project, 'ol');
    expect(depth, 'ol elements around the deepest item').toBe(32);
    expect(plainText(item)).toBe('1. 1. 1. 1. 1. 1. 1. 1. x');
  }, 60_000);

  it('T29.5 a paragraph of 50,000 open brackets before one link target builds within 500 ms', async () => {
    // Test T29.5 «Long line builds in time»: the build finishes within `500 ms` and writes `beautifact/docs/docs/long.html`
    const line = `${'['.repeat(50_000)}](${'a'.repeat(49_997)}!)`;
    const { project, elapsed } = await timedBuild('docs/long.md', `${line}\n`);

    expect(project.bytes(pagePathFor('docs/long.md')), 'long page is written').toBeDefined();
    expect(elapsed).toBeLessThan(500);
  }, 60_000);
});
