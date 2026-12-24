#!/usr/bin/env node
// Entry point of the built `bf` command.
import { createInterface } from 'node:readline';
import { text } from 'node:stream/consumers';
import { main } from './cli.js';

/** Asks one question at the terminal. Closing the input, as Ctrl+C or Ctrl+D does, gives no answer. */
function ask(question: string): Promise<string | undefined> {
  return new Promise((resolve) => {
    const terminal = createInterface({ input: process.stdin, output: process.stdout });
    terminal.once('close', () => resolve(undefined));
    terminal.question(question, (answer) => {
      resolve(answer);
      terminal.close();
    });
  });
}

process.exitCode = await main(process.argv.slice(2), {
  cwd: process.cwd(),
  stdin: () => text(process.stdin),
  // A person at a terminal answers line by line; `bf init` reads piped answers from `input`.
  input: process.stdin,
  ...(process.stdin.isTTY ? { ask } : {}),
  out: (line) => {
    process.stdout.write(`${line}\n`);
  },
  err: (line) => {
    process.stderr.write(`${line}\n`);
  },
  raw: (bytes) => {
    process.stdout.write(bytes);
  },
});
// A pipe that stays open would keep the process running after its last answer.
process.stdin.destroy();
