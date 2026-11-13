// Prints one mutant from the Stryker JSON report: its file, line, and replacement.
// Usage: node scripts/show-mutant.mjs <id>
import { readFileSync } from 'node:fs';

const REPORT = 'reports/mutation/mutation.json';
const id = process.argv[2];

if (!id) {
  console.error('Usage: node scripts/show-mutant.mjs <id>');
  process.exit(2);
}

let report;
try {
  report = JSON.parse(readFileSync(REPORT, 'utf8'));
} catch {
  console.error(`Cannot read ${REPORT}. Run "npm run mutation" first.`);
  process.exit(2);
}

for (const [file, entry] of Object.entries(report.files ?? {})) {
  const mutant = (entry.mutants ?? []).find((candidate) => String(candidate.id) === id);
  if (!mutant) continue;

  const { start, end } = mutant.location;
  const lines = String(entry.source ?? '').split('\n');
  const original =
    start.line === end.line
      ? (lines[start.line - 1] ?? '').slice(start.column - 1, end.column - 1)
      : lines.slice(start.line - 1, end.line).join('\n');

  console.log(`Mutant:      ${mutant.id} (${mutant.mutatorName})`);
  console.log(`Status:      ${mutant.status}`);
  console.log(`File:        ${file}`);
  console.log(`Line:        ${start.line}, column ${start.column}`);
  console.log(`Original:    ${original}`);
  console.log(`Replacement: ${mutant.replacement ?? '(not recorded)'}`);
  process.exit(0);
}

console.error(`No mutant with id ${id} in ${REPORT}.`);
process.exit(1);
