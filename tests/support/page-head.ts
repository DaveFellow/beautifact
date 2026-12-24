// The order of the build's head items in the `head` a browser reads. Test support only.
import { expect } from 'vitest';
import { isCharsetMeta, isEventScript, isPolicyMeta, type BrowserElement, type BrowserPage } from './browser-page.js';

/**
 * Asserts the browser head holds the charset, the policy, the event script, and the config asset `asset`, in that order,
 * and that the shell element `target` finds comes after all of them.
 */
export function expectBuildItemsBefore(
  page: BrowserPage,
  asset: string,
  target: (element: BrowserElement) => boolean,
  label: string,
): void {
  const tests: [string, (element: BrowserElement) => boolean][] = [
    ['charset', isCharsetMeta],
    ['policy', isPolicyMeta],
    ['event script', isEventScript],
    ['config asset', (element) => element.attrs.get('src') === asset],
  ];
  let previous = -1;
  for (const [name, test] of tests) {
    const at = page.head.children.findIndex(test);
    expect(at, `${label}: ${name} in the browser head, after the item before it`).toBeGreaterThan(previous);
    previous = at;
  }
  const last = page.all.indexOf(page.head.children[previous] as BrowserElement);
  const found = page.all.findIndex(target);
  expect(found, `${label}: build head items come before the shell element`).toBeGreaterThan(last);
}
