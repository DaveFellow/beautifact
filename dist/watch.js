// `bf watch`: rebuilds watched files written outside the agent hook.
import { watch } from 'node:fs';
import { lstat, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { build } from './build.js';
import { loadConfig } from './config.js';
import { isSkippedFolder, isWatched } from './files.js';
import { errorMessage } from './text.js';
/** Writes to one file less than this apart are one burst; the rebuild starts this long after the last one. */
const BURST_MS = 200;
/**
 * Starts watching the project's watch list. Resolves once the watcher is listening. `report` gets each line a
 * rebuild prints. Each folder is watched on its own; the tool folder and symlinked folders are never entered.
 */
export async function startWatcher(options, report = () => undefined) {
    const { root } = options;
    const folders = new Map();
    const timers = new Map();
    let queue = Promise.resolve();
    let closed = false;
    const rebuild = async (file) => {
        const loaded = await loadConfig(root);
        // In manual mode a page is built only on request.
        if ('line' in loaded || loaded.config.mode !== 'auto' || !isWatched(file, loaded.config.watch))
            return;
        // A file that is gone again, such as an editor's temporary file, is not a write to rebuild.
        if ((await lstat(join(root, file)).catch(() => undefined)) === undefined)
            return;
        (await build({ root, files: [file] })).report.forEach(report);
    };
    const schedule = (file) => {
        clearTimeout(timers.get(file));
        timers.set(file, setTimeout(() => {
            timers.delete(file);
            queue = queue.then(() => rebuild(file)).catch((error) => report(`E-watch ${JSON.stringify(file)} ${errorMessage(error)}`));
        }, BURST_MS));
    };
    const drop = (folder) => {
        for (const [path, watcher] of folders) {
            if (path !== folder && !path.startsWith(`${folder}/`))
                continue;
            watcher.close();
            folders.delete(path);
        }
    };
    // `appeared` is true for a folder created or moved in after the start: the files it already holds are new writes.
    const add = async (folder, appeared) => {
        if (closed || folders.has(folder))
            return;
        try {
            const watcher = watch(join(root, folder), (event, name) => {
                if (name !== null)
                    void changed(folder === '' ? name : `${folder}/${name}`, name, event);
            });
            watcher.on('error', () => drop(folder));
            folders.set(folder, watcher);
        }
        catch (error) {
            report(`E-watch ${JSON.stringify(folder)} ${errorMessage(error)}`);
            return;
        }
        for (const entry of await readdir(join(root, folder), { withFileTypes: true }).catch(() => [])) {
            const path = folder === '' ? entry.name : `${folder}/${entry.name}`;
            if (entry.isDirectory()) {
                if (!isSkippedFolder(entry.name))
                    await add(path, appeared);
            }
            else if (appeared)
                schedule(path);
        }
    };
    const changed = async (path, name, event) => {
        const info = await lstat(join(root, path)).catch(() => undefined);
        if (closed)
            return;
        if (info === undefined)
            drop(path);
        else if (!info.isDirectory())
            schedule(path);
        else if (!isSkippedFolder(name)) {
            // A renamed folder may be a new one under an old name, so it is watched afresh.
            if (event === 'rename')
                drop(path);
            await add(path, true);
        }
    };
    const loaded = await loadConfig(root);
    if ('line' in loaded)
        report(loaded.line);
    await add('', false);
    return {
        close: async () => {
            closed = true;
            for (const watcher of folders.values())
                watcher.close();
            folders.clear();
            for (const timer of timers.values())
                clearTimeout(timer);
            timers.clear();
            await queue;
        },
    };
}
