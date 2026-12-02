// Renders every prototype in docs/prototypes/src to a PNG in docs/prototypes/.
// The pages load ui-sdk as ES modules, which browsers only run over HTTP,
// so this serves docs/prototypes on a free local port first.
// Usage: node scripts/render-prototypes.mjs [screen-id ...]
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serveStatic } from './serve-static.mjs';
import { vendorUiSdk } from './vendor-ui-sdk.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const protoDir = join(root, 'docs/prototypes');
const screens = JSON.parse(readFileSync(join(protoDir, 'src/screens.json'), 'utf8'));

const only = process.argv.slice(2);
const selected = only.length ? screens.filter((s) => only.includes(s.id)) : screens;

vendorUiSdk();
const server = await serveStatic(protoDir, 0);
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
let failures = 0;

for (const screen of selected) {
  const page = await context.newPage();
  const errors = [];
  page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto(`${origin}/src/${screen.file}${screen.query || ''}`);
  await page.waitForFunction(() => window.__protoReady === true, null, { timeout: 15_000 });
  await page.screenshot({ path: join(protoDir, `${screen.id}.png`), clip: { x: 0, y: 0, width: 1440, height: 900 } });
  await page.close();

  if (errors.length) {
    failures++;
    console.error(`✗ ${screen.id}\n  ${errors.join('\n  ')}`);
  } else {
    console.log(`✓ ${screen.id}`);
  }
}

await browser.close();
server.close();
if (failures) process.exit(1);
