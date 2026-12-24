import { describe, expect, it } from 'vitest';
import { sideMenu, type Menu } from '../support/side-menu.js';

/** The name the menu shows for each source, by the page its link leads to. */
function names(menu: Menu): Record<string, string> {
  return Object.fromEntries(menu.links.map((link) => [menu.target(link) ?? link.href, link.name]));
}

describe('webawesome: file names in the side menu', { timeout: 30_000 }, () => {
  it('008-S07-T7.1 «Two spec files with the same folder name»', async () => {
    // Test 008-S07-T7.1 «Two spec files with the same folder name»: the menu shows `openspec / specs / auth / spec` and `008-x / specs / auth / spec`, and each `href` leads to its own file's page.
    const menu = await sideMenu(['openspec/specs/auth/spec.md', 'openspec/changes/008-x/specs/auth/spec.md']);

    expect(menu.links).toHaveLength(2);
    expect(names(menu)).toEqual({
      'openspec/specs/auth/spec.md': 'openspec / specs / auth / spec',
      'openspec/changes/008-x/specs/auth/spec.md': '008-x / specs / auth / spec',
    });
  });

  it('008-S07-T7.2 «Different names stay short»', async () => {
    // Test 008-S07-T7.2 «Different names stay short»: the menu shows exactly `backlog / BACKLOG` and `docs / usage`.
    const menu = await sideMenu(['backlog/BACKLOG.md', 'docs/usage.md']);

    expect(menu.links.map((link) => link.name)).toEqual(['backlog / BACKLOG', 'docs / usage']);
  });

  it('008-S07-T7.3 «Two spec files with the same folder name»', async () => {
    // Test 008-S07-T7.3 «Two spec files with the same folder name»: five links with five different names, each the end of its own path; the first is `auth / spec`, the second is `x / auth / spec`, and the last stays `docs / usage`.
    const sources = ['auth/spec.md', 'x/auth/spec.md', 'one/specs/auth/spec.md', 'two/specs/auth/spec.md', 'docs/usage.md'];

    const menu = await sideMenu(sources);

    const shown = names(menu);
    expect(menu.links).toHaveLength(5);
    expect(Object.keys(shown).sort()).toEqual([...sources].sort());
    expect(new Set(Object.values(shown)).size, JSON.stringify(shown)).toBe(5);
    for (const source of sources) {
      const path = source.replace(/\.md$/, '').split('/').join(' / ');
      expect(` / ${path}`.endsWith(` / ${shown[source] ?? ''}`), `${source} is shown as «${shown[source] ?? ''}»`).toBe(true);
    }
    expect(shown['auth/spec.md']).toBe('auth / spec');
    expect(shown['x/auth/spec.md']).toBe('x / auth / spec');
    expect(shown['docs/usage.md']).toBe('docs / usage');
  });
});
