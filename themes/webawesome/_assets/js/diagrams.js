// The full screen view and Mermaid.
'use strict';

// ---------- Diagrams ----------

let dialog;

function zoomDiagram(_event, button) {
  const figure = button.closest('.bf-diagram');
  const drawn = figure.querySelector('svg');
  if (drawn === null) return;
  const drawing = drawn.cloneNode(true);
  // Mermaid caps the width of its drawing, which would stop it from filling the screen.
  drawing.style.removeProperty('max-width');
  const heading = figure.querySelector('figcaption, .bf-fold-title') ?? figure.closest('section')?.querySelector(':scope > :is(h2, h3, h4)');
  const label = heading?.textContent.trim() || 'Diagram';
  const figureStyle = getComputedStyle(figure);
  const { color, fontFamily } = figureStyle;
  const background = figureStyle.getPropertyValue('--wa-color-surface-default');
  const style = `body{margin:0;min-height:100vh;display:grid;place-items:center;color:${color};background:${background};font-family:${fontFamily}}svg{width:95vw;height:auto;max-height:95vh}`;
  // The empty sandbox stops any script inside the drawing.
  const frame = make('wa-zoomable-frame', { sandbox: '', label, srcdoc: `<style>${style}</style>${drawing.outerHTML}` });
  dialog ??= document.body.appendChild(make('wa-dialog', { class: 'bf-viewer', 'light-dismiss': true }));
  dialog.setAttribute('label', label);
  dialog.replaceChildren(frame);
  customElements.whenDefined('wa-dialog').then(() => { dialog.open = true; });
}

function setUpDiagrams() {
  all('.bf-diagram').filter((figure) => figure.querySelector('svg, pre.mermaid') === null).forEach((figure) => figure.querySelector('.bf-zoom')?.remove());
  window.beautifact?.on({ zoomDiagram, moveStep });
}

// ---------- Mermaid ----------

// Loaded only on a page that has a diagram, because the file is large.
const MERMAID_SRC = 'https://cdn.jsdelivr.net/npm/mermaid@13.0.0/dist/mermaid.min.js';
const MERMAID_COLORS = {
  light: {
    background: '#ffffff', primaryColor: '#e3f6fb', primaryBorderColor: '#0a7f97', primaryTextColor: '#1b1d26',
    secondaryColor: '#f1f2f3', tertiaryColor: '#f9f9fa', lineColor: '#545868', textColor: '#1b1d26',
  },
  dark: {
    background: '#101219', primaryColor: '#05303a', primaryBorderColor: '#22a8c4', primaryTextColor: '#f1f2f3',
    secondaryColor: '#1b1d26', tertiaryColor: '#171a22', lineColor: '#a8abb8', textColor: '#f1f2f3',
  },
};
let library;
let drawings = 0;
let queue = Promise.resolve();

/** A `mermaid` fence outside a diagram block arrives as code. A code block keeps showing its source. */
function readMermaid() {
  for (const code of all('pre > code.language-mermaid')) {
    if (code.closest('.bf-code') !== null) continue;
    const button = make('wa-button', { class: 'bf-zoom', size: 's', appearance: 'filled' }, icon('expand', 'Open full screen'));
    button.addEventListener('click', () => zoomDiagram(null, button));
    code.parentElement.replaceWith(make('figure', { class: 'bf-diagram' }, button, make('pre', { class: 'mermaid' }, code.textContent)));
  }
}

function loadMermaid() {
  library ??= new Promise((resolve, reject) => {
    const script = make('script', { src: MERMAID_SRC });
    script.addEventListener('load', () => resolve(window.mermaid));
    script.addEventListener('error', reject);
    document.head.append(script);
  });
  return library;
}

async function drawDiagrams() {
  const blocks = all('pre.mermaid');
  if (blocks.length === 0) return;
  blocks.forEach((block) => { block.dataset.source ??= block.textContent; });
  let mermaid;
  try {
    mermaid = await loadMermaid();
  } catch {
    return; // With no network, the source stays on the page.
  }
  const dark = document.documentElement.classList.contains('wa-dark');
  mermaid.initialize({
    startOnLoad: false,
    // Text from a document must never run, so Mermaid keeps its strict level.
    securityLevel: 'strict',
    suppressErrorRendering: true,
    theme: 'base',
    themeVariables: { ...MERMAID_COLORS[dark ? 'dark' : 'light'], darkMode: dark, fontFamily: getComputedStyle(main).fontFamily, fontSize: '14px' },
  });
  for (const block of blocks) {
    try {
      // `render` measures outside the page, so a diagram inside a folded block or a hidden tab gets its real size.
      const { svg } = await mermaid.render(`bf-mermaid-${(drawings += 1)}`, block.dataset.source);
      block.innerHTML = svg;
      block.dataset.state = 'drawn';
    } catch {
      block.textContent = block.dataset.source;
      block.dataset.state = 'failed';
    }
  }
}

/** One drawing run at a time, so a quick light and dark switch cannot mix two runs. */
const redraw = () => (queue = queue.then(drawDiagrams).catch(() => {}));
