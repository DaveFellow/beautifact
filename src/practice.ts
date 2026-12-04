// Practice lint: warnings that never fail a build.
import { ownText, type Doc } from './document.js';
import type { Block } from './model.js';
import type { Config, PracticeRule } from './types.js';

/** The ids that `steps` blocks cite, with any mark. */
export function citedByTasks(doc: Doc): string[] {
  return doc.blocks.filter((block) => block.type === 'steps').flatMap((block) => block.cites.map((cite) => cite.id));
}

export interface PracticeMiss {
  rule: PracticeRule;
  block: Block;
  message: string;
}

/** One miss per failing block and rule, for the rules the config lists. */
export function practiceMisses(doc: Doc, config: Config, cited: Set<string>): PracticeMiss[] {
  const misses: PracticeMiss[] = [];
  for (const block of doc.blocks) {
    const text = ownText(block.children);
    const miss = (rule: PracticeRule, message: string): void => {
      misses.push({ rule, block, message });
    };
    if (config.practice.includes('must-task') && block.type === 'req' && block.classes.includes('must')) {
      if (block.id === undefined || !cited.has(block.id)) miss('must-task', 'must requirement is cited by no task');
    }
    if (config.practice.includes('task-done-when') && block.type === 'steps' && !/done when/i.test(text)) {
      miss('task-done-when', 'task does not say when it is done');
    }
    if (config.practice.includes('removed-reason') && block.type === 'req' && block.removed && !/\breason\b/i.test(text)) {
      miss('removed-reason', 'removed requirement has no reason');
    }
  }
  return misses;
}

/** The report line of a miss. */
export function practiceLine({ rule, block, message }: PracticeMiss): string {
  return `${rule} ${block.id ?? `"${block.title}"`} ${message}`;
}
