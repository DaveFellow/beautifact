// Builds the `bf` command from `src/` with the TypeScript compiler, and runs it as a process. Test support only.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const SRC_DIR = fileURLToPath(new URL('../../../src/', import.meta.url));
const THEMES_DIR = fileURLToPath(new URL('../../../themes/', import.meta.url));

export interface BuiltCommand {
  /** The emitted entry point, `bin.js`. */
  bin: string;
  dispose: () => void;
}

export interface CommandRun {
  status: number | null;
  stdout: string;
  stderr: string;
}

/**
 * Lays a temporary folder out as the package is: `src/` emitted as JavaScript into `dist/`, and the shipped `themes/`
 * beside it. Returns the built entry point.
 */
export function buildBfCommand(): BuiltCommand {
  const packageDir = mkdtempSync(join(tmpdir(), 'bf-command-'));
  const outDir = join(packageDir, 'dist');
  cpSync(THEMES_DIR, join(packageDir, 'themes'), { recursive: true });
  const program = ts.createProgram([join(SRC_DIR, 'bin.ts')], {
    target: ts.ScriptTarget.ES2023,
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    types: ['node'],
    skipLibCheck: true,
    strict: true,
    rootDir: SRC_DIR,
    outDir,
  });
  program.emit();
  writeFileSync(join(packageDir, 'package.json'), '{ "type": "module" }\n');
  return {
    bin: join(outDir, 'bin.js'),
    dispose: () => {
      rmSync(packageDir, { recursive: true, force: true });
    },
  };
}

/** Runs `bf <args…>` in `cwd` with the built command. */
export function runBf(command: BuiltCommand, cwd: string, args: string[]): CommandRun {
  const run = spawnSync(process.execPath, [command.bin, ...args], { cwd, encoding: 'utf8', timeout: 30_000 });
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}
