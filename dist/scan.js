// A read-only look at the other watched files: which ids they own.
import { parseDocument } from './document.js';
import { readSource, watchedFiles } from './files.js';
/** Scans every watched file except `exclude`. The first file to own an id keeps it. */
export async function scanWatched(root, config, exclude, theme) {
    const scan = { owners: new Map() };
    for (const file of await watchedFiles(root, config.watch)) {
        if (file === exclude)
            continue;
        const source = await readSource(root, file);
        if ('line' in source)
            continue;
        try {
            const doc = parseDocument(source.bytes.toString('utf8'), theme);
            for (const block of doc.blocks) {
                if (block.id !== undefined && !scan.owners.has(block.id))
                    scan.owners.set(block.id, file);
            }
        }
        catch {
            // A file that cannot be parsed owns no ids.
        }
    }
    return scan;
}
