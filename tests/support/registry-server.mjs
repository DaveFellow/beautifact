// An npm registry on 127.0.0.1 that serves only `parse5` and `entities`, packed from this repository's `node_modules`.
// Every other request, and a package that is not installed, gets a 404. It prints its address, and ends when its input
// closes. Test support only.
// Usage: node tests/support/registry-server.mjs <node_modules folder> <work folder>
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import process from 'node:process';
import { URL } from 'node:url';

const [modules, work] = process.argv.slice(2);

/** The installed folder of each served package. `entities` is the one that `parse5` itself loads. */
const folders = {
  parse5: [join(modules, 'parse5')],
  entities: [join(modules, 'parse5', 'node_modules', 'entities'), join(modules, 'entities')],
};

/** The installed package as a packument and its tarball, or `undefined` when it is not installed. */
function pack(folder) {
  const manifest = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));
  // npm is a .cmd file on Windows, which needs a shell. The paths are folders of this repository and of the test.
  const command = `npm pack "${folder}" --pack-destination "${work}" --cache "${join(work, 'cache')}" --ignore-scripts --offline`;
  execSync(command, { cwd: work, stdio: 'ignore' });
  return { manifest, bytes: readFileSync(join(work, `${manifest.name}-${manifest.version}.tgz`)) };
}

const packages = new Map();
for (const [name, candidates] of Object.entries(folders)) {
  const folder = candidates.find((path) => existsSync(join(path, 'package.json')));
  if (folder !== undefined) packages.set(name, pack(folder));
}

const server = createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url ?? '/', 'http://127.0.0.1').pathname);
  const name = path.split('/')[1] ?? '';
  const found = packages.get(name);
  const { version } = found?.manifest ?? {};
  const tarball = `/${name}/-/${name}-${version}.tgz`;
  if (found !== undefined && path === tarball) {
    response.writeHead(200, { 'content-type': 'application/octet-stream' });
    response.end(found.bytes);
  } else if (found !== undefined && path === `/${name}`) {
    const dist = {
      tarball: `http://127.0.0.1:${server.address().port}${tarball}`,
      integrity: `sha512-${createHash('sha512').update(found.bytes).digest('base64')}`,
      shasum: createHash('sha1').update(found.bytes).digest('hex'),
    };
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(
      JSON.stringify({
        name,
        'dist-tags': { latest: version },
        versions: { [version]: { ...found.manifest, _id: `${name}@${version}`, dist } },
        // An old date, so a minimum release age never hides the version.
        time: { [version]: '2020-01-01T00:00:00.000Z' },
      }),
    );
  } else {
    response.writeHead(404, { 'content-type': 'application/json' });
    response.end('{ "error": "Not found" }');
  }
});

process.stdin.on('end', () => process.exit(0));
process.stdin.resume();
server.listen(0, '127.0.0.1', () => {
  process.stdout.write(`http://127.0.0.1:${server.address().port}/\n`);
});
