// The `bf` command.
import type { Readable } from 'node:stream';
import { AGENTS, parseAgents } from './agents.js';
import { build, diff, exportFeature, identify, index, init, legend, startWatcher, status, watchAdd } from './index.js';
import { AnswerLimitError, pipedAnswers } from './init.js';
import type { CommandOutput, InitOptions } from './types.js';
import { loadConfig } from './config.js';
import { insideRoot, refusedWatchedLine, watchedFiles } from './files.js';
import { guardAnswer } from './guard.js';
import { runHook } from './hook.js';
import { patchBlock } from './patch.js';
import { startServer } from './serve.js';
import { showBlock } from './show.js';
import { cleanLine, errorMessage } from './text.js';

export interface CliIo {
  /** The project folder that holds `beautifact/`. */
  cwd: string;
  out: (line: string) => void;
  err: (line: string) => void;
  /** Writes bytes to the standard output as they are, for `bf show`. Without it, their text goes to `out`. */
  raw?: (bytes: Uint8Array) => void;
  /** Reads the whole standard input. Only `bf hook` and `bf guard` call it, so other commands never wait on it. */
  stdin?: () => Promise<string>;
  /** The standard input as a stream, for the piped answers of `bf init` and the new text of `bf patch`. */
  input?: Readable & { isTTY?: boolean };
  /** Asks a person at a terminal one question. Without it, `bf init` takes its answers from `input`, one per line. */
  ask?: NonNullable<InitOptions['ask']>;
}

const USAGE =
  'usage: bf init [--framework openspec|speckit|none] [--mode auto|manual] [--agents <names>] [--yes] | build [--all | <file…>] | identify <file…> | show <id> | patch <id> | legend | index | status | diff <file> [--from <version>] | export --feature <file> | watch add <glob> | watch | serve [--port <n>] | hook | guard';

type InitFlags = Pick<InitOptions, 'framework' | 'mode' | 'agents' | 'yes'>;

/** The flags of `bf init`, the name `--agents` does not know, or undefined for a word or a value it does not know. */
function initFlags(args: readonly string[]): InitFlags | { unknownAgent: string } | undefined {
  const flags: InitFlags = {};
  for (let at = 0; at < args.length; at += 1) {
    const flag = args[at];
    if (flag === '--yes') {
      flags.yes = true;
      continue;
    }
    at += 1;
    const value = args[at];
    if (flag === '--framework' && (value === 'openspec' || value === 'speckit' || value === 'none')) flags.framework = value;
    else if (flag === '--mode' && (value === 'auto' || value === 'manual')) flags.mode = value;
    else if (flag === '--agents' && value !== undefined && !value.startsWith('--')) {
      const parsed = parseAgents(value);
      if ('unknown' in parsed) return { unknownAgent: parsed.unknown };
      if (parsed.agents.length === 0) return undefined;
      flags.agents = parsed.agents;
    } else return undefined;
  }
  return flags;
}

async function statusLines(root: string): Promise<string[]> {
  const result = await status({ root });
  return [
    ...(result.warnings ?? []),
    ...result.stale.map((page) => `stale: ${page.source} ${page.page}`),
    ...(result.orphans ?? []).map((page) => `orphan: ${page}`),
  ];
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
    if (command === 'hook') {
      await runHook(root, (await io.stdin?.()) ?? '');
      return 0;
    }
    if (command === 'guard') {
      // A failed read counts as empty input, so the answer is always one JSON line.
      const input = await (io.stdin?.() ?? Promise.resolve('')).catch(() => '');
      out(guardAnswer(root, input));
      return 0;
    }
    if (command === 'init') {
      const flags = initFlags(args);
      if (flags === undefined) throw new Error(USAGE);
      if ('unknownAgent' in flags) {
        err(`E-agents ${JSON.stringify(flags.unknownAgent)} is not an agent, so nothing is written; use ${AGENTS.join(', ')}`);
        return 1;
      }
      const piped = pipedAnswers(io.input);
      const ask =
        io.ask ??
        ((question: string) => {
          out(question);
          return piped(question);
        });
      (await init({ root, ...flags, ask })).lines.forEach(out);
      return 0;
    }
    if (command === 'watch' && args.length === 0) {
      // The folder watchers keep the process running until it is stopped.
      await startWatcher({ root }, out);
      out('watching for writes, press Ctrl+C to stop');
      return 0;
    }
    if (command === 'serve') {
      // Only `--port` and its value may follow. A `--port` with no value is an invalid port.
      if (args.length > 0 && (args[0] !== '--port' || args.length > 2)) throw new Error(USAGE);
      // The listening server keeps the process running until it is stopped.
      const started = await startServer(root, args.length === 0 ? undefined : (args[1] ?? ''));
      (started.ok ? out : err)(started.line);
      if (started.warning !== undefined) out(started.warning);
      return started.ok ? 0 : 1;
    }
    if (command === 'show' || command === 'patch') {
      const [id] = args;
      if (id === undefined || args.length > 1) throw new Error(USAGE);
      if (command === 'patch') {
        const patched = await patchBlock(root, id, io.input);
        patched.lines.forEach(out);
        if (patched.error === undefined) return 0;
        err(patched.error);
        return 1;
      }
      const shown = await showBlock(root, id);
      shown.warnings.forEach(out);
      if ('error' in shown) {
        err(shown.error);
        return 1;
      }
      // The block is printed byte for byte, so it is not cleaned as a report line is.
      if (io.raw === undefined) io.out(shown.bytes.toString('utf8'));
      else io.raw(shown.bytes);
      return 0;
    }
    if (command === 'build') {
      let named = files;
      let refused: string[] = [];
      if (args.includes('--all')) {
        const loaded = await loadConfig(root);
        if ('line' in loaded) {
          out(loaded.line);
          return 0;
        }
        const watched = await watchedFiles(root, loaded.config.watch);
        named = watched.filter((file) => insideRoot(root, file) !== undefined);
        refused = watched.filter((file) => insideRoot(root, file) === undefined).map(refusedWatchedLine);
      }
      const result = await build({ root, files: named });
      refused.forEach(out);
      result.report.forEach(result.ok ? out : err);
      return result.ok ? 0 : 1;
    }
    if (command === 'diff') {
      if (files.length > 1) throw new Error(USAGE);
      const result = await diff({ root, file: first, ...(from === undefined ? {} : { from }) });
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
      : command === 'watch' && first === 'add' ? (await watchAdd({ root, pattern: second })).lines
      : undefined;
    if (lines === undefined) throw new Error(USAGE);
    lines.forEach(out);
    return 0;
  } catch (error) {
    const message = errorMessage(error);
    // A usage mistake, or piped input past a limit, exits 1; a command that fails on file content reports one line and exits 0.
    if (message === USAGE || error instanceof AnswerLimitError) {
      err(message);
      return 1;
    }
    out(`E-command ${message}`);
    return 0;
  }
}
