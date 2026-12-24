// A project set to a shipped theme, and what that theme's folders hold. Test support only.
import { cpSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REPO } from './package-repo.js';
import { OPENSPEC_WATCH, type Project } from './project.js';

export type ShippedTheme = 'default' | 'webawesome';

/** Copies the shipped `theme` into the project, and writes a config that names it. */
export function useShippedTheme(root: Project, theme: ShippedTheme): void {
  cpSync(join(REPO, 'themes', theme), root.path(`beautifact/themes/${theme}`), { recursive: true });
  root.writeConfig({ framework: 'openspec', mode: 'auto', watch: OPENSPEC_WATCH, theme });
}

/** The types of a shipped theme: its folders, without those that start with `_`. */
export function shippedTypes(theme: ShippedTheme): string[] {
  return readdirSync(join(REPO, 'themes', theme), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('_'))
    .map((entry) => entry.name)
    .sort();
}

export interface ShippedTemplate {
  type: string;
  variation: string;
  /** The `description` of its metadata comment, or an empty string. */
  description: string;
}

/** Every template of a shipped theme. */
export function shippedTemplates(theme: ShippedTheme): ShippedTemplate[] {
  return shippedTypes(theme).flatMap((type) =>
    readdirSync(join(REPO, 'themes', theme, type))
      .filter((file) => file.endsWith('.html'))
      .sort()
      .map((file) => {
        const text = readFileSync(join(REPO, 'themes', theme, type, file), 'utf8');
        const description = /^description:[ \t]*([^\r\n]*)/m.exec(text)?.[1]?.trim() ?? '';
        return { type, variation: file.slice(0, -'.html'.length), description };
      }),
  );
}
