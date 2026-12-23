// Runs everything, in order. It loads last.
'use strict';

function start() {
  // ---------- Printing ----------

  let unfolded = [];
  let single = [];
  addEventListener('beforeprint', () => {
    unfolded = all('wa-details:not([open])');
    unfolded.forEach((fold) => fold.setAttribute('open', ''));
    single = all('wa-accordion[mode="single-collapsible"]');
    single.forEach((accordion) => {
      accordion.setAttribute('mode', 'multiple');
      all('wa-accordion-item', accordion).forEach((item) => item.setAttribute('expanded', ''));
    });
  });
  addEventListener('afterprint', () => {
    unfolded.forEach((fold) => fold.removeAttribute('open'));
    single.forEach((accordion) => accordion.setAttribute('mode', 'single-collapsible'));
  });

  // The order matters: marks are read before labels move, and progress is known before the outline shows it.
  readParagraphs();
  readMermaid();
  readScenarios();
  readMarks();
  liftLabels();
  readEmphasis();
  readCode();
  growTrees();
  fillLabels();
  moveSubsections();
  setLevels();
  joinColumns();
  showSequences();
  showSeverities();
  setTones();
  readFacts();
  showKeyIcons();
  showNumbers();
  colorCells();
  countGroups();
  stackPanes();
  setUpWizards();
  splitTitles();
  countScenarios();
  showProgress();
  fixFileLinks();
  showCitations();
  setUpDiagrams();
  buildNavigation();
  buildHeader();

  addEventListener('hashchange', revealHash);
  // Components change the height of the page as they load, so the scroll waits for them.
  const tags = new Set(all('*').map((element) => element.localName).filter((name) => name.startsWith('wa-')));
  Promise.all([redraw(), ...[...tags].map((tag) => customElements.whenDefined(tag))]).then(revealHash);
}

if (page !== null && main !== null) start();
