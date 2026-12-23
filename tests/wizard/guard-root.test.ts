import { mkdirSync } from 'node:fs';
import { describe, it } from 'vitest';
import { makeRoot, runBfIn } from '../support/install.js';
import { expectAllow, expectDeny, payload, under } from '../support/read-blocks.js';

describe('bf guard started in the project root', () => {
  it('006-S03-T1.13 «A built page is refused»', async () => {
    // Test 006-S03-T1.13 «A built page is refused»: deny for the first, allow for the second.
    const { parent, root } = makeRoot();
    // The folder the payload names exists and is outside the root, so trusting it would allow the built page.
    const other = parent.path('other');
    mkdirSync(other);
    const read = (path: string) => runBfIn(root, ['guard'], payload(other, under(root.root, path)));

    expectDeny(await read('beautifact/docs/a.html'), 'beautifact/docs/a.html');
    expectAllow(await read('beautifact/themes/default/theme.html'), 'beautifact/themes/default/theme.html');
  });
});
