/** An id nobody uses: not registered, not owned elsewhere, not already in this file. */
export function freshId(newId, isTaken) {
    for (let tries = 0; tries < 10_000; tries += 1) {
        const candidate = newId();
        if (!isTaken(candidate))
            return candidate;
    }
    throw new Error('E-ids-exhausted no free id was found after 10,000 tries');
}
/**
 * Sets each block's page id and records ids in the registry. A block keeps its hint id unless that id repeats
 * inside the file, is retired, or is still owned by another file. Returns one fix per replacement.
 */
export function assignIds(doc, file, registry, owners, newId) {
    const fixes = [];
    const kept = new Set();
    const used = new Set();
    const duplicates = new Map();
    const inFile = new Set(doc.blocks.flatMap((block) => (block.id === undefined ? [] : [block.id])));
    const isTaken = (id) => registry.ids.has(id) || owners.has(id) || inFile.has(id);
    for (const block of doc.blocks) {
        const id = block.id;
        if (id === undefined)
            continue;
        const entry = registry.ids.get(id);
        const clash = kept.has(id) || entry?.status === 'removed' || (entry?.status === 'active' && entry.file !== file && owners.get(id) === entry.file);
        if (!clash) {
            kept.add(id);
            block.pageId = id;
            registry.ids.set(id, { title: block.title, file, status: 'active' });
            continue;
        }
        const count = (duplicates.get(id) ?? 0) + 1;
        duplicates.set(id, count);
        const key = `${file}#${id}#${count}`;
        const replacement = registry.replacements.get(key) ?? freshId(newId, isTaken);
        registry.replacements.set(key, replacement);
        used.add(key);
        kept.add(replacement);
        block.pageId = replacement;
        registry.ids.set(replacement, { title: block.title, file, status: 'active' });
        fixes.push({ label: id, from: id, to: replacement });
    }
    for (const [id, entry] of registry.ids) {
        if (entry.file !== file || entry.status !== 'active' || kept.has(id))
            continue;
        const owner = owners.get(id);
        if (owner === undefined)
            entry.status = 'removed';
        else
            entry.file = owner;
    }
    for (const key of registry.replacements.keys()) {
        if (key.startsWith(`${file}#`) && !used.has(key))
            registry.replacements.delete(key);
    }
    return fixes;
}
