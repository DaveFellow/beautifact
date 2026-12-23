// The variations that need their values read.
'use strict';

// ---------- Variations that need their values read ----------

const numberIn = (element) => Number.parseFloat(element.textContent.replace(/[^\d.-]+/, '')) || 0;

/** «And» joins the column of the step before it. */
function joinColumns() {
  for (const columns of all('.bf-columns')) {
    for (const clause of [...columns.children]) {
      if (!['and', 'but'].includes(clause.dataset.field) || clause.previousElementSibling === null) continue;
      clause.querySelector('wa-tag').setAttribute('variant', 'neutral');
      clause.previousElementSibling.append(...clause.childNodes);
      clause.remove();
    }
  }
}

function showSequences() {
  for (const label of all('.bf-sequence .bf-label')) {
    const parts = label.textContent.split(/\s*(?:->|→)\s*/);
    if (parts.length !== 2 || label.children.length > 0) continue;
    const chip = (name) => make('wa-tag', { appearance: 'filled-outlined' }, name);
    label.replaceChildren(chip(parts[0]), icon('arrow-right', 'to'), chip(parts[1]));
  }
}

function showNumbers() {
  for (const item of all('.bf-rings > [data-item]')) {
    const label = item.querySelector('.bf-label');
    if (label !== null) item.querySelector('wa-progress-ring').setAttribute('value', String(numberIn(label)));
  }
  for (const chart of all('.bf-bars')) {
    const bars = all(':scope > [data-item]', chart).filter((item) => item.querySelector('.bf-label') !== null);
    const max = Math.max(...bars.map((item) => numberIn(item.querySelector('.bf-label'))));
    for (const item of bars) {
      const bar = item.querySelector('wa-progress-bar');
      bar.setAttribute('value', String(max > 0 ? (numberIn(item.querySelector('.bf-label')) / max) * 100 : 0));
      bar.setAttribute('label', item.querySelector('.bf-body').textContent);
    }
  }
  for (const rating of all('.bf-ratings wa-rating')) rating.setAttribute('value', String(Number.parseFloat(rating.getAttribute('value')) || 0));
}

function showSeverities() {
  for (const label of all('.bf-severity .bf-label')) {
    const word = label.textContent.trim().replace(/:$/, '');
    if (word !== '') label.replaceChildren(make('wa-badge', { appearance: 'filled', 'data-tone': word }, word));
  }
}

const CELLS = { yes: 'yes', '✓': 'yes', '✅': 'yes', no: 'no', '✗': 'no', '❌': 'no', partial: 'partial', '⚠️': 'partial' };

function colorCells() {
  for (const cell of all('.bf-matrix td')) {
    const text = cell.textContent.trim().toLowerCase();
    if (Object.hasOwn(CELLS, text)) cell.dataset.cell = CELLS[text];
  }
}

function countGroups() {
  for (const group of all('.bf-groups > wa-details')) {
    const tasks = all('[data-done]', group);
    if (tasks.length === 0) continue;
    const done = tasks.filter((task) => task.dataset.done === 'true').length;
    group.querySelector('[slot="summary"]').append(' ', make('span', { class: 'bf-quiet' }, `${done}/${tasks.length}`));
  }
}

/** A divider needs room, so a narrow screen shows the two panes one above the other. */
function stackPanes() {
  if (!matchMedia('(max-width: 700px)').matches) return;
  for (const split of all('wa-split-panel')) split.replaceWith(make('div', {}, ...split.childNodes));
}

function moveStep(_event, button) {
  const group = button.closest('wa-tab-group');
  const panels = [...group.querySelectorAll(':scope > wa-tab-panel')];
  const next = panels[panels.indexOf(button.closest('wa-tab-panel')) + Number(button.dataset.step)];
  if (next !== undefined) group.setAttribute('active', next.getAttribute('name'));
}

function setUpWizards() {
  for (const wizard of all('.bf-wizard wa-tab-group')) {
    const panels = [...wizard.querySelectorAll(':scope > wa-tab-panel')];
    panels[0]?.querySelector('[data-step="-1"]').remove();
    panels.at(-1)?.querySelector('[data-step="1"]').remove();
  }
}
