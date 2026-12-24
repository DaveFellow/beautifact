// Links between blocks and files, the sidebar, and the header.
'use strict';

// ---------- Links between blocks and files ----------

const root = page.dataset.root ?? '.';
const source = document.querySelector('meta[name="bf-source"]')?.content ?? '';
let index = {};
try {
  index = JSON.parse(document.getElementById('bf-index')?.textContent ?? '{}');
} catch {
  // The page works without the index.
}
const files = [...new Set(Object.values(index).filter((entry) => entry.status === 'active').map((entry) => entry.file))].sort();
const pageOf = (file) => `${root}/docs/${file.replace(/\.md$/, '').split('/').map(encodeURIComponent).join('/')}.html`;

const RELATIONS = [['depends', 'Depends on', 'link'], ['mentions', 'Mentions', 'comment'], ['builds', 'Builds', 'hammer']];

function citation(id) {
  const entry = Object.hasOwn(index, id) ? index[id] : undefined;
  if (entry?.status !== 'active') return make('span', {}, make('s', {}, entry?.title ?? id), entry === undefined ? ' (not found)' : ' (removed)');
  return make('a', { href: entry.file === source ? `#${id}` : `${pageOf(entry.file)}#${id}` }, entry.title.replace(/^(Requirement|Scenario): /, ''));
}

function showCitations() {
  for (const block of all('[data-depends], [data-mentions], [data-builds]')) {
    const footer = make('div', { class: 'bf-refs' });
    for (const [key, label, name] of RELATIONS) {
      const ids = block.dataset[key]?.split(' ') ?? [];
      if (ids.length > 0) footer.append(make('span', { class: 'bf-quiet' }, icon(name), ` ${label}`), ...ids.map(citation));
    }
    (block.querySelector(':scope > wa-card, :scope > wa-details, :scope > wa-callout') ?? block).append(footer);
  }
}

/** A link to a Markdown file opens its page when one is built, and the source file otherwise. */
function fixFileLinks() {
  const folder = source.split('/').slice(0, -1);
  for (const link of all('a[href]')) {
    const href = link.getAttribute('href');
    if (/^(#|\/|[a-z][a-z0-9+.-]*:)/i.test(href)) continue;
    const [path, hash] = href.split('#', 2);
    const parts = [...folder];
    for (const part of path.split('/')) {
      if (part === '..') parts.pop();
      else if (part !== '.' && part !== '') parts.push(part);
    }
    const file = parts.join('/');
    link.setAttribute('href', files.includes(file) ? `${pageOf(file)}${hash === undefined ? '' : `#${hash}`}` : `${root}/../${file}`);
  }
}

// ---------- Moving around the page ----------

/** Unfolds everything around the block that the address names, then scrolls to it. */
function revealHash() {
  let id;
  try {
    id = decodeURIComponent(location.hash.slice(1));
  } catch {
    return;
  }
  const target = id === '' ? null : document.getElementById(id);
  if (target === null) return;
  for (let at = target; at !== null; at = at.parentElement) {
    if (at.matches('wa-details')) at.setAttribute('open', '');
    if (at.matches('wa-tab-panel')) at.closest('wa-tab-group').setAttribute('active', at.getAttribute('name'));
  }
  target.querySelector(':scope > wa-details')?.setAttribute('open', '');
  target.closest('wa-accordion-item')?.setAttribute('expanded', '');
  requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
}

/** The element a title's link points to: its block when that has an id, or the title itself. */
function anchorOf(title, used) {
  const block = title.closest('[data-type]');
  if (block !== null && block.id !== '' && block.querySelector(TITLES) === title) return block;
  const words = title.textContent.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'part';
  let id = `at-${words}`;
  for (let n = 2; used.has(id); n += 1) id = `at-${words}-${n}`;
  used.add(id);
  title.id = id;
  return title;
}

function titleText(title) {
  return [...title.childNodes].filter((node) => !(node.nodeType === Node.ELEMENT_NODE && node.matches('.bf-kind, .bf-mark'))).map((node) => node.textContent).join('').trim();
}

function copyButton(id) {
  const button = make('wa-copy-button', { class: 'bf-copy', value: `${location.href.split('#')[0]}#${id}`, 'copy-label': 'Copy link to this block' });
  // Inside a folded title, a click would also fold or unfold the block.
  button.addEventListener('click', (event) => event.stopPropagation());
  return button;
}

/** The last `parts` parts of a file's path, as the side menu shows them. */
const nameOf = (file, parts) => file.replace(/\.md$/, '').split('/').slice(-parts).join(' / ');

/**
 * `specs/auth/spec.md` is shown with its folder, because every spec file has the same name. Files that would still show
 * the same name all show one more folder, until the names differ.
 */
function shortNames(shown) {
  const alike = new Map();
  for (const file of shown) {
    const name = nameOf(file, 2);
    alike.set(name, [...(alike.get(name) ?? []), file]);
  }
  const names = new Map();
  for (const group of alike.values()) {
    const longest = Math.max(...group.map((file) => file.split('/').length));
    let parts = 2;
    while (parts < longest && new Set(group.map((file) => nameOf(file, parts))).size < group.length) parts += 1;
    for (const file of group) names.set(file, nameOf(file, parts));
  }
  return names;
}
const entry = (link) => make('li', {}, link);

function buildNavigation() {
  const nav = document.getElementById('bf-nav');
  const used = new Set();
  const links = new Map();
  for (const title of all(TITLES)) {
    const text = titleText(title);
    const target = anchorOf(title, used);
    if (target !== title) title.append(copyButton(target.id));
    // Scenarios and list items would bury the outline.
    const level = levelOf(title);
    if (level > 3 || text === '') continue;
    const link = make('a', { href: `#${target.id}`, 'data-level': String(level) }, make('span', {}, text));
    const steps = title.parentElement;
    if (steps.matches('.bf-steps[data-progress]')) link.append(make('span', { class: 'bf-quiet' }, steps.dataset.progress));
    links.set(title, link);
  }
  const list = make('ul', { class: 'bf-outline' }, ...[...links.values()].map(entry));

  if (links.size > 12) {
    const filter = make('wa-input', { size: 's', type: 'search', placeholder: 'Filter this page', 'aria-label': 'Filter this page', 'with-clear': true });
    filter.addEventListener('input', () => {
      const wanted = (filter.value ?? '').trim().toLowerCase();
      for (const item of list.children) item.hidden = !item.textContent.toLowerCase().includes(wanted);
    });
    nav.append(filter);
  }
  nav.append(list);
  list.addEventListener('click', () => page.removeAttribute('nav-open'));

  const others = files.filter((file) => file !== source);
  if (others.length > 0) {
    const shown = shortNames(others);
    const names = others.map((file) => entry(make('a', { href: pageOf(file) }, make('span', {}, shown.get(file)))));
    nav.append(make('div', { class: 'bf-files' }, make('strong', {}, 'Other files'), make('ul', { class: 'bf-outline' }, ...names)));
  }
  followScroll(links);
}

function followScroll(links) {
  const visible = new Set();
  const spy = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => (isIntersecting ? visible.add(target) : visible.delete(target)));
    const current = [...links.keys()].find((title) => visible.has(title));
    if (current === undefined) return;
    links.forEach((link) => link.removeAttribute('aria-current'));
    links.get(current).setAttribute('aria-current', 'true');
  }, { rootMargin: '-10% 0px -60% 0px' });
  links.forEach((_, title) => spy.observe(title));
}

function buildHeader() {
  const parts = source.split('/');
  // The zero-width space lets a long path wrap after a slash.
  document.getElementById('bf-path').append(make('span', { class: 'bf-quiet' }, parts.slice(0, -1).map((part) => `${part}/\u200b`).join('')), parts.at(-1));

  const { classList } = document.documentElement;
  document.getElementById('bf-scheme').addEventListener('click', () => {
    const dark = !classList.contains('wa-dark');
    classList.toggle('wa-dark', dark);
    classList.toggle('wa-light', !dark);
    redraw();
    try {
      localStorage.setItem('bf-scheme', dark ? 'dark' : 'light');
    } catch {
      // Storage is blocked, so the choice lasts until the page closes.
    }
  });

  const button = document.getElementById('bf-fold');
  const folds = all('wa-details');
  if (folds.length < 2) return;
  const anyOpen = () => folds.some((fold) => fold.hasAttribute('open'));
  const relabel = () => { button.textContent = anyOpen() ? 'Collapse all' : 'Expand all'; };
  button.addEventListener('click', () => {
    const open = !anyOpen();
    folds.forEach((fold) => fold.toggleAttribute('open', open));
    relabel();
  });
  main.addEventListener('wa-after-show', relabel);
  main.addEventListener('wa-after-hide', relabel);
  relabel();
  button.hidden = false;
}
