// `bf init`: finds the framework and the agents, settles the choices, and writes the config and the install files.
import { lstat, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { Readable } from 'node:stream';
import { DEFAULT_AGENTS, isAgent, isAgentList, parseAgents, suggestedAgent } from './agents.js';
import { CONFIG_PATH, createConfig, readCheckedConfig, readInstallDir, typeEntries } from './config.js';
import { linkedPart } from './files.js';
import {
  agentFiles,
  applyChange,
  configFile,
  dropAgents,
  hookCommands,
  leftoverSkills,
  removeOldModules,
  themeFiles,
  writesHooks,
  type InstallFile,
} from './install-files.js';
import { mapAndModules } from './skills.js';
import { openTheme } from './theme.js';
import type { Agent, CommandOutput, Config, Framework, InitOptions, Mode } from './types.js';

/** The frameworks init looks for, in the order it proposes them. */
const FRAMEWORKS: { id: Framework; folder: string; name: string }[] = [
  { id: 'openspec', folder: 'openspec', name: 'OpenSpec' },
  { id: 'speckit', folder: '.specify', name: 'Spec Kit' },
];

/** Init writes no read block for these agents, so it says how to set one up. */
const BLOCK_HINTS: Partial<Record<Agent, string>> = {
  codex: 'hint: Codex can still read beautifact/. To block it, deny that folder in a Codex permission profile.',
  copilot:
    'hint: GitHub Copilot can still read beautifact/. To block it, add a content exclusion for that folder in the repository settings on GitHub.',
};

const DEFAULT_MODE: Mode = 'auto';
const MODE_QUESTION = `Mode, auto or manual? [${DEFAULT_MODE}] `;
const agentQuestion = (suggested: Agent): string =>
  `Which agent do you use? claude, cursor, codex, gemini, copilot, opencode, or antigravity [${suggested}] `;
const OTHERS_QUESTION = 'Which others do you want? Names separated by commas [none] ';
const NO_ANSWER_LINE = 'init stopped: no usable answer, so nothing is written';
const BAD_AGENTS_LINE = `E-config ${JSON.stringify(CONFIG_PATH)} has an agents value that is not a list of agent names, so nothing is done`;
const MISSING_COPY_LINE =
  'W-hook beautifact is not in a node_modules folder of this project, so the hooks cannot run; install it in the project';
const longDescriptionLine = (path: string): string => `W-init ${JSON.stringify(path)} has a description longer than 300 characters, so it is cut`;

/** The most bytes of piped input that init reads for its answers. */
const MAX_ANSWER_BYTES = 64 * 1024;
/** The longest wait for new piped input. */
const SILENCE_MS = 30_000;
const limitLine = (what: string): string => `E-init ${what}, so nothing is written; answer with --framework, --mode, --agents, or --yes`;
const SILENT_LINE = limitLine(`no answer came for ${SILENCE_MS / 1000} seconds`);
const LARGE_LINE = limitLine(`the answers are larger than ${MAX_ANSWER_BYTES / 1024} KB`);

/** Piped input passed a limit. The message is the error line to print. */
export class AnswerLimitError extends Error {}

/**
 * Takes answers from piped input, one line each, and reads no further than the question asked. A question past the last
 * line has no answer. A person at a terminal has no limit.
 */
export function pipedAnswers(input: (Readable & { isTTY?: boolean }) | undefined): NonNullable<InitOptions['ask']> {
  let pending = Buffer.alloc(0);
  let taken = 0;
  let listening = false;
  let ended = input === undefined;
  let wake = (): void => undefined;

  const listen = (stream: Readable): void => {
    if (listening) return;
    listening = true;
    const stop = (): void => {
      ended = true;
      wake();
    };
    stream.on('data', (chunk: Buffer | string) => {
      pending = Buffer.concat([pending, Buffer.from(chunk)]);
      // Paused between questions, so an open pipe never keeps the command running.
      stream.pause();
      wake();
    });
    stream.once('end', stop);
    stream.once('error', stop);
  };

  const more = (stream: Readable & { isTTY?: boolean }): Promise<void> =>
    new Promise((resolve, reject) => {
      const timer =
        stream.isTTY === true
          ? undefined
          : setTimeout(() => {
              stream.pause();
              reject(new AnswerLimitError(SILENT_LINE));
            }, SILENCE_MS);
      wake = () => {
        clearTimeout(timer);
        resolve();
      };
      listen(stream);
      stream.resume();
    });

  return async () => {
    for (;;) {
      const lineEnd = pending.indexOf('\n');
      const length = lineEnd < 0 ? pending.length : lineEnd + 1;
      if (input?.isTTY !== true && taken + length > MAX_ANSWER_BYTES) throw new AnswerLimitError(LARGE_LINE);
      if (lineEnd >= 0 || ended || input === undefined) {
        if (length === 0) return undefined;
        const line = pending.toString('utf8', 0, length).replace(/\r?\n?$/, '');
        pending = pending.subarray(length);
        taken += length;
        return line;
      }
      await more(input);
    }
  };
}

/** The framework the person confirms among those found, or «none»; undefined without a usable answer. */
async function chooseFramework(options: InitOptions): Promise<Framework | 'none' | undefined> {
  for (const { id, folder, name } of FRAMEWORKS) {
    const found = await stat(join(options.root, folder)).catch(() => undefined);
    if (found === undefined || !found.isDirectory()) continue;
    if (options.yes === true) return id;
    const answer = (await options.ask?.(`Use ${name}? [Y/n] `))?.trim().toLowerCase();
    if (answer === '' || answer === 'y' || answer === 'yes') return id;
    if (answer !== 'n' && answer !== 'no') return undefined;
  }
  return 'none';
}

async function chooseMode(options: InitOptions): Promise<Mode | undefined> {
  if (options.yes === true) return DEFAULT_MODE;
  const answer = (await options.ask?.(MODE_QUESTION))?.trim().toLowerCase();
  if (answer === '') return DEFAULT_MODE;
  return answer === 'auto' || answer === 'manual' ? answer : undefined;
}

/** The agent the person uses, then the others they want; undefined without a usable answer. */
async function chooseAgents(options: InitOptions): Promise<Agent[] | undefined> {
  if (options.yes === true) return [...DEFAULT_AGENTS];
  const suggested = await suggestedAgent(options.root);
  const answer = (await options.ask?.(agentQuestion(suggested)))?.trim().toLowerCase();
  const agent = answer === '' ? suggested : answer;
  if (!isAgent(agent)) return undefined;
  const others = await options.ask?.(OTHERS_QUESTION);
  if (others === undefined) return undefined;
  const parsed = parseAgents(`${agent},${others.toLowerCase()}`);
  return 'unknown' in parsed ? undefined : parsed.agents;
}

interface Settled {
  config: Config;
  themeName: string;
  /** True when the project already holds the config. */
  kept: boolean;
  /** The agents to install for. */
  agents: Agent[];
  /** The agents the config saved before this run, if it saved any. */
  saved: Agent[] | undefined;
}

/**
 * The config the install is made from: the one the project holds, where only `agents` can change, or a new one from the
 * flags and the answers. A symlinked config counts as absent. A string is the one line that says why nothing is written.
 */
async function settleConfig(options: InitOptions): Promise<Settled | string> {
  const linked = (await linkedPart(options.root, CONFIG_PATH)) !== undefined;
  if (!linked && (await lstat(join(options.root, CONFIG_PATH)).catch(() => undefined)) !== undefined) {
    const loaded = await readCheckedConfig(options.root);
    if ('line' in loaded) return loaded.line;
    const saved = loaded.config.agents;
    if (saved !== undefined && !isAgentList(saved)) return BAD_AGENTS_LINE;
    const agents = options.agents ?? saved ?? (await chooseAgents(options));
    if (agents === undefined) return NO_ANSWER_LINE;
    return { config: loaded.config, themeName: loaded.themeName, kept: true, agents, saved };
  }
  const framework = options.framework ?? (await chooseFramework(options));
  if (framework === undefined) return NO_ANSWER_LINE;
  const mode = options.mode ?? (await chooseMode(options));
  if (mode === undefined) return NO_ANSWER_LINE;
  const agents = options.agents ?? (await chooseAgents(options));
  if (agents === undefined) return NO_ANSWER_LINE;
  return { config: createConfig({ framework, mode }), themeName: 'default', kept: false, agents, saved: undefined };
}

/**
 * `bf init`: writes the config, the default theme, and each chosen agent's skills, always-on line, hooks, and read
 * block. Running it again re-syncs the skills and modules, and removes those no longer needed.
 */
export async function init(options: InitOptions): Promise<CommandOutput> {
  const settled = await settleConfig(options);
  if (typeof settled === 'string') return { lines: [settled] };
  const { config, themeName, kept, agents, saved } = settled;
  const lines: string[] = [];
  const framework = FRAMEWORKS.find(({ id }) => id === config.framework);
  if (framework !== undefined) lines.push(`beautifact builds never change ${framework.name} files, so its commands and validation keep working.`, 'bf patch changes one block, only when you run it.');
  const ignored: string[] = [];
  if (options.framework !== undefined && options.framework !== (config.framework ?? 'none')) ignored.push('--framework');
  if (options.mode !== undefined && options.mode !== config.mode) ignored.push('--mode');
  if (kept && ignored.length > 0) {
    // `--agents` does change a kept config, so with it the line names only the flags that are ignored.
    const which =
      options.agents === undefined ? 'the flags change' : `${ignored.join(' and ')} ${ignored.length === 1 ? 'changes' : 'change'}`;
    lines.push(`kept: ${CONFIG_PATH} already holds its own choices, so ${which} nothing`);
  }

  const apply = async (files: InstallFile[]): Promise<void> => {
    for (const file of files) lines.push(...(await applyChange(options.root, file)));
  };
  const configLines = await applyChange(options.root, configFile(config, agents, saved));
  lines.push(...configLines);
  // Any other line says the config was refused or could not be written, so it still lists the saved agents.
  const stored = configLines.every((line) => line === `wrote: ${CONFIG_PATH}`);
  await apply(themeFiles());
  // The theme is read after its files are written, so a first run maps the shipped types.
  const theme = await openTheme(options.root, themeName);
  lines.push(...(theme.cutDescriptions ?? []).map(longDescriptionLine));
  const { map, modules } = mapAndModules(typeEntries(theme));
  const { installDir, warning } = await readInstallDir(options.root);
  if (warning !== undefined) lines.push(warning);
  const commands = await hookCommands(options.root, installDir);
  await apply(agentFiles(map, modules, agents, commands));
  if (!commands.found && writesHooks(agents)) lines.push(MISSING_COPY_LINE);
  // A choice that cannot be saved deletes nothing.
  if (stored) {
    lines.push(...(await removeOldModules(options.root, modules, agents)));
    lines.push(...(await dropAgents(options.root, saved ?? [], agents, commands)));
  }
  if (kept && saved === undefined) lines.push(...(await leftoverSkills(options.root, agents)));
  lines.push(...agents.flatMap((agent) => BLOCK_HINTS[agent] ?? []));
  return { lines };
}
