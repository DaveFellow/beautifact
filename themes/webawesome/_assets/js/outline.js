// Heading levels, progress, and trees.
'use strict';

const OWN_TITLE = [
  ':scope > :is(h2, h3, h4)', ':scope > wa-callout > :is(h3, h4)', ':scope > wa-card > .bf-req-head > h3',
  ':scope > .bf-req-head > h3',
  ':scope > wa-details > [role="heading"]', ':scope > wa-details > .bf-req-head > [role="heading"]',
].join(', ');
const ownTitle = (block) => block.querySelector(OWN_TITLE);

/**
 * A template writes one fixed heading level, but the same type can sit at any depth.
 * This sets each level from the nesting. Under an untyped heading, the depth is not known, so the template's level stays.
 */
function setLevels() {
  const levels = new Map();
  for (const block of all('[data-type]')) {
    const title = ownTitle(block);
    if (title === null || isEmpty(title)) continue;
    let parent = block.parentElement.closest('[data-type]');
    while (parent !== null && !levels.has(parent)) parent = parent.parentElement.closest('[data-type]');
    const untyped = all(':scope > :is(h2, h3, h4)').some((heading) => (heading.compareDocumentPosition(block) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0);
    const level = parent !== null ? Math.min(levels.get(parent) + 1, 6) : untyped ? levelOf(title) : 2;
    levels.set(block, level);
    if (title.matches('[role]')) title.setAttribute('aria-level', String(level));
    else if (levelOf(title) !== level) title.replaceWith(make(`h${level}`, {}, ...title.childNodes));
  }
}

/** A subheading runs to the end of its section, so it belongs after the items. These templates write it before them. */
function moveSubsections() {
  for (const block of all('[data-type]')) {
    const looped = [...block.children].some((child) => !child.matches('[data-type]') && (child.matches('[data-item]') || child.querySelector('[data-item]') !== null));
    if (!looped && !block.matches('.bf-decisions, .bf-questions, .bf-steps, .bf-metrics, .bf-tabs, .bf-ac')) continue;
    block.append(...[...block.children].filter((child) => child.matches('[data-type]') && ownTitle(child) !== null));
  }
}

/** «Requirement: Export» shows a small «Requirement» above «Export». */
function splitTitles() {
  for (const title of all(TITLES)) {
    const node = title.firstChild;
    const match = node?.nodeType === Node.TEXT_NODE ? /^(Requirement|Scenario|User Story \d+|Decision|Finding|Test):\s+/.exec(node.data) : null;
    if (match === null) continue;
    node.data = node.data.slice(match[0].length);
    // Every scenario looks like one, so the word would only repeat.
    if (match[1] !== 'Scenario') title.prepend(make('span', { class: 'bf-kind' }, match[1]), ' ');
  }
}

function countScenarios() {
  for (const requirement of all('.bf-req')) {
    const count = all('.bf-ac', requirement).length;
    const marks = requirement.querySelector('.bf-marks');
    if (count > 0) marks?.append(make('span', { class: 'bf-quiet' }, count === 1 ? '1 scenario' : `${count} scenarios`));
  }
}

function showStepper(stepper) {
  const steps = all('wa-step', stepper);
  steps.forEach((step) => step.toggleAttribute('completed', step.dataset.done === 'true'));
  const current = steps.find((step) => step.dataset.done !== 'true') ?? steps.at(-1);
  stepper.setAttribute('active', current.getAttribute('name'));
}

/** Fills each progress bar, and the total in the header. */
function showProgress() {
  const sum = { done: 0, total: 0 };
  for (const block of all('.bf-steps')) {
    const marked = all('[data-done]', block).filter((item) => item.closest('.bf-steps') === block);
    if (marked.length === 0) continue;
    const done = marked.filter((item) => item.dataset.done === 'true').length;
    const total = marked.length;
    block.dataset.progress = `${done}/${total}`;
    const stepper = block.querySelector(':scope > wa-stepper');
    if (stepper !== null) {
      // Phases sum up tasks listed elsewhere, so they stay out of the page total.
      showStepper(stepper);
      continue;
    }
    sum.done += done;
    sum.total += total;
    const progress = block.querySelector(':scope > .bf-progress');
    // Approvals are not tasks, so they stay out of the page total.
    const approvals = block.matches('.bf-signoff');
    if (approvals) {
      sum.done -= done;
      sum.total -= total;
    }
    if (progress === null) continue;
    progress.querySelector('wa-progress-bar').setAttribute('value', String(Math.round((done / total) * 100)));
    progress.querySelector('span').textContent = `${done} of ${total}${approvals ? ' approved' : ''}`;
    progress.toggleAttribute('data-complete', done === total);
    progress.hidden = false;
  }
  if (sum.total === 0) return;
  const header = document.getElementById('bf-total');
  header.append(make('wa-progress-ring', { value: String(Math.round((sum.done / sum.total) * 100)), label: 'Tasks done' }), `${sum.done} of ${sum.total} tasks`);
  header.hidden = false;
}

const CHANGE_WORDS = new Set(['new', 'added', 'changed', 'modified', 'removed', 'deleted']);

function growTrees() {
  const branch = (item, tree) => {
    const list = item.querySelector(':scope > ul, :scope > ol');
    list?.remove();
    const mark = tree.matches('.bf-hierarchy') ? [] : [make('wa-icon', { name: list === null ? 'file' : 'folder', variant: 'regular' })];
    const change = tree.matches('.bf-changes') ? item.querySelector('strong') : null;
    const word = change?.textContent.trim().replace(/:$/, '').toLowerCase();
    if (CHANGE_WORDS.has(word)) change.replaceWith(make('wa-badge', { appearance: 'filled', 'data-tone': word }, word));
    const expanded = list !== null && !tree.matches('.bf-closed');
    const children = list === null ? [] : [...list.children].map((child) => branch(child, tree));
    return make('wa-tree-item', { expanded }, ...mark, make('span', {}, ...item.childNodes), ...children);
  };
  for (const list of all('.bf-tree > ul, .bf-tree > ol')) {
    const tree = list.parentElement;
    list.replaceWith(make('wa-tree', {}, ...[...list.children].map((item) => branch(item, tree))));
  }
}
