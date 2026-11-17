// The `bf` command.
import { build, diff, exportFeature, identify, index, legend, status, watchAdd } from './index.js';
import type { CommandOutput } from './types.js';
import { loadConfig } from './config.js';
import { watchedFiles } from './files.js';
import { cleanLine } from './text.js';

export interface CliIo {
  /** The project folder that holds `beautyfact/`. */
  cwd: string;
  out: (line: string) => void;
  err: (line: string) => void;
}

const USAGE =
  'usage: bf build [--all | <file…>] | identify <file…> | legend | index | status | diff <file> [<version>] | export --feature <file> | watch add <glob>';

async function statusLines(root: string): Promise<string[]> {
  const result = await status({ root });
  return [...(result.warnings ?? []), ...result.stale.map((page) => `stale: ${page.source} ${page.page}`)];
}

/** Runs `bf <argv…>` and resolves to the process exit code. */
export async function main(argv: readonly string[], io: CliIo): Promise<number> {
  const [command, ...args] = argv;
  const root = io.cwd;
  const out = (line: string): void => io.out(cleanLine(line));
  const err = (line: string): void => io.err(cleanLine(line));
  const fromAt = args.indexOf('--from');
  const from = fromAt < 0 ? undefined : args[fromAt + 1];
  const files = args.filter((arg, at) => !arg.startsWith('--') && !(fromAt >= 0 && at === fromAt + 1));
  const [first = '', second = ''] = files;
  try {
    if (command === 'build') {
      let named = files;
      if (args.includes('--all')) {
        const loaded = await loadConfig(root);
        if ('line' in loaded) {
          out(loaded.line);
          return 0;
        }
        named = await watchedFiles(root, loaded.config.watch);
      }
      const result = await build({ root, files: named });
      result.report.forEach(out);
      return result.ok ? 0 : 1;
    }
    if (command === 'diff') {
      const version = from ?? (second === '' ? undefined : second);
      const result = await diff({ root, file: first, ...(version === undefined ? {} : { from: version }) });
      if (result.ok === false) {
        err(result.error ?? 'E-diff refused');
        return 1;
      }
      if (result.skipped !== undefined) out(result.skipped);
      Object.entries(result.blocks).forEach(([id, kind]) => out(`${id} ${kind}`));
      return 0;
    }
    const refusable: CommandOutput | undefined =
      command === 'identify' ? await identify({ root, files })
      : command === 'export' ? await exportFeature({ root, file: first })
      : undefined;
    if (refusable) {
      refusable.lines.forEach(refusable.ok === false ? err : out);
      return refusable.ok === false ? 1 : 0;
    }
    const lines =
      command === 'legend' ? (await legend({ root })).lines
      : command === 'index' ? (await index({ root })).lines
      : command === 'status' ? await statusLines(root)
      : command === 'watch' ? (await watchAdd({ root, pattern: second })).lines
      : undefined;
    if (lines === undefined) throw new Error(USAGE);
    lines.forEach(out);
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // A usage mistake exits 1; a command that fails on file content reports one line and exits 0.
    if (message === USAGE) {
      err(message);
      return 1;
    }
    out(`E-command ${message}`);
    return 0;
  }
}
