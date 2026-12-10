// Renders the built dashboard (out/dashboard) in headless Chromium and takes the
// three screenshots the entry needs: board, detail view, filtered view.
// Run from the repo root: node tools/shot.mjs
import { chromium } from 'playwright';
import { mkdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const base = `file://${join(root, 'out', 'dashboard', 'index.html')}`;
mkdirSync(join(root, 'screenshots'), { recursive: true });

const shots = [
  { name: 'board.png', url: base },
  { name: 'detail.png', url: `${base}#row=veda` },
  { name: 'filtered.png', url: `${base}#scope=watchlist` },
];

const browser = await chromium.launch();
for (const s of shots) {
  // A fresh page per shot: same-document hash navigation does not reload, so a
  // reused page would render the first view three times.
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(s.url, { waitUntil: 'load' });
  await page.waitForSelector('#rows tr[data-slug]', { timeout: 15000 });
  await page.waitForTimeout(600);
  const out = join(root, 'screenshots', s.name);
  await page.screenshot({ path: out });
  const bytes = statSync(out).size;
  console.log(`${s.name}: ${bytes} bytes ${bytes <= 524288 ? 'OK' : 'TOO BIG'}`);
  if (bytes > 524288) process.exitCode = 1;
  await page.close();
}
await browser.close();
console.log('done');
