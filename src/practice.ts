// Practice lint: warnings that never fail a build.
import { ownText, type Doc } from './document.js';
import type { Config } from './types.js';

/** The ids that `steps` blocks cite, with any mark. */
export function citedByTasks(doc: Doc): string[] {
  return doc.blocks.filter((block) => block.type === 'steps').flatMap((block) => block.cites.map((cite) => cite.id));
}

/** One line per failing block, for the rules the config lists. */
export function practiceLines(doc: Doc, config: Config, cited: Set<string>): string[] {
  const lines: string[] = [];
  for (const block of doc.blocks) {
    const label = block.id ?? `"${block.title}"`;
    const text = ownText(block.children);
    if (config.practice.includes('must-task') && block.type === 'req' && block.classes.includes('must')) {
      if (block.id === undefined || !cited.has(block.id)) lines.push(`must-task ${label} must requirement is cited by no task`);
    }
    if (config.practice.includes('task-done-when') && block.type === 'steps' && !/done when/i.test(text)) {
      lines.push(`task-done-when ${label} task does not say when it is done`);
    }
    if (config.practice.includes('removed-reason') && block.type === 'req' && block.removed && !/\breason\b/i.test(text)) {
      lines.push(`removed-reason ${label} removed requirement has no reason`);
    }
  }
  return lines;
}
