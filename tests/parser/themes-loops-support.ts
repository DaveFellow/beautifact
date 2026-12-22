// Copies the shipped default theme into a temporary project. Test support only.
import { cpSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { ThemeProject } from './themes-fixture.js';

/** Repository `themes/default/`, the theme beautifact ships. */
export const shippedDefaultThemeDir = fileURLToPath(new URL('../../themes/default/', import.meta.url));

/**
 * Copies `themes/default/` into `beautifact/themes/default/` of `project`.
 * When the shipped folder is not there yet, this does nothing, so the build still runs.
 */
export function seedShippedDefaultTheme(project: ThemeProject): void {
  if (existsSync(shippedDefaultThemeDir)) {
    cpSync(shippedDefaultThemeDir, project.path('beautifact/themes/default'), { recursive: true });
  }
}
