// Prints mutants from the Stryker JSON report.
// Usage:
//   node scripts/show-mutant.mjs <id>                    one mutant: its file, line, and replacement
//   node scripts/show-mutant.mjs --survivors [file ...]  one line per surviving or uncovered mutant,
//                                                        only in the files named (all files when none)
import { readFileSync } from 'node:fs';

const REPORT = 'reports/mutation/mutation.json';
const args = process.argv.slice(2);

if (args.length === 0) {
  console.error('Usage: node scripts/show-mutant.mjs <id> | --survivors [file ...]');
  process.exit(2);
}

let report;
try {
  report = JSON.parse(readFileSync(REPORT, 'utf8'));
} catch {
  console.error(`Cannot read ${REPORT}. Run "npm run mutation" first.`);
  process.exit(2);
}

function originalText(entry, mutant) {
  const { start, end } = mutant.location;
  const lines = String(entry.source ?? '').split('\n');
  return start.line === end.line
    ? (lines[start.line - 1] ?? '').slice(start.column - 1, end.column - 1)
    : lines.slice(start.line - 1, end.line).join('\n');
}

function oneLine(text) {
  const flat = String(text).replace(/\s+/g, ' ').trim();
  return flat.length > 80 ? `${flat.slice(0, 77)}...` : flat;
}

if (args[0] === '--survivors') {
  const wanted = args.slice(1).map((file) => file.replaceAll('\\', '/'));
  let shown = 0;
  for (const [file, entry] of Object.entries(report.files ?? {})) {
    const path = file.replaceAll('\\', '/');
    if (wanted.length > 0 && !wanted.some((name) => path === name || path.endsWith(`/${name}`))) continue;
    for (const mutant of entry.mutants ?? []) {
      if (mutant.status !== 'Survived' && mutant.status !== 'NoCoverage') continue;
      const where = `${path}:${mutant.location.start.line}`;
      console.log(
        `${mutant.id} ${mutant.status} ${where} ${mutant.mutatorName}: ` +
          `${oneLine(originalText(entry, mutant))} -> ${oneLine(mutant.replacement ?? '(not recorded)')}`,
      );
      shown += 1;
    }
  }
  console.log(`${shown} surviving or uncovered mutants.`);
  process.exit(0);
}

const id = args[0];
for (const [file, entry] of Object.entries(report.files ?? {})) {
  const mutant = (entry.mutants ?? []).find((candidate) => String(candidate.id) === id);
  if (!mutant) continue;

  const { start } = mutant.location;
  console.log(`Mutant:      ${mutant.id} (${mutant.mutatorName})`);
  console.log(`Status:      ${mutant.status}`);
  console.log(`File:        ${file}`);
  console.log(`Line:        ${start.line}, column ${start.column}`);
  console.log(`Original:    ${originalText(entry, mutant)}`);
  console.log(`Replacement: ${mutant.replacement ?? '(not recorded)'}`);
  process.exit(0);
}

console.error(`No mutant with id ${id} in ${REPORT}.`);
process.exit(1);
