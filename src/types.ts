// Types shared by the beautifact library and its public surface.
/** A framework with an adapter. «none» is not a framework: the config then has no `framework` key. */
export type Framework = 'openspec' | 'speckit';

export type Mode = 'auto' | 'manual';

export type PracticeRule = 'must-task' | 'task-done-when' | 'removed-reason';

/** A variant event: `on` is the trigger, `call` is the action (it may name a child function, `button.open`). */
export interface EventConfig {
  name: string;
  on: string;
  call: string;
}

/** A child element of a variant. Its functions have no trigger. */
export interface ChildConfig {
  tag: string;
  functions: string[];
}

export interface VariantConfig {
  events?: EventConfig[];
  children?: Record<string, ChildConfig>;
}

export interface TypeConfig {
  tag: string;
  class?: string[];
  mods?: string[];
  variants?: Record<string, VariantConfig>;
  fields?: string[];
}

/** The shape of `beautifact/config.json`. */
export interface Config {
  framework?: Framework;
  mode: Mode;
  practice: PracticeRule[];
  watch: string[];
  types: Record<string, TypeConfig>;
  /** The theme folder name, when `beautifact/config.json` sets `theme`. */
  theme?: string;
  /** Read by `planAssets`, which checks the shape. */
  assets?: unknown;
  trustedSources?: unknown;
}

/** Every path is relative to `root`, the project folder that holds `beautifact/`. */
export interface BuildOptions {
  root: string;
  files: string[];
  /** Proposes a candidate id for a page-only replacement on each call. Defaults to a random source. A taken or retired id is skipped. */
  newId?: () => string;
  /**
   * Test pause point. Awaited right after this build takes `beautifact/.lock.break` to remove a stale lock, before it
   * checks again that the lock is stale. The waiter goes on when the promise resolves.
   */
  onLockBreak?: () => Promise<void>;
  /**
   * Test pause point. Awaited inside the stale check this build runs while it holds `beautifact/.lock.break`, after
   * that check reads the lock and before it checks the lock's process. The check goes on when the promise resolves.
   */
  onStaleCheck?: () => Promise<void>;
}

/**
 * `ok` is the command's success. `report` holds one line per issue, fix, or warning:
 * `fixed: <id> <old>→<new>` for a fix, `E-<code> <id> <message>` for an issue, and the
 * practice rule name (`must-task`, …) on a practice warning.
 */
export interface BuildResult {
  ok: boolean;
  report: string[];
}

/** The lines a command prints, one string per line. */
export interface CommandOutput {
  /** False when the command refuses its input, such as a source path outside the project root. */
  ok?: boolean;
  lines: string[];
}

export interface IdentifyOptions {
  root: string;
  files: string[];
  /** Proposes a candidate id on each call. Defaults to a random source. A taken or retired id is skipped. */
  newId?: () => string;
}

export interface RootOptions {
  root: string;
}

export interface StalePage {
  /** The source path, relative to `root`, such as `docs/login.md`. */
  source: string;
  /** The page path, relative to `root`, such as `beautifact/docs/docs/login.html`. */
  page: string;
}

export interface StatusResult {
  stale: StalePage[];
  /** One line per page that status skipped. */
  warnings?: string[];
  /** Pages whose source file was deleted. */
  orphans?: string[];
}

export type DiffKind = 'added' | 'changed' | 'removed' | 'style-only';

export interface DiffOptions {
  root: string;
  file: string;
  /** A history version. Without it, the version saved before the latest build is compared with the current source. */
  from?: string;
}

/** Block id → its class. An unchanged block is absent. */
export interface DiffResult {
  /** False when the command refuses its input, such as a `from` that is not `v` plus four digits. */
  ok?: boolean;
  /** The error line, when `ok` is false. */
  error?: string;
  /** The warning line, when the source is skipped because it resolves outside the project root. */
  skipped?: string;
  blocks: Record<string, DiffKind>;
}

export interface FileOptions {
  root: string;
  file: string;
}

export interface WatchAddOptions {
  root: string;
  pattern: string;
}

/** The framework, or «none», and the watch list the person confirmed. */
export interface ConfigChoice {
  framework: Framework | 'none';
  mode?: Mode;
  watch?: string[];
}


export interface InitOptions {
  root: string;
  /** The framework of a new config. Without it, init proposes the framework whose folder it finds. */
  framework?: Framework | 'none';
  /** The mode of a new config. */
  mode?: Mode;
  /** Asks nothing: a choice with no flag takes its default. */
  yes?: boolean;
  /** Shows a question and resolves to the answer, or to undefined when there is none. */
  ask?: (question: string) => Promise<string | undefined>;
}

/** A running file watcher. */
export interface Watcher {
  /** Stops watching. Resolves once no rebuild is running. */
  close: () => Promise<void>;
}
