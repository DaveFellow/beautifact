// Builds the demo site into reports/demo: the Markdown files, the pages bf builds from them, and the viewer.
// Run `npm run demo`, which compiles bf first.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const site = join(root, 'reports', 'demo');
const webAwesome = 'https://cdn.jsdelivr.net/npm/@awesome.me/webawesome@3.16.0/dist-cdn/';

rmSync(site, { recursive: true, force: true });
mkdirSync(join(site, 'beautifact', 'themes'), { recursive: true });
cpSync(join(root, 'demo', 'waitlist'), join(site, 'waitlist'), { recursive: true });
cpSync(join(root, 'themes', 'webawesome'), join(site, 'beautifact', 'themes', 'webawesome'), { recursive: true });
writeFileSync(
  join(site, 'beautifact', 'config.json'),
  JSON.stringify({
    mode: 'manual',
    watch: ['waitlist/*.md'],
    theme: 'webawesome',
    assets: [`${webAwesome}styles/webawesome.css`, `${webAwesome}webawesome.loader.js`],
  }),
);

const build = spawnSync(process.execPath, [join(root, 'dist', 'bin.js'), 'build', '--all'], { cwd: site, encoding: 'utf8' });
const output = `${build.stdout}${build.stderr}`.trim();
if (output) console.log(output);
// bf exits with 0 on a warning, but the demo must build cleanly.
if (build.status !== 0 || /^[EW]-/m.test(output)) {
  console.error('The demo did not build cleanly.');
  process.exit(1);
}

const files = readdirSync(join(site, 'waitlist')).sort();
const sources = files.map((name) => ({
  name,
  markdown: readFileSync(join(site, 'waitlist', name), 'utf8').replaceAll('\r\n', '\n'),
}));
for (const { name } of sources) readFileSync(join(site, 'beautifact', 'docs', 'waitlist', name.replace(/\.md$/, '.html')));

// The sources travel inside the page, so the viewer also works when it is opened from disk.
const data = JSON.stringify(sources).replaceAll('<', '\\u003c');
const viewer = readFileSync(join(root, 'demo', 'index.html'), 'utf8');
if (!viewer.includes('__SOURCES__')) throw new Error('demo/index.html has no __SOURCES__ marker.');
writeFileSync(join(site, 'index.html'), viewer.replace('__SOURCES__', () => data));

rmSync(join(site, 'beautifact', 'history'), { recursive: true, force: true });
console.log(`Built ${files.length} pages. Open ${join(site, 'index.html')}`);
