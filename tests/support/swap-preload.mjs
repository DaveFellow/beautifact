// Preloaded into a built `bf serve` with `--import`. Just before the first read or open of the file `BF_SWAP_PIPE`,
// it turns that file into a named pipe with no writer, and then writes the file `BF_SWAP_DONE`. Test support only.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath, URL } from 'node:url';

const target = process.env.BF_SWAP_PIPE;
const done = process.env.BF_SWAP_DONE;
const wanted = new Set([resolve(target), fs.realpathSync(target)]);
let swapped = false;

const ENTRY_POINTS = [
  [fs, 'readFileSync'],
  [fs, 'openSync'],
  [fs, 'readFile'],
  [fs, 'open'],
  [fs, 'createReadStream'],
  [fs, 'openAsBlob'],
  [fs.promises, 'readFile'],
  [fs.promises, 'open'],
];

for (const [owner, name] of ENTRY_POINTS) {
  const original = owner[name];
  owner[name] = (...args) => {
    const [first] = args;
    const given = first instanceof URL ? fileURLToPath(first) : first;
    if (!swapped && typeof given === 'string' && wanted.has(resolve(given))) {
      swapped = true;
      fs.unlinkSync(target);
      execFileSync('mkfifo', [target]);
      fs.writeFileSync(done, 'swapped');
    }
    return original.apply(owner, args);
  };
}
syncBuiltinESMExports();
