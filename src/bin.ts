#!/usr/bin/env node
// Entry point of the built `bf` command.
import { text } from 'node:stream/consumers';
import { main } from './cli.js';

process.exitCode = await main(process.argv.slice(2), {
  cwd: process.cwd(),
  stdin: () => text(process.stdin),
  out: (line) => {
    process.stdout.write(`${line}\n`);
  },
  err: (line) => {
    process.stderr.write(`${line}\n`);
  },
});
