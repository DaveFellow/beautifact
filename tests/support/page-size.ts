// The page size limit, as the report and the history show it. Test support only.
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect } from 'vitest';

export const PAGE_LIMIT = 50_000_000;

/** The report lines that hold the limit. */
export function limitLines(report: readonly string[]): string[] {
  return report.filter((line) => line.includes('50,000,000 bytes'));
}

/** Asserts the one limit line, an `E-` line that names `source`. */
export function expectLimitLine(report: readonly string[], source: string): void {
  const found = limitLines(report);
  expect(found, `limit line for ${source}; report: ${report.slice(0, 5).join(' | ')}`).toHaveLength(1);
  expect(found[0]?.startsWith('E-'), `${found[0] ?? ''} is an E- line`).toBe(true);
  expect(found[0]).toContain(source);
}

/** The file names in the history of `source`, sorted. Empty when it has none. */
export function historyFiles(root: string, source: string): string[] {
  const folder = join(root, 'beautifact/history', source);
  return existsSync(folder) ? readdirSync(folder).sort() : [];
}
