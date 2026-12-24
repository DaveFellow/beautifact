import { describe, expect, it } from 'vitest';
import { expectLeadsTo, pageFile, routeProject } from '../support/serve-route.js';
import { send, startServe } from '../support/serve.js';

describe('bf serve: a taken address, mutation gaps', { timeout: 30_000 }, () => {
  it('008-S07-T4.5 «Taken address is renamed»', async () => {
    // Test 008-S07-T4.5 «Taken address is renamed»: `/docs/x.html.html` leads to `/x.html-2`; `/x.html`, the target of a relative link to page `x`, leads to `/x` with the bytes of page `x`; `/docs/z.html.html` leads to `/z.html`, not renamed; `/x-2024` gives 404 with no `Location`.
    const project = routeProject('/', ['x', 'x.html', 'z.html']);
    const { port } = await startServe(project);

    await expectLeadsTo(port, '/docs/x.html.html', '/x.html-2', project, pageFile('x.html'));
    await expectLeadsTo(port, '/x.html', '/x', project, pageFile('x'));
    await expectLeadsTo(port, '/docs/z.html.html', '/z.html', project, pageFile('z.html'));
    const none = await send(port, { target: '/x-2024' });

    expect({ status: none.status, location: none.headers.location }).toEqual({ status: 404, location: undefined });
  });
});
