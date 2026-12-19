// A read-only look at the other watched files: which ids they own and which ids their tasks cite.
import { parseDocument } from './document.js';
import { readSource, watchedFiles } from './files.js';
import type { Owners } from './ids.js';
import { citedByTasks } from './practice.js';
import type { ActiveTheme } from './theme.js';
import type { Config } from './types.js';

export interface Scan {
  owners: Owners;
  cited: Set<string>;
}

/** Scans every watched file except `exclude`. The first file to own an id keeps it. */
export async function scanWatched(root: string, config: Config, exclude: string, theme?: ActiveTheme): Promise<Scan> {
  const scan: Scan = { owners: new Map(), cited: new Set() };
  for (const file of await watchedFiles(root, config.watch)) {
    if (file === exclude) continue;
    const source = await readSource(root, file);
    if ('line' in source) continue;
    try {
      const doc = theme === undefined ? parseDocument(source.bytes.toString('utf8'), config) : parseDocument(source.bytes.toString('utf8'), config, theme);
      for (const block of doc.blocks) {
        if (block.id !== undefined && !scan.owners.has(block.id)) scan.owners.set(block.id, file);
      }
      for (const id of citedByTasks(doc)) scan.cited.add(id);
    } catch {
      // A file that cannot be parsed owns no ids and cites none.
    }
  }
  return scan;
}
