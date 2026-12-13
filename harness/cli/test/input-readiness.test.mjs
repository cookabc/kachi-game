import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadPackage, openBrowser, serve } from '../lib/runtime.mjs';
import { input } from '../lib/suites.mjs';

test('input waits for `phaser` controls and rejects a missing legal control', async (t) => {
  const pkg = loadPackage(fileURLToPath(new URL('../../kits/engine-templates/scene/', import.meta.url)));
  const server = await serve(pkg.root);
  t.after(server.close);
  const chromium = await openBrowser();
  t.after(() => chromium.close());

  const browserWith = (setup) => ({
    async newContext(options) {
      const context = await chromium.newContext(options);
      await setup(context);
      return context;
    },
  });
  // Phaser now paints before agent injection. Delay the controls after Start
  // so the input probe still has to wait for clickable targets on its own.
  const delayed = browserWith((context) => context.addInitScript(() => {
    document.addEventListener('click', (event) => {
      if (!event.target.closest('[data-ga-ui="start"]')) return;
      const hotspots = document.getElementById('hotspots');
      hotspots.inert = true;
      setTimeout(() => { hotspots.inert = false; }, 1200);
    }, true);
  }));
  const healthy = await input({ pkg, browser: delayed, base: server.base });
  assert.equal(healthy.status, 'PASS', JSON.stringify(healthy));
  assert.deepEqual(healthy.details.ids, ['upper', 'lower', 'talk', 'wait']);
  assert.match(healthy.summary, /state changed/);

  const missingControl = browserWith((context) => context.route('**/style.css', async (route) => {
    const response = await route.fetch();
    const css = await response.text();
    await route.fulfill({ response, body: css + '\n[data-ga-action="lower"] { display: none !important; }' });
  }));
  const broken = await input({ pkg, browser: missingControl, base: server.base });
  assert.equal(broken.status, 'FAIL', JSON.stringify(broken));
  assert.deepEqual(broken.details.missing, ['lower']);
  assert.match(broken.summary, /actions with no clickable element: lower/);
});
