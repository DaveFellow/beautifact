// Theme projects with `req` variations, and a reader of pages as a browser reads them. Test support only.
import { parse, type DefaultTreeAdapterTypes } from 'parse5';
import { SPEC, makeThemeProject, manualConfig, names, type ThemeProject } from './themes-fixture.js';

export type PageElement = DefaultTreeAdapterTypes.Element;

/** A project whose `req` variations are `templates`, and whose `docs/spec.md` is `source`. */
export function reqProject(templates: Record<string, string>, source: string): ThemeProject {
  const files = Object.fromEntries(
    Object.entries(templates).map(([variant, template]) => [`beautifact/themes/default/req/${variant}.html`, template]),
  );
  return makeThemeProject(manualConfig('default'), { ...files, [SPEC]: source });
}

/** The `W-` lines that name every token. */
export function warningsNaming(report: readonly string[], ...tokens: string[]): string[] {
  return report.filter((line) => line.startsWith('W-') && tokens.every((token) => names(line, token)));
}

export interface PlacedElement {
  element: PageElement;
  depth: number;
}

/** Every element of the page in tree order, as a browser with scripting on or off reads it. */
export function pageElements(html: string, scriptingEnabled: boolean): PlacedElement[] {
  const found: PlacedElement[] = [];
  const stack: { node: DefaultTreeAdapterTypes.Node; depth: number }[] = [
    { node: parse(html, { scriptingEnabled }), depth: 0 },
  ];
  for (let next = stack.pop(); next !== undefined; next = stack.pop()) {
    const { node, depth } = next;
    if ('tagName' in node) found.push({ element: node, depth });
    const children = 'content' in node ? node.content.childNodes : 'childNodes' in node ? node.childNodes : [];
    for (let i = children.length - 1; i >= 0; i -= 1) {
      const child = children[i];
      if (child !== undefined) stack.push({ node: child, depth: depth + 1 });
    }
  }
  return found;
}

export function attributeName(attribute: PageElement['attrs'][number]): string {
  return attribute.prefix === undefined || attribute.prefix === ''
    ? attribute.name
    : `${attribute.prefix}:${attribute.name}`;
}
